-- ORTOPEDIA STUDIO: inviti per i colleghi
-- Si esegue UNA VOLTA SOLA nel SQL Editor di Supabase, dopo 03-ruoli.sql.

-- "begin" apre un blocco unico: se qualcosa va storto, non cambia nulla.
begin;


-- ===== 1. CHI È AMMINISTRATORE? =====
-- Una funzione che risponde vero o falso. Sta in uno spazio che dal sito non si vede.

create schema interno;                                   -- lo spazio nascosto
grant usage on schema interno to authenticated;          -- le regole qui sotto possono usarlo

create function interno.e_amministratore() returns boolean -- la funzione
  language sql stable                                    -- legge soltanto
  security definer                                       -- può leggere "membri" senza passare dalle regole
  set search_path = ''                                   -- misura di sicurezza: usa solo nomi completi
  as $$
    select exists (select 1 from public.membri
      where id = (select auth.uid()) and ruolo = 'amministratore')
  $$;
revoke all on function interno.e_amministratore() from public;           -- nessuno la usa...
grant execute on function interno.e_amministratore() to authenticated;   -- ...tranne chi ha fatto l'accesso

create policy "Gli amministratori leggono tutti i membri" -- serve per l'elenco dei colleghi
  on public.membri for select to authenticated
  using ((select interno.e_amministratore()));


-- ===== 2. TABELLA "inviti" =====
-- Del link si conserva solo un'impronta: dal database non si può ricostruire.

create table public.inviti (
  id uuid primary key default gen_random_uuid(),         -- codice della riga
  impronta text not null unique check (length(impronta) = 64), -- l'impronta del link
  posti integer not null check (posti between 1 and 50), -- quante persone può far entrare
  usati integer not null default 0 check (usati between 0 and posti), -- quante sono già entrate
  scade_il timestamptz not null,                         -- fino a quando vale
  creato_il timestamptz not null default now(),          -- quando è stato creato
  constraint non_troppo_lungo check (scade_il <= creato_il + interval '31 days') -- al massimo un mese
);

alter table public.inviti enable row level security;     -- attiva la protezione
revoke all on public.inviti from anon, authenticated;    -- toglie ogni permesso
grant select, insert, delete on public.inviti to authenticated; -- decidono le regole qui sotto

create policy "Gli amministratori leggono gli inviti"
  on public.inviti for select to authenticated using ((select interno.e_amministratore()));
create policy "Gli amministratori creano gli inviti"
  on public.inviti for insert to authenticated with check ((select interno.e_amministratore()));
create policy "Gli amministratori annullano gli inviti"
  on public.inviti for delete to authenticated using ((select interno.e_amministratore()));


-- ===== 3. USARE UN INVITO =====
-- Le usa solo la funzione sul server, che ha il ruolo "service_role".

create function public.usa_invito(codice text) returns boolean -- occupa un posto: vero se c'era
  language sql set search_path = ''
  as $$
    with preso as (
      update public.inviti set usati = usati + 1         -- un posto in meno
      where impronta = codice and usati < posti and scade_il > now() -- solo se è valido
      returning 1)
    select exists (select 1 from preso)
  $$;

create function public.rendi_invito(codice text) returns void -- libera il posto, se l'iscrizione non riesce
  language sql set search_path = ''
  as $$ update public.inviti set usati = usati - 1 where impronta = codice and usati > 0 $$;

revoke all on function public.usa_invito(text), public.rendi_invito(text) from public, anon, authenticated; -- dal sito non si usano
grant execute on function public.usa_invito(text), public.rendi_invito(text) to service_role;              -- solo dal server
grant select, update on public.inviti to service_role;
grant select, insert on public.membri to service_role;


-- "commit" conferma tutto il blocco.
commit;


-- ===== 4. CONTROLLO =====
-- Ogni riga deve dire "OK".
select controllo, case when giusto then 'OK' else 'DA RIVEDERE' end as risultato
from (values
  (1, 'Protezione attiva sulle tre tabelle',
    (select bool_and(relrowsecurity) from pg_class where oid in ('public.membri'::regclass, 'public.schede'::regclass, 'public.inviti'::regclass))),
  (2, 'I visitatori non vedono gli inviti',
    not has_table_privilege('anon', 'public.inviti', 'select, insert, update, delete')),
  (3, 'Dal sito non si possono usare gli inviti',
    not has_function_privilege('anon', 'public.usa_invito(text)', 'execute')
    and not has_function_privilege('authenticated', 'public.usa_invito(text)', 'execute')),
  (4, 'Dal sito non si possono cambiare i membri',
    not has_table_privilege('authenticated', 'public.membri', 'insert, update, delete')),
  (5, 'C''è un amministratore',
    (select count(*) from public.membri where ruolo = 'amministratore') >= 1)
) as elenco (numero, controllo, giusto)
order by numero;

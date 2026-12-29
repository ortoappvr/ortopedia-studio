-- ORTOPEDIA STUDIO: chi legge e chi modifica le schede
-- Le righe che iniziano con due trattini sono commenti: il database le ignora.
-- Si esegue UNA VOLTA SOLA nel SQL Editor di Supabase, dopo 01-tabelle.sql.

-- "begin" apre un blocco unico: se qualcosa va storto, non cambia nulla.
begin;


-- ===== 1. IL RUOLO DI OGNI MEMBRO =====

alter table public.membri                                -- modifica la tabella "membri"
  add column ruolo text not null default 'lettore'       -- nuova colonna: chi si aggiunge è un semplice lettore
  constraint ruolo_ammesso                               -- regola con un nome riconoscibile:
  check (ruolo in ('lettore', 'amministratore'));        -- sono ammesse solo queste due parole

update public.membri                                     -- aggiorna i membri
  set ruolo = 'amministratore'                           -- li rende amministratori...
  where (select count(*) from public.membri) = 1;        -- ...solo se c'è una persona sola: tu


-- ===== 2. DOVE STA OGNI SCHEDA NEL SITO =====

alter table public.schede                                -- modifica la tabella "schede"
  add column sezione text not null,                      -- la sezione: "accessi", "percorsi"...
  add column ordine integer not null default 0;          -- la posizione nell'elenco


-- ===== 3. LETTURA: tutti i membri =====

drop policy "I membri leggono le schede pubblicate"      -- toglie la regola vecchia, che nascondeva le bozze
  on public.schede;

create policy "I membri leggono le schede"               -- la regola nuova
  on public.schede                                       -- vale per la tabella "schede"
  for select                                             -- riguarda la lettura
  to authenticated                                       -- per chi ha fatto l'accesso
  using (exists (                                        -- la riga si vede solo se...
    select 1 from public.membri                          -- ...nella tabella "membri"...
    where membri.id = (select auth.uid())                -- ...c'è chi sta leggendo
  ));


-- ===== 4. MODIFICA: solo gli amministratori =====

grant insert, update, delete on public.schede to authenticated; -- apre la porta; decidono le tre regole qui sotto

create policy "Gli amministratori aggiungono schede"     -- regola per aggiungere
  on public.schede for insert to authenticated
  with check (exists (                                   -- la scheda nuova è accettata solo se...
    select 1 from public.membri
    where membri.id = (select auth.uid()) and membri.ruolo = 'amministratore' -- ...chi la scrive è amministratore
  ));

create policy "Gli amministratori correggono le schede"  -- regola per correggere
  on public.schede for update to authenticated
  using (exists (                                        -- quali schede può toccare
    select 1 from public.membri
    where membri.id = (select auth.uid()) and membri.ruolo = 'amministratore'
  ))
  with check (exists (                                   -- come può lasciarle dopo la correzione
    select 1 from public.membri
    where membri.id = (select auth.uid()) and membri.ruolo = 'amministratore'
  ));

create policy "Gli amministratori eliminano le schede"   -- regola per eliminare
  on public.schede for delete to authenticated
  using (exists (
    select 1 from public.membri
    where membri.id = (select auth.uid()) and membri.ruolo = 'amministratore'
  ));


-- "commit" conferma tutto il blocco.
commit;

-- ORTOPEDIA STUDIO: tabelle e regole di accesso
-- Le righe che iniziano con due trattini sono commenti: il database le ignora.
-- Si esegue UNA VOLTA SOLA, incollandolo nel SQL Editor di Supabase.

-- "begin" apre un blocco unico: se qualcosa va storto, non viene creato nulla.
begin;


-- ===== 1. TABELLA "membri": i colleghi autorizzati =====

create table public.membri (                    -- crea la tabella "membri"
  id uuid primary key                           -- codice unico della persona; "primary key" = identifica la riga
    references auth.users (id)                  -- deve essere un account esistente in Supabase
    on delete cascade,                          -- se l'account viene eliminato, sparisce anche questa riga
  nome text not null,                           -- nome del collega; "not null" = obbligatorio
  creato_il timestamptz not null default now()  -- data e ora di inserimento, messe in automatico
);


-- ===== 2. TABELLA "schede": i contenuti riservati =====

create table public.schede (                        -- crea la tabella "schede"
  id text primary key,                              -- nome breve e unico, per esempio "garden"
  titolo text not null,                             -- titolo, obbligatorio
  categoria text not null,                          -- classificazione, test clinico...
  distretto text not null,                          -- anca, ginocchio...
  contenuto jsonb not null,                         -- il resto della scheda, in formato JSON
  pubblicata boolean not null default false,        -- vero o falso: ogni scheda nasce come bozza
  data_verifica date,                               -- quando è stata controllata
  verificata_da text,                               -- chi l'ha controllata
  aggiornata_il timestamptz not null default now(), -- data e ora di inserimento
  constraint pubblicata_solo_se_verificata          -- regola di sicurezza con un nome riconoscibile:
    check (                                         -- il database rifiuta la riga se la condizione è falsa
      not pubblicata                                -- va bene se è una bozza...
      or (data_verifica is not null                 -- ...oppure se c'è la data di verifica...
          and verificata_da is not null)            -- ...e il nome di chi ha verificato
    )
);


-- ===== 3. ROW LEVEL SECURITY: accesso controllato riga per riga =====
-- Una volta attivata, nessuno vede nulla finché una regola non lo permette.

alter table public.membri enable row level security;  -- attiva la protezione su "membri"
alter table public.schede enable row level security;  -- attiva la protezione su "schede"


-- ===== 4. PERMESSI: chi può usare le tabelle =====
-- "anon" = visitatore senza accesso; "authenticated" = utente che ha fatto l'accesso.

revoke all on public.membri from anon, authenticated;  -- toglie ogni permesso su "membri"
revoke all on public.schede from anon, authenticated;  -- toglie ogni permesso su "schede"
grant select on public.membri to authenticated;        -- chi ha fatto l'accesso può solo leggere...
grant select on public.schede to authenticated;        -- ...e solo le righe ammesse dalle regole qui sotto


-- ===== 5. REGOLE ("policy"): quali righe si possono leggere =====

create policy "Ognuno legge solo la propria riga"  -- nome della regola
  on public.membri                                 -- vale per la tabella "membri"
  for select                                       -- riguarda la lettura
  to authenticated                                 -- per chi ha fatto l'accesso
  using ((select auth.uid()) = id);                -- "auth.uid()" è il codice di chi sta leggendo

create policy "I membri leggono le schede pubblicate"  -- nome della regola
  on public.schede                                 -- vale per la tabella "schede"
  for select                                       -- riguarda la lettura
  to authenticated                                 -- per chi ha fatto l'accesso
  using (                                          -- la riga si vede solo se:
    pubblicata                                     -- la scheda è pubblicata...
    and exists (                                   -- ...ed esiste...
      select 1 from public.membri                  -- ...nella tabella "membri"...
      where membri.id = (select auth.uid())        -- ...una riga con il codice di chi sta leggendo
    )
  );


-- "commit" conferma tutto il blocco.
commit;

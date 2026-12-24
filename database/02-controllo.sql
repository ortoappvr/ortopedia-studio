-- ORTOPEDIA STUDIO: controllo delle protezioni
-- Legge soltanto, non modifica nulla: si può eseguire quante volte si vuole.

select
  c.relname as tabella,                                                              -- nome della tabella
  c.relrowsecurity as rls_attiva,                                                    -- deve essere true
  has_table_privilege('anon', c.oid, 'select') as visitatori_leggono,                -- deve essere false
  has_table_privilege('authenticated', c.oid, 'select') as utenti_leggono,           -- deve essere true
  has_table_privilege('authenticated', c.oid, 'insert, update, delete') as utenti_modificano -- deve essere false
from pg_class c                                                                      -- elenco interno delle tabelle
where c.oid in ('public.membri'::regclass, 'public.schede'::regclass)                -- solo le nostre due
order by c.relname;                                                                  -- in ordine alfabetico

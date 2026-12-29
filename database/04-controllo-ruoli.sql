-- ORTOPEDIA STUDIO: controllo dei ruoli e delle regole
-- Legge soltanto, non modifica nulla. Sostituisce 02-controllo.sql; dopo 05-inviti.sql non serve più.
-- Ogni riga deve dire "OK".

select controllo, case when giusto then 'OK' else 'DA RIVEDERE' end as risultato  -- traduce vero e falso
from (values                                                                      -- l'elenco dei controlli
  (1, 'Protezione attiva sulle due tabelle',
    (select bool_and(relrowsecurity) from pg_class where oid in ('public.membri'::regclass, 'public.schede'::regclass))),
  (2, 'I visitatori non leggono e non modificano nulla',
    not has_table_privilege('anon', 'public.membri', 'select, insert, update, delete')
    and not has_table_privilege('anon', 'public.schede', 'select, insert, update, delete')),
  (3, 'Nessuno può cambiare i membri dal sito',
    not has_table_privilege('authenticated', 'public.membri', 'insert, update, delete')),
  (4, 'Le cinque regole ci sono',
    (select count(*) from pg_policies where schemaname = 'public' and tablename in ('membri', 'schede')) = 5),
  (5, 'C''è un amministratore',
    (select count(*) from public.membri where ruolo = 'amministratore') = 1)
) as elenco (numero, controllo, giusto)                                           -- i nomi delle colonne
order by numero;                                                                  -- in ordine

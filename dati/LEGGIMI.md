# Come è fatto `schede.json`

Il formato JSON non ammette commenti, quindi la spiegazione dei campi è qui.

| Campo | Cosa contiene |
|---|---|
| `id` | Nome breve e unico, minuscolo e senza spazi |
| `titolo` | Titolo mostrato nella pagina |
| `categoria` | `Classificazione`, `Test clinico`... |
| `distretto` | Uno dei nomi elencati all'inizio di `js/app.js`, scritto in modo identico |
| `paroleChiave` | Sinonimi usati dalla ricerca |
| `definizione` | Che cos'è, in una o due frasi |
| `titoloCriteri` | `Criteri` oppure `Esecuzione` |
| `criteri` | Elenco di coppie `nome` e `testo` |
| `interpretazione` | Elenco di frasi |
| `accuratezza` | Facoltativo: `studio`, `sensibilita`, `specificita` |
| `limiti` | Elenco di frasi |
| `daVerificare` | Ciò che manca o non è certo. Se non c'è nulla: `[]` |
| `fonti` | `testo`, `url` e `consultata` (`true` solo se la fonte è stata letta davvero) |
| `dataVerifica` | Data nel formato `AAAA-MM-GG` |
| `statoVerifica` | Chi ha controllato i dati e come |

## Regole di scrittura

- I testi vanno tra virgolette doppie: `"testo"`.
- Tra un campo e l'altro ci vuole la virgola, ma non dopo l'ultimo.
- Per le virgolette dentro un testo usa « ».
- `true` e `false` si scrivono senza virgolette.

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
| `immagini` | Facoltativo: elenco di figure (vedi sotto) |
| `titoloCriteri` | `Criteri`, `Esecuzione` oppure `Misure` |
| `criteri` | Elenco di coppie `nome` e `testo` |
| `interpretazione` | Elenco di frasi |
| `accuratezza` | Facoltativo: `studio`, `sensibilita`, `specificita` |
| `limiti` | Elenco di frasi |
| `daVerificare` | Ciò che manca o non è certo. Se non c'è nulla: `[]` |
| `fonti` | `testo`, `url` e `consultata` (`true` solo se la fonte è stata letta davvero) |
| `dataVerifica` | Data nel formato `AAAA-MM-GG` |
| `statoVerifica` | Chi ha controllato i dati e come |

## Le figure

| Campo | Cosa contiene |
|---|---|
| `file` | Nome del file nella cartella `immagini`, scritto in modo identico |
| `titolo` | Titolo della figura |
| `descrizione` | Descrizione per chi non può vedere l'immagine |
| `nota` | Informazioni utili sull'immagine |
| `credito`, `url` | Autore, licenza e pagina di origine |
| `punti` | Elenco di `nome`, `x` e `y`. `x` è la distanza dal bordo sinistro e `y` da quello superiore, da 0 a 100 |

Usa solo immagini con una licenza che ne permetta la pubblicazione, senza dati di pazienti.

## Regole di scrittura

- I testi vanno tra virgolette doppie: `"testo"`.
- Tra un campo e l'altro ci vuole la virgola, ma non dopo l'ultimo.
- Per le virgolette dentro un testo usa « ».
- `true` e `false` si scrivono senza virgolette.

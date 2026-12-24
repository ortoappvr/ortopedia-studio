# Come sono fatti i file delle schede

Il formato JSON non ammette commenti, quindi la spiegazione dei campi è qui.

## I file

| File | Sezione del sito |
|---|---|
| `percorsi.json` | Percorsi di PS, uno per ogni lesione |
| `riduzioni.json` | Manovre di riduzione e gessi |
| `sintomi.json` | Che cosa succede? (pagina Reparto) |
| `emergenze.json` | Emergenze |
| `elettroliti.json` | Elettroliti |
| `anatomia.json` | Anatomia radiologica |
| `classificazioni.json` | Classificazioni |
| `test-clinici.json` | Test clinici |
| `regole.json` | Esame e regole per il PS |
| `calcolatori.json` | Calcolatori |

Le pagine «Pronto soccorso» e «Reparto» sono nell'elenco `ESIGENZE` in `js/app.js`: lì decidi quali schede mostrano.

Per aggiungere una sezione: crea il file e aggiungi una riga all'elenco `SEZIONI` in `js/app.js`.

## Campi di ogni scheda

| Campo | Cosa contiene |
|---|---|
| `id` | Nome breve e unico, minuscolo e senza spazi. È anche l'indirizzo: `#garden` |
| `titolo` | Titolo mostrato nella pagina |
| `categoria` | `Classificazione`, `Test clinico`... |
| `distretto` | Uno dei nomi dell'elenco `DISTRETTI` in `js/app.js`, scritto in modo identico |
| `paroleChiave` | Sinonimi usati dalla ricerca |
| `definizione` | Che cos'è, in una o due frasi |
| `titoloCriteri`, `criteri` | Titolo della tabella ed elenco di coppie `nome` e `testo`. Se non serve: `[]` |
| `interpretazione`, `limiti` | Elenchi di frasi |
| `accuratezza` | Facoltativo: `studio`, `sensibilita`, `specificita` |
| `daVerificare` | Ciò che manca o non è certo. Se non c'è nulla: `[]` |
| `fonti` | `testo`, `url` e `consultata` (`true` solo se la fonte è stata letta davvero) |
| `dataVerifica` | Data nel formato `AAAA-MM-GG` |
| `statoVerifica` | Chi ha controllato i dati e come. Finché inizia con `Bozza`, la scheda mostra un avviso in alto |

## Parti facoltative

**`immagini`**: elenco di figure.

| Campo | Cosa contiene |
|---|---|
| `file` | Nome del file nella cartella `immagini`, scritto in modo identico |
| `titolo`, `nota` | Titolo della figura e informazioni utili |
| `descrizione` | Descrizione per chi non può vedere l'immagine |
| `credito`, `url` | Autore, licenza e pagina di origine |
| `punti` | `nome`, `x` e `y`. `x` è la distanza dal bordo sinistro, `y` da quello superiore, da 0 a 100 |

Usa solo immagini con una licenza che ne permetta la pubblicazione, senza dati di pazienti.

**`regole`**: domande con risposta Sì o No. Ogni domanda ha un `tipo`:
- `esclusione`: con un Sì la regola non si può usare;
- `necessaria`: con un No la regola si ferma e l'esito è negativo;
- `criterio`: basta un Sì perché l'esito sia positivo.

I tre esiti sono `seSi`, `seNo` e `seEscluso`.

**`equivalenze`**: farmaci con la dose equivalente in `mg`. `massimo` è il valore più alto accettato.

**`nomeBreve`** e **`inBreve`**: nome e frase corti per i riquadri degli strumenti.

**`insulina`**: schema calcolato dal peso. `fattore` sono le UI per kg al giorno, `fattoriPrudenti` quelle per i pazienti a rischio, `quotaBasale` la parte di insulina lenta (`0.4` = 40%). In `pasti` ogni `quota` è una parte dell'insulina rapida: insieme devono fare `1`.

**`dosePediatrica`**: per ogni farmaco `mgKg` (mg per kg), `massimo` (mg, mai superato), `quando` e `ripetizione`. Facoltativi: `mgMl` (concentrazione massima), `mgMinuto` (velocità massima) e `minutiMinimi`.

**`flusso`**: passaggi di un'emergenza, con `titolo`, `urgente` (`true` o `false`), `punti`, `rami` (coppie `se` e `allora`) e `schede` (codici delle schede da collegare). Nel passaggio «Chi chiamare» i numeri di telefono compaiono da soli.

**`referto`**: esame obiettivo da compilare e copiare. `base` è `superiore`, `inferiore` o `colonna`: le voci comuni sono in `ESAME_BASE`, in `js/strumenti.js`. `voci` aggiunge quelle della lesione: ogni voce è una coppia, nome e lista delle risposte. `aperto` (`true`) la mostra già aperta. Se il titolo ha un nome proprio, aggiungi alla scheda `nomeReferto`.

**`manovre`**: tecniche di riduzione. Ogni manovra ha `nome` e `passi`. Facoltativi: `quando`, `posizione` (coppie: chi, dove), `attenzione` (riquadro giallo) e `disegni`. Ogni disegno ha `file` (nella cartella `immagini/manovre`), `didascalia` e `descrizione` (per chi non può vederlo).

**`albero`**: domande guidate, una alla volta.
- `inizio`: il nome del primo nodo.
- `nodi`: ogni nodo ha `domanda`, `elenco` (facoltativo) e `opzioni`. Ogni opzione ha `testo` e una sola destinazione: `vai` (un altro nodo) oppure `esito`.
- `esiti`: ogni risultato ha `titolo`, `azioni`, `schede` e `stato`: `si` rosso, `stop` giallo, `no` blu.

**`punteggio`**: `voci` con i loro `punti` (oppure `opzioni`, se le risposte non sono Sì e No) ed `esiti` in ordine crescente. `fino` è il punteggio più alto di quella fascia.

**`esami`**: per ogni esame `unita` (`perMmol` = quanto vale 1 mmol/L in quell'unità), `minimo` e `massimo` accettati in mmol/L, e `fasce` in ordine crescente. `sotto` è il limite superiore, escluso.

I numeri di telefono non si scrivono in questi file, che sono pubblici: si inseriscono nella pagina «Numeri di telefono» e restano nel browser.

## Regole di scrittura

- I testi vanno tra virgolette doppie: `"testo"`.
- Tra un campo e l'altro ci vuole la virgola, ma non dopo l'ultimo.
- Per le virgolette dentro un testo usa « ».
- I numeri usano il punto, non la virgola: `0.75`.
- `true` e `false` si scrivono senza virgolette.

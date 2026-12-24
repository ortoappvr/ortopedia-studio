// APP.JS: carica i dati e gestisce navigazione, ricerca, preferiti e apertura delle schede.

// ===== 1. DATI DI PARTENZA =====

// Le sezioni del sito: il nome mostrato e il file che contiene le schede.
const SEZIONI = [
  { nome: "Emergenze", file: "emergenze" },
  { nome: "Anatomia radiologica", file: "anatomia" },
  { nome: "Classificazioni", file: "classificazioni" },
  { nome: "Test clinici", file: "test-clinici" },
  { nome: "Regole per il PS", file: "regole" },
  { nome: "Calcolatori", file: "calcolatori" },
];

// I distretti, dall'alto in basso come sul corpo. "Generale" vale per più distretti.
const DISTRETTI = ["Colonna", "Spalla", "Gomito", "Polso e mano", "Bacino", "Anca", "Ginocchio", "Caviglia e piede", "Generale"];

// "let" crea un nome il cui valore può cambiare.
let schede = [];                       // tutte le schede lette dai file
let sezioneScelta = "Tutte";           // la sezione selezionata
let distrettoScelto = "Tutti";         // il distretto selezionato
let preferiti = leggiPreferiti();      // i codici delle schede preferite

// Elementi della pagina che ci servono, cercati per "id".
const campoRicerca = document.getElementById("ricerca");             // il campo di ricerca
const elencoSezioni = document.getElementById("elenco-sezioni");     // l'elenco delle sezioni
const elencoDistretti = document.getElementById("elenco-distretti"); // l'elenco dei distretti
const elencoSchede = document.getElementById("elenco-schede");       // l'elenco dei titoli
const conteggio = document.getElementById("conteggio");              // la scritta "19 schede"
const dettaglio = document.getElementById("dettaglio");              // il pannello della scheda


// ===== 2. PREFERITI =====
// Restano nella memoria di questo browser ("localStorage"): non vengono inviati a nessuno.

// Legge i preferiti salvati.
function leggiPreferiti() {
  try {                                                        // prova a leggere
    const letti = JSON.parse(localStorage.getItem("preferiti")); // trasforma il testo in un elenco
    return Array.isArray(letti) ? letti : [];                  // se non è un elenco, parte da vuoto
  } catch (errore) {                                           // se la memoria non è disponibile
    return [];                                                 // parte da un elenco vuoto
  }
}

// Aggiunge o toglie una scheda dai preferiti.
function cambiaPreferito(id) {
  preferiti = preferiti.includes(id)                           // c'è già?
    ? preferiti.filter((p) => p !== id)                        // sì: la toglie
    : [...preferiti, id];                                      // no: la aggiunge
  try {                                                        // prova a salvare
    localStorage.setItem("preferiti", JSON.stringify(preferiti)); // salva come testo
  } catch (errore) {                                           // se non è possibile
    console.error(errore);                                     // lo scrive nella console (tasto F12)
  }
}


// ===== 3. RICERCA E FILTRI =====

// Rende confrontabili due testi: minuscolo e senza accenti ("Età" diventa "eta").
function semplifica(testo) {
  return testo
    .toLowerCase()                     // tutto in minuscolo
    .normalize("NFD")                  // separa le lettere dai loro accenti
    .replace(/[\u0300-\u036f]/g, "");  // cancella gli accenti
}

// Prepara una volta sola il testo in cui cercare, per ogni scheda.
function testoRicerca(s) {
  return semplifica([
    s.titolo, s.categoria, s.sezione, s.distretto, s.definizione,         // campi principali
    ...s.paroleChiave,                                                    // sinonimi
    ...s.criteri.map((c) => c.nome + " " + c.testo),                      // criteri
    ...(s.immagini || []).flatMap((m) => m.punti.map((p) => p.nome)),     // strutture nelle figure
    ...(s.equivalenze ? s.equivalenze.farmaci.map((f) => f.nome) : []),   // farmaci del convertitore
  ].join(" "));
}

// Dice se una scheda appartiene alla sezione indicata.
function inSezione(s, sezione) {
  if (sezione === "Tutte") return true;                       // "Tutte" le comprende tutte
  if (sezione === "Preferiti") return preferiti.includes(s.id); // i preferiti
  return s.sezione === sezione;                               // altrimenti confronta il nome
}

// Restituisce le schede che rispettano sezione, distretto e ricerca.
function trovaSchede() {
  const parole = semplifica(campoRicerca.value).split(/\s+/).filter(Boolean); // parole cercate, senza vuoti
  return schede.filter((s) =>                                 // tiene solo le schede che...
    inSezione(s, sezioneScelta)                               // ...sono nella sezione
    && (distrettoScelto === "Tutti" || s.distretto === distrettoScelto) // ...e nel distretto
    && parole.every((p) => s.testo.includes(p)));             // ...e contengono tutte le parole
}


// ===== 4. NAVIGAZIONE =====

// Crea i pulsanti di un elenco. "alClic" riceve il nome della voce cliccata.
function creaVoci(elenco, nomi, alClic) {
  elenco.replaceChildren(...nomi.map((nome) => {              // per ogni nome
    const pulsante = crea("button");                          // crea il pulsante
    pulsante.type = "button";                                 // un pulsante semplice
    pulsante.dataset.nome = nome;                             // ricorda a quale voce corrisponde
    pulsante.append(crea("span", nome), crea("span"));        // nome e spazio per il numero
    pulsante.addEventListener("click", () => {                // al clic:
      alClic(nome);                                           // registra la scelta
      aggiorna();                                             // aggiorna la pagina
    });
    const riga = crea("li");                                  // riga dell'elenco
    riga.append(pulsante);                                    // con il pulsante
    return riga;                                              // la restituisce
  }));
}

// Aggiorna numeri ed evidenziazione di un elenco.
function aggiornaVoci(elenco, scelta, conta) {
  elenco.querySelectorAll("button").forEach((b) => {          // per ogni pulsante
    b.lastElementChild.textContent = String(conta(b.dataset.nome)); // scrive il numero
    b.setAttribute("aria-pressed", String(b.dataset.nome === scelta)); // evidenzia quello scelto
  });
}


// ===== 5. ELENCO DEI TITOLI =====

// Crea il collegamento a una scheda.
function creaCollegamento(s) {
  const voce = crea("a", s.titolo, s.sezione === "Emergenze" ? "voce emergenza" : "voce"); // rosso se è un'emergenza
  voce.href = "#" + s.id;                                     // l'indirizzo della scheda
  voce.append(crea("small", s.distretto + (preferiti.includes(s.id) ? ", nei preferiti" : ""))); // distretto e preferito
  if (location.hash === "#" + s.id) voce.setAttribute("aria-current", "page"); // evidenzia quella aperta
  return voce;                                                // restituisce il collegamento
}

// Ridisegna numeri ed elenco.
function aggiorna() {
  aggiornaVoci(elencoSezioni, sezioneScelta, (n) => schede.filter((s) => inSezione(s, n)).length); // sezioni
  aggiornaVoci(elencoDistretti, distrettoScelto, (n) => schede.filter((s) =>                       // distretti...
    inSezione(s, sezioneScelta) && (n === "Tutti" || s.distretto === n)).length);                  // ...della sezione scelta

  const trovate = trovaSchede();                              // le schede da mostrare
  const gruppi = SEZIONI                                      // le divide per sezione
    .map((sez) => ({ nome: sez.nome, voci: trovate.filter((s) => s.sezione === sez.nome) })) // nome e schede
    .filter((g) => g.voci.length > 0);                        // scarta le sezioni vuote
  elencoSchede.replaceChildren(...gruppi.flatMap((g) =>       // per ogni gruppo:
    [crea("h3", g.nome), ...g.voci.map(creaCollegamento)]));  // titolo e collegamenti

  if (trovate.length > 0) {                                   // se ha trovato qualcosa
    conteggio.textContent = trovate.length === 1 ? "1 scheda" : trovate.length + " schede"; // singolare o plurale
  } else if (sezioneScelta === "Preferiti" && preferiti.length === 0) { // preferiti ancora vuoti
    conteggio.textContent = "Non hai ancora preferiti. Apri una scheda e scegli «Aggiungi ai preferiti».";
  } else if (campoRicerca.value.trim() !== "") {              // ricerca senza risultati
    conteggio.textContent = "Nessuna scheda trovata. Prova con meno parole, o scegli «Tutte» e «Tutti».";
  } else {                                                    // combinazione senza schede
    conteggio.textContent = "Non ci sono ancora schede per questa scelta.";
  }
}


// ===== 6. SCHEDA APERTA E PAGINA INIZIALE =====

// Crea la pagina iniziale con i collegamenti rapidi.
function creaIniziale() {
  const pagina = document.createDocumentFragment();           // contenitore provvisorio
  pagina.append(crea("h1", "Consultazione rapida"));          // titolo
  pagina.append(crea("p", "Scegli una scheda dall'elenco, oppure parti da qui.", "tipo")); // spiegazione
  ["Emergenze", "Regole per il PS", "Calcolatori"].forEach((nome) => { // le sezioni da avere subito a portata
    const griglia = crea("div", "", "scorciatoie");           // griglia dei collegamenti
    griglia.append(...schede.filter((s) => s.sezione === nome).map(creaCollegamento)); // uno per scheda
    pagina.append(crea("h2", nome), griglia);                 // titolo e griglia
  });
  return pagina;                                              // la restituisce
}

// Mostra la scheda indicata nell'indirizzo (la parte dopo #), oppure la pagina iniziale.
function mostraDettaglio(spostaLettura) {
  const id = decodeURIComponent(location.hash.slice(1));      // toglie il cancelletto
  const scheda = schede.find((s) => s.id === id);             // cerca la scheda
  document.body.classList.toggle("scheda-aperta", Boolean(scheda)); // serve agli schermi piccoli
  document.title = scheda ? scheda.titolo + " - Ortopedia Studio" : "Ortopedia Studio"; // titolo della linguetta
  if (!scheda) {                                              // nessuna scheda aperta
    dettaglio.replaceChildren(creaIniziale());                // pagina iniziale
    return;                                                   // ha finito
  }
  dettaglio.replaceChildren(creaScheda(scheda, preferiti.includes(id), () => { // disegna la scheda
    cambiaPreferito(id);                                      // al clic sui preferiti: salva
    const stella = dettaglio.querySelector(".pulsante");      // il pulsante
    const ora = preferiti.includes(id);                       // è nei preferiti adesso?
    stella.textContent = ora ? "Nei preferiti" : "Aggiungi ai preferiti"; // aggiorna il testo
    stella.setAttribute("aria-pressed", String(ora));         // e lo stato
    aggiorna();                                               // aggiorna elenco e numeri
  }));
  if (spostaLettura) {                                        // se la scheda è stata aperta con un clic
    window.scrollTo(0, 0);                                    // torna in cima
    dettaglio.querySelector("h1").focus({ preventScroll: true }); // i lettori di schermo partono dal titolo
  }
}


// ===== 7. AVVIO =====

// Legge un file di schede e segna a quale sezione appartengono.
async function leggiSezione(sezione) {
  const risposta = await fetch("dati/" + sezione.file + ".json"); // chiede il file e aspetta
  if (!risposta.ok) throw new Error("File mancante: " + sezione.file + ".json"); // se manca, segnala l'errore
  const lette = await risposta.json().catch(() => {           // trasforma il testo in dati
    throw new Error("Errore di scrittura in " + sezione.file + ".json"); // se il JSON è sbagliato
  });
  return lette.map((s) => ({ ...s, sezione: sezione.nome })); // aggiunge il nome della sezione
}

// Carica tutto e avvia la pagina.
async function avvia() {
  try {                                                       // prova a fare quanto segue
    schede = (await Promise.all(SEZIONI.map(leggiSezione))).flat(); // legge tutti i file insieme
    schede.forEach((s) => { s.testo = testoRicerca(s); });    // prepara il testo per la ricerca
    creaVoci(elencoSezioni, ["Tutte", "Preferiti", ...SEZIONI.map((s) => s.nome)], (n) => { sezioneScelta = n; }); // sezioni
    creaVoci(elencoDistretti, ["Tutti", ...DISTRETTI], (n) => { distrettoScelto = n; }); // distretti
    aggiorna();                                               // disegna l'elenco
    mostraDettaglio(false);                                   // disegna scheda o pagina iniziale

    campoRicerca.addEventListener("input", () => {            // mentre scrivi nella ricerca:
      if (document.body.classList.contains("scheda-aperta")   // se una scheda è aperta...
          && window.matchMedia("(max-width: 1080px)").matches) { // ...su uno schermo piccolo
        history.pushState(null, "", "#");                     // torna all'elenco
        mostraDettaglio(false);                               // e lo mostra
      }
      aggiorna();                                             // aggiorna i risultati
    });
    campoRicerca.addEventListener("keydown", (evento) => {    // tasti premuti nella ricerca
      const prima = elencoSchede.querySelector("a");          // il primo risultato
      if (evento.key === "Enter" && prima && campoRicerca.value.trim()) location.hash = prima.hash; // Invio lo apre
    });
    window.addEventListener("hashchange", () => {             // quando cambia la parte dopo #:
      aggiorna();                                             // evidenzia il titolo giusto
      mostraDettaglio(true);                                  // mostra la scheda
    });
  } catch (errore) {                                          // se qualcosa va storto
    document.body.classList.remove("scheda-aperta");          // mostra l'elenco, dove c'è il messaggio
    conteggio.textContent = location.protocol === "file:"     // pagina aperta con un doppio clic?
      ? "Le schede non si caricano aprendo il file con un doppio clic. Apri la pagina con Live Server da VS Code."
      : "Impossibile leggere le schede. " + errore.message + ".";
    console.error(errore);                                    // dettagli tecnici nella console (tasto F12)
  }
}

avvia(); // fa partire tutto

// APP.JS: carica i dati, decide quale pagina mostrare e gestisce ricerca e preferiti.
//
// Il sito ha un solo file HTML, ma tante pagine. L'indirizzo dice quale mostrare:
//   (niente)            la pagina iniziale
//   #reparto            la pagina di un'esigenza: pronto soccorso o reparto
//   #classificazioni    la pagina di una sezione
//   #distretto-anca     la pagina di un distretto
//   #preferiti          i preferiti
//   #garden             una scheda

// ===== 1. DATI DI PARTENZA =====

// Le sezioni: nome, file con le schede (è anche l'indirizzo) e descrizione.
// Il colore e l'immagine di ogni sezione sono in css/stile.css, alla voce "tinte".
const SEZIONI = [
  { nome: "Emergenze", file: "emergenze", descrizione: "Cosa valutare, cosa fare subito e chi chiamare." },
  { nome: "Anatomia radiologica", file: "anatomia", descrizione: "Radiografie normali con le strutture numerate." },
  { nome: "Elettroliti", file: "elettroliti", descrizione: "Soglie, sintomi, ECG e trattamento." },
  { nome: "Classificazioni", file: "classificazioni", descrizione: "Criteri, interpretazione e limiti." },
  { nome: "Test clinici", file: "test-clinici", descrizione: "Come si fanno e quanto sono affidabili." },
  { nome: "Regole per il PS", file: "regole", descrizione: "Domande guidate: quando serve la radiografia." },
  { nome: "Calcolatori", file: "calcolatori", descrizione: "Conversioni e calcoli." },
];

// Le esigenze: raccolgono ciò che serve in un certo momento di lavoro.
// Ogni gruppo elenca i codici ("id") delle schede, nell'ordine in cui compaiono.
// "sezioni" sono i collegamenti in fondo alla pagina.
const ESIGENZE = [
  {
    nome: "Pronto soccorso", file: "ps", descrizione: "Regole, emergenze e dosi per il paziente che arriva.",
    gruppi: [
      { titolo: "Strumenti", schede: ["ottawa-caviglia", "ottawa-ginocchio", "antibiotico-pediatrico"] },
      { titolo: "Emergenze", schede: ["shock-emorragico", "lesione-vascolare", "sindrome-compartimentale", "infezione-articolare", "deficit-neurologico"] },
    ],
    sezioni: ["classificazioni", "anatomia", "test-clinici"],
  },
  {
    nome: "Reparto", file: "reparto", descrizione: "Insulina, elettroliti e complicanze del paziente ricoverato.",
    gruppi: [
      { titolo: "Strumenti", schede: ["insulina", "equivalenza-steroidi", "antibiotico-pediatrico"] },
      { titolo: "Se il paziente peggiora", schede: ["sindrome-compartimentale", "shock-emorragico", "lesione-vascolare", "embolia-polmonare-tvp", "embolia-grassosa", "febbre-postoperatoria", "infezione-articolare", "deficit-neurologico"] },
      { titolo: "Elettroliti", schede: ["iponatriemia", "ipernatriemia", "ipokaliemia", "iperkaliemia", "ipocalcemia", "ipercalcemia", "ipomagnesiemia", "ipofosfatemia"] },
    ],
    sezioni: ["emergenze", "elettroliti", "calcolatori"],
  },
];

// Gli strumenti in evidenza nella pagina iniziale, e le sezioni per studiare.
const IN_EVIDENZA = ["insulina", "antibiotico-pediatrico", "equivalenza-steroidi", "ottawa-caviglia", "ottawa-ginocchio"];
const PER_STUDIARE = ["anatomia", "classificazioni", "test-clinici", "elettroliti"];

// I distretti, dall'alto in basso come sul corpo. "Generale" vale per più distretti.
const DISTRETTI = ["Colonna", "Spalla", "Gomito", "Polso e mano", "Bacino", "Anca", "Ginocchio", "Caviglia e piede", "Generale"];

// "let" crea un nome il cui valore può cambiare.
let schede = [];                       // tutte le schede lette dai file
let preferiti = leggiPreferiti();      // i codici delle schede preferite
let provenienza = null;                // l'esigenza da cui sei arrivato, per il percorso in alto
let apertaConClic = false;             // vero se la pagina è stata aperta con un clic
let indirizzoAttuale = location.hash;  // la pagina in cui ci troviamo
const posizioni = {};                  // a che altezza eri in ogni pagina, per il tasto Indietro

// Elementi della pagina che ci servono, cercati per "id".
const campoRicerca = document.getElementById("ricerca"); // il campo di ricerca
const vaiPreferiti = document.getElementById("vai-preferiti"); // il collegamento ai preferiti
const pagina = document.getElementById("pagina");        // lo spazio del contenuto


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


// ===== 3. RICERCA =====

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
    s.titolo, s.categoria, s.sezione.nome, s.distretto, s.definizione,    // campi principali
    ...s.paroleChiave,                                                    // sinonimi
    ...s.criteri.map((c) => c.nome + " " + c.testo),                      // criteri
    ...(s.immagini || []).flatMap((m) => m.punti.map((p) => p.nome)),     // strutture nelle figure
    ...(s.equivalenze ? s.equivalenze.farmaci.map((f) => f.nome) : []),   // farmaci del convertitore
  ].join(" "));
}

// Restituisce le schede che contengono tutte le parole cercate.
function cerca(testo) {
  const parole = semplifica(testo).split(/\s+/).filter(Boolean); // divide in parole, senza vuoti
  return schede.filter((s) => parole.every((p) => s.testo.includes(p))); // tiene quelle che le hanno tutte
}


// ===== 4. PEZZI CHE SI RIPETONO NELLE PAGINE =====

// Crea un collegamento a un'altra pagina del sito.
function creaLink(testo, indirizzo, classe) {
  const link = crea("a", testo, classe);                      // crea il collegamento
  link.href = "#" + indirizzo;                                // imposta l'indirizzo
  return link;                                                // lo restituisce
}

// Trasforma "Polso e mano" in "distretto-polso-e-mano".
function indirizzoDistretto(nome) {
  return "distretto-" + semplifica(nome).replace(/\s+/g, "-"); // minuscolo, con i trattini
}

// Crea la testata colorata di una pagina: titolo e, se c'è, una frase.
// "tinta" è il nome di una sezione o di un distretto: decide colore e immagine.
function creaTestata(testo, frase, tinta) {
  const testata = crea("header", "", "testata tinta-" + tinta); // il riquadro colorato
  const titolo = crea("h1", testo);                           // il titolo
  titolo.tabIndex = -1;                                       // permette di spostarci la lettura
  testata.append(titolo);                                     // lo aggiunge
  if (frase) testata.append(crea("p", frase));                // e la frase, se c'è
  return testata;                                             // la restituisce
}

// Crea il percorso in alto, per esempio "Home / Classificazioni".
function creaPercorso(links) {
  const percorso = crea("nav", "", "percorso");               // contenitore
  percorso.setAttribute("aria-label", "Percorso");            // descrizione per i lettori di schermo
  [creaLink("Home", ""), ...links].forEach((link, i) => {     // parte sempre da Home
    if (i > 0) percorso.append(crea("span", "/"));            // barra tra una voce e l'altra
    percorso.append(link);                                    // aggiunge la voce
  });
  return percorso;                                            // lo restituisce
}

// Crea un elenco di schede: titolo, definizione ed etichetta.
// "etichettaDi" è una funzione che, data una scheda, crea la sua etichetta.
function creaElencoSchede(elenco, etichettaDi) {
  const riquadro = crea("div", "", "elenco");                 // contenitore
  elenco.forEach((s) => {                                     // per ogni scheda
    const voce = creaLink("", s.id, "voce");                  // il collegamento
    voce.append(crea("strong", s.titolo), crea("small", s.definizione), etichettaDi(s)); // titolo, definizione, etichetta
    riquadro.append(voce);                                    // lo aggiunge
  });
  return riquadro;                                            // lo restituisce
}

// Trova le schede a partire dai loro codici, mantenendo l'ordine.
const trovaSchede = (codici) => codici.map((id) => schede.find((s) => s.id === id)).filter(Boolean);

// Crea i riquadri degli strumenti: nome e spiegazione breve.
function creaStrumenti(elenco) {
  const griglia = crea("div", "", "strumenti");               // contenitore
  elenco.forEach((s) => {                                     // per ogni strumento
    const riquadro = creaLink("", s.id, "strumento-link");    // il collegamento
    riquadro.append(crea("strong", s.nomeBreve || s.titolo), crea("span", s.inBreve || s.definizione)); // nome e spiegazione
    griglia.append(riquadro);                                 // lo aggiunge
  });
  return griglia;                                             // la restituisce
}

// Crea un elenco di soli titoli, da scorrere in fretta.
function creaElencoRapido(elenco) {
  const griglia = crea("div", "", "elenco rapido");           // contenitore
  elenco.forEach((s) => {                                     // per ogni scheda
    const voce = creaLink("", s.id, "voce");                  // il collegamento
    voce.append(crea("strong", s.titolo));                    // solo il titolo
    griglia.append(voce);                                     // lo aggiunge
  });
  return griglia;                                             // lo restituisce
}

// Crea il riquadro colorato di una sezione o di un'esigenza.
function creaRiquadro(dati) {
  const riquadro = creaLink("", dati.file, "riquadro tinta-" + dati.file); // con il suo colore
  riquadro.append(crea("strong", dati.nome), crea("span", dati.descrizione)); // nome e descrizione
  return riquadro;                                            // lo restituisce
}

// Le due etichette possibili: il distretto, oppure la sezione con il suo colore.
const etichettaDistretto = (s) => crea("span", s.distretto, "etichetta");
const etichettaSezione = (s) => crea("span", s.sezione.nome, "etichetta tinta-" + s.sezione.file);

const quante = (n) => (n === 1 ? "1 scheda" : n + " schede"); // "1 scheda" oppure "3 schede"


// ===== 5. LE PAGINE =====
// Ogni funzione restituisce l'elenco degli elementi da mostrare.

// La pagina iniziale.
function paginaIniziale() {
  const esigenze = crea("div", "", "riquadri grandi");        // i riquadri grandi: pronto soccorso e reparto
  esigenze.append(...ESIGENZE.map(creaRiquadro));             // uno per esigenza

  const studio = crea("div", "", "riquadri");                 // i riquadri per studiare
  studio.append(...PER_STUDIARE.map((file) => creaRiquadro(SEZIONI.find((s) => s.file === file)))); // uno per sezione

  const distretti = crea("div", "", "distretti");             // collegamenti ai distretti
  DISTRETTI.filter((d) => schede.some((s) => s.distretto === d)) // solo quelli che hanno schede
    .forEach((d) => distretti.append(creaLink(d, indirizzoDistretto(d)))); // un collegamento per ognuno

  const titolo = crea("h1", "Ortopedia Studio", "solo-lettori"); // titolo per i lettori di schermo
  titolo.tabIndex = -1;                                       // permette di spostarci la lettura
  return [                                                    // compone la pagina
    titolo, esigenze,                                         // dove sei: pronto soccorso o reparto
    crea("h2", "Strumenti"), creaStrumenti(trovaSchede(IN_EVIDENZA)), // calcoli e regole, a un clic
    crea("h2", "Studio"), studio,                             // le sezioni da studiare
    crea("h2", "Per distretto"), distretti,                   // i distretti
  ];
}

// La pagina di un'esigenza: strumenti, elenchi rapidi e collegamenti alle sezioni.
function paginaEsigenza(esigenza) {
  const gruppi = esigenza.gruppi.flatMap((g, i) => [          // per ogni gruppo
    crea("h2", g.titolo),                                     // il titolo
    (i === 0 ? creaStrumenti : creaElencoRapido)(trovaSchede(g.schede)), // il primo sono gli strumenti
  ]);
  const altro = crea("div", "", "distretti");                 // collegamenti alle sezioni
  altro.append(...esigenza.sezioni.map((file) => creaLink(SEZIONI.find((s) => s.file === file).nome, file))); // uno per sezione
  return [creaPercorso([]), creaTestata(esigenza.nome, esigenza.descrizione, esigenza.file), ...gruppi, crea("h2", "Tutte le schede"), altro]; // compone la pagina
}

// La pagina di una sezione: le schede in ordine di distretto.
function paginaSezione(sez) {
  const posto = (s) => DISTRETTI.indexOf(s.distretto);        // la posizione del distretto nell'elenco
  const elenco = schede.filter((s) => s.sezione === sez)      // le schede della sezione...
    .sort((a, b) => posto(a) - posto(b));                     // ...dall'alto in basso come sul corpo
  return [
    creaPercorso([]),                                         // Home
    creaTestata(sez.nome, sez.descrizione, sez.file),         // testata colorata
    creaElencoSchede(elenco, etichettaDistretto),             // le schede, con il distretto
  ];
}

// La pagina di un distretto: le schede con il colore della loro sezione.
function paginaDistretto(nome) {
  const elenco = schede.filter((s) => s.distretto === nome);  // le schede del distretto
  return [creaPercorso([]), creaTestata(nome, quante(elenco.length), indirizzoDistretto(nome)), ...(elenco.length > 0 // se ce ne sono
    ? [creaElencoSchede(elenco, etichettaSezione)]            // le elenca
    : [crea("p", "Non ci sono ancora schede per questo distretto.", "introduzione")])]; // altrimenti lo dice
}

// La pagina dei preferiti.
function paginaPreferiti() {
  const elenco = schede.filter((s) => preferiti.includes(s.id)); // le schede salvate
  return [creaPercorso([]), creaTestata("Preferiti", "Le schede che hai salvato in questo browser.", "preferiti"), ...(elenco.length > 0 // se ce ne sono
    ? [creaElencoSchede(elenco, etichettaSezione)]            // le elenca
    : [crea("p", "Non hai ancora preferiti. Apri una scheda e scegli «Aggiungi ai preferiti».", "introduzione")])]; // altrimenti spiega come fare
}

// La pagina di una scheda.
function paginaScheda(scheda) {
  const contenuto = creaScheda(scheda, preferiti.includes(scheda.id), (evento) => { // la disegna schede.js
    cambiaPreferito(scheda.id);                               // al clic sui preferiti: salva
    const ora = preferiti.includes(scheda.id);                // è nei preferiti adesso?
    evento.currentTarget.textContent = ora ? "Nei preferiti" : "Aggiungi ai preferiti"; // aggiorna il testo
    evento.currentTarget.setAttribute("aria-pressed", String(ora)); // e lo stato
  });
  const da = provenienza || scheda.sezione;                   // sei arrivato da pronto soccorso o reparto?
  return [creaPercorso([                                      // Home / provenienza o sezione / distretto
    creaLink(da.nome, da.file),                               // torna lì
    creaLink(scheda.distretto, indirizzoDistretto(scheda.distretto)), // vai al distretto
  ]), contenuto];                                             // e la scheda
}

// La pagina con i risultati della ricerca.
function paginaRicerca(testo) {
  const trovate = cerca(testo);                               // le schede trovate
  const conteggio = crea("p", trovate.length > 0 ? quante(trovate.length) : "Nessuna scheda trovata. Prova con meno parole.", "introduzione"); // quante sono
  conteggio.setAttribute("role", "status");                   // i lettori di schermo lo leggono
  return [creaTestata("Risultati per «" + testo + "»", "", "ricerca"), conteggio, creaElencoSchede(trovate, etichettaSezione)]; // titolo, numero, elenco
}


// ===== 6. QUALE PAGINA MOSTRARE =====

// Legge l'indirizzo e mostra la pagina giusta.
function mostraPagina() {
  const testo = campoRicerca.value.trim();                    // cosa c'è scritto nella ricerca
  const indirizzo = decodeURIComponent(location.hash.slice(1)); // l'indirizzo senza cancelletto
  const esigenza = ESIGENZE.find((e) => e.file === indirizzo); // è un'esigenza?
  const sezione = SEZIONI.find((s) => s.file === indirizzo);  // è una sezione?
  const distretto = DISTRETTI.find((d) => indirizzoDistretto(d) === indirizzo); // è un distretto?
  const scheda = schede.find((s) => s.id === indirizzo);      // è una scheda?

  if (!scheda) provenienza = esigenza || null;                // ricorda da dove aprirai la prossima scheda

  let contenuto;                                              // gli elementi da mostrare
  if (testo !== "") contenuto = paginaRicerca(testo);         // la ricerca ha la precedenza
  else if (esigenza) contenuto = paginaEsigenza(esigenza);    // esigenza
  else if (sezione) contenuto = paginaSezione(sezione);       // sezione
  else if (distretto) contenuto = paginaDistretto(distretto); // distretto
  else if (indirizzo === "preferiti") contenuto = paginaPreferiti(); // preferiti
  else if (scheda) contenuto = paginaScheda(scheda);          // scheda
  else contenuto = paginaIniziale();                          // in tutti gli altri casi, la pagina iniziale
  pagina.replaceChildren(...contenuto);                       // sostituisce il contenuto

  const titolo = pagina.querySelector("h1").textContent;      // il titolo della pagina
  document.title = indirizzo === "" && testo === "" ? "Ortopedia Studio" : titolo + " - Ortopedia Studio"; // titolo della linguetta

  if (indirizzo === "preferiti" && testo === "") vaiPreferiti.setAttribute("aria-current", "page"); // siamo nei preferiti: evidenzia la voce
  else vaiPreferiti.removeAttribute("aria-current");          // altrimenti toglie l'evidenziazione
}


// ===== 7. AVVIO =====

// Legge un file di schede e segna a quale sezione appartengono.
async function leggiSezione(sezione) {
  const risposta = await fetch("dati/" + sezione.file + ".json"); // chiede il file e aspetta
  if (!risposta.ok) throw new Error("File mancante: " + sezione.file + ".json"); // se manca, segnala l'errore
  const lette = await risposta.json().catch(() => {           // trasforma il testo in dati
    throw new Error("Errore di scrittura in " + sezione.file + ".json"); // se il JSON è sbagliato
  });
  return lette.map((s) => ({ ...s, sezione }));               // aggiunge la sezione a ogni scheda
}

// Carica tutto e avvia il sito.
async function avvia() {
  try {                                                       // prova a fare quanto segue
    schede = (await Promise.all(SEZIONI.map(leggiSezione))).flat(); // legge tutti i file insieme
    schede.forEach((s) => { s.testo = testoRicerca(s); });    // prepara il testo per la ricerca
    history.scrollRestoration = "manual";                     // all'altezza della pagina pensiamo noi
    mostraPagina();                                           // mostra la prima pagina

    campoRicerca.addEventListener("input", mostraPagina);     // mentre scrivi, mostra i risultati

    document.addEventListener("click", (evento) => {          // a ogni clic nel sito
      const link = evento.target.closest("a[href^='#']");     // è un collegamento interno?
      if (!link) return;                                      // se no, non fa nulla
      apertaConClic = true;                                   // ricorda che è stato un clic
      campoRicerca.value = "";                                // svuota la ricerca
      if (link.hash === location.hash) {                      // se porta alla pagina in cui sei già
        mostraPagina();                                       // la ridisegna (serve uscendo dalla ricerca)
        window.scrollTo(0, 0);                                // e torna in cima
        apertaConClic = false;                                // ha finito
      }
    });

    window.addEventListener("scroll", () => {                 // mentre scorri
      posizioni[indirizzoAttuale] = window.scrollY;           // ricorda a che altezza sei
    }, { passive: true });                                    // senza rallentare lo scorrimento

    window.addEventListener("hashchange", () => {             // quando cambia l'indirizzo
      const altezza = apertaConClic ? 0 : posizioni[location.hash] || 0; // con un clic in cima, con Indietro dov'eri
      apertaConClic = false;                                  // pronto per la prossima volta
      campoRicerca.value = "";                                // svuota la ricerca
      indirizzoAttuale = location.hash;                       // la nuova pagina
      mostraPagina();                                         // la mostra
      pagina.querySelector("h1").focus({ preventScroll: true }); // i lettori di schermo partono dal titolo
      window.scrollTo(0, altezza);                            // va all'altezza giusta
    });
  } catch (errore) {                                          // se qualcosa va storto
    pagina.replaceChildren(crea("p", location.protocol === "file:" // pagina aperta con un doppio clic?
      ? "Le schede non si caricano aprendo il file con un doppio clic. Apri la pagina con Live Server da VS Code."
      : "Impossibile leggere le schede. " + errore.message + "."));
    console.error(errore);                                    // dettagli tecnici nella console (tasto F12)
  }
}

avvia(); // fa partire tutto

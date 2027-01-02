// APP.JS: carica i dati, decide quale pagina mostrare e gestisce ricerca e preferiti.
//
// Il sito ha un solo file HTML, ma tante pagine. L'indirizzo dice quale mostrare:
//   (niente)            la pagina iniziale
//   #reparto            la pagina di un'esigenza: pronto soccorso, reparto, sala operatoria o studio
//   #quiz/...           un quiz (js/studio.js)
//   #classificazioni    la pagina di una sezione
//   #distretto-anca     la pagina di un distretto, con le sue categorie
//   #distretto-anca/malattie   una categoria di un distretto
//   #preferiti          i preferiti
//   #numeri             i numeri di telefono del reparto
//   #pubmed             ricerca di articoli su PubMed (js/pubmed.js)
//   #account            il tuo accesso, la password e il caricamento delle schede
//   #colleghi           inviti ed elenco dei colleghi (solo amministratori)
//   #invito-...         la pagina per iscriversi, aperta da un link di invito
//   #garden             una scheda

// ===== 1. DATI DI PARTENZA =====

// Le sezioni: nome, file con le schede (è anche l'indirizzo) e descrizione.
// Il colore e l'immagine di ogni sezione sono in css/stile.css, alla voce "tinte".
const SEZIONI = [
  { nome: "Percorsi di PS", file: "percorsi", descrizione: "Che cosa fare, passo per passo, trauma per trauma." },
  { nome: "Manovre di riduzione", file: "riduzioni", descrizione: "Preparazione, manovra, gesso e controlli." },
  { nome: "Esame e regole per il PS", file: "regole", descrizione: "Domande guidate per decidere." },
  { nome: "Che cosa succede?", file: "sintomi", descrizione: "Parti dal problema: una domanda alla volta." },
  { nome: "Emergenze", file: "emergenze", descrizione: "Cosa valutare, cosa fare subito e chi chiamare." },
  { nome: "Ortogeriatria", file: "ortogeriatria", descrizione: "L'anziano fratturato: delirium, cadute, farmaci, trombosi." },
  { nome: "Quando operare", file: "indicazioni", descrizione: "Indicazioni chirurgiche per tipo di frattura, con l'accesso da usare." },
  { nome: "Accessi chirurgici", file: "accessi", descrizione: "Posizione, incisione, piano e strutture da proteggere." },
  { nome: "Regole in chirurgia", file: "chirurgia", descrizione: "Prima, durante e dopo l'intervento." },
  { nome: "Malattie", file: "malattie", descrizione: "Dalla causa al trattamento, con le domande per ripassare." },
  { nome: "Fratture", file: "fratture", descrizione: "Osso per osso: disegni, classificazioni anche AO/OTA, trattamento e complicanze." },
  { nome: "Score funzionali", file: "score", descrizione: "Quanto funziona l'articolazione, prima e dopo." },
  { nome: "Classificazioni", file: "classificazioni", descrizione: "Criteri, interpretazione e limiti." },
  { nome: "Anatomia", file: "anatomia-distretti", descrizione: "Ossa, legamenti, muscoli, fasce, nervi e vasi, distretto per distretto." },
  { nome: "Anatomia radiologica", file: "anatomia", descrizione: "Radiografie normali con le strutture numerate." },
  { nome: "Test clinici", file: "test-clinici", descrizione: "Come si fanno, con i disegni, e quanto sono affidabili." },
  { nome: "Elettroliti", file: "elettroliti", descrizione: "Soglie, sintomi, ECG e trattamento." },
  { nome: "Calcolatori", file: "calcolatori", descrizione: "Punteggi, dosi e conversioni." },
];

// Le esigenze: raccolgono ciò che serve in un certo momento di lavoro.
// Ogni gruppo ha un "tipo", che decide l'aspetto:
//   allarme    un solo strumento, grande e rosso
//   strumenti  riquadri scuri            rapido  solo i titoli
//   urgenti    solo i titoli, in rosso   problemi  riquadri con parole semplici
//   zone       le parti del corpo ("schede" contiene i distretti)
//   sezioni    collegamenti alle sezioni        riquadri  le sezioni, con colore e descrizione
//   programma  quanto hai studiato              quiz      i quiz tra cui scegliere
const ESIGENZE = [
  {
    nome: "Pronto soccorso", file: "ps", descrizione: "Valutazione, radiografia, riduzione e gesso. Scegli dove fa male.",
    gruppi: [
      { titolo: "Prima di tutto: c'è un'emergenza?", tipo: "urgenti", schede: ["shock-emorragico", "lesione-vascolare", "sindrome-compartimentale", "frattura-esposta", "infezione-articolare", "deficit-neurologico"] },
      { titolo: "Dove fa male?", tipo: "zone", schede: ["Colonna", "Spalla", "Braccio", "Gomito", "Avambraccio", "Polso e mano", "Bacino", "Anca", "Coscia", "Ginocchio", "Gamba", "Caviglia e piede"] },
      { titolo: "È un bambino?", tipo: "rapido", schede: ["anca-dolorosa-bambino", "epifisiolisi", "maltrattamento", "frattura-bambino", "sovracondiloidea-bambino", "avambraccio-bambino", "pronazione-dolorosa"] },
      { titolo: "Manovre di riduzione", tipo: "rapido", schede: ["prima-di-ridurre", "riduzione-spalla", "riduzione-omero", "riduzione-gomito", "riduzione-pronazione", "riduzione-avambraccio-bambino", "riduzione-polso", "riduzione-metacarpo", "riduzione-dita", "riduzione-anca", "riduzione-femore", "riduzione-rotula", "riduzione-ginocchio", "riduzione-gamba", "riduzione-caviglia", "gessi"] },
      { titolo: "Strumenti", tipo: "strumenti", schede: ["esame-superiore", "esame-inferiore", "esame-colonna", "canadian-cspine", "tlics", "ottawa-ginocchio", "ottawa-caviglia", "tetano", "frattura-bambino"] },
      { titolo: "Calcolatori", tipo: "strumenti", schede: ["fratture-accettabili", "misure-rx", "anestetico-locale", "tripcast", "kocher", "antibiotico-pediatrico", "paracetamolo-vena"] },
      { titolo: "Prima di mandarlo a casa", tipo: "rapido", schede: ["dimissione-gesso"] },
      { titolo: "Per approfondire", tipo: "sezioni", schede: ["fratture", "classificazioni", "anatomia", "anatomia-distretti", "test-clinici"] },
    ],
  },
  {
    nome: "Reparto", file: "reparto", descrizione: "Parti da che cosa succede: il sito ti guida una domanda alla volta.",
    gruppi: [
      { titolo: "Il paziente sta male? Parti da qui", tipo: "allarme", schede: ["news2"] },
      { titolo: "Che cosa succede?", tipo: "problemi", schede: ["dolore-arto", "respiro", "febbre", "confusione", "pressione-bassa", "non-muove", "caduta-reparto", "glicemia", "esami-sangue"] },
      { titolo: "Anziano con frattura di femore", tipo: "strumenti", schede: ["anziano-femore", "intervento-femore", "quando-operare", "anticoagulanti-femore", "4at", "dolore-anziano", "nhfs", "clearance-creatinina"] },
      { titolo: "Prevenire le complicanze", tipo: "rapido", schede: ["delirium", "tev-femore", "tev-chi", "lesioni-pressione", "farmaci-anziano", "osteoporosi-femore"] },
      { titolo: "Calcolatori", tipo: "strumenti", schede: ["insulina", "liquidi", "oppioidi", "paracetamolo-vena", "perdite-sangue", "calendario-controlli", "wells-ep", "wells-tvp", "equivalenza-steroidi", "antibiotico-pediatrico"] },
      { titolo: "Tumori e infezioni", tipo: "strumenti", schede: ["sins", "mirels", "icm-2018"] },
      { titolo: "So già che cos'è", tipo: "rapido", schede: ["sindrome-compartimentale", "shock-emorragico", "lesione-vascolare", "embolia-polmonare-tvp", "embolia-grassosa", "febbre-postoperatoria", "infezione-articolare", "deficit-neurologico"] },
      { titolo: "Elettroliti", tipo: "rapido", schede: ["iponatriemia", "ipernatriemia", "ipokaliemia", "iperkaliemia", "ipocalcemia", "ipercalcemia", "ipomagnesiemia", "ipofosfatemia"] },
    ],
  },
  {
    nome: "Sala operatoria", file: "sala-operatoria", descrizione: "Quando operare, quale accesso, regole di sala.",
    gruppi: [
      { titolo: "Dove operi?", tipo: "zone", schede: ["Colonna", "Spalla", "Braccio", "Gomito", "Avambraccio", "Polso e mano", "Bacino", "Anca", "Coscia", "Ginocchio", "Gamba", "Caviglia e piede"] },
      { titolo: "In urgenza", tipo: "strumenti", schede: ["fasciotomia-gamba", "fasciotomia-avambraccio", "fissatore-esterno"] },
      { titolo: "Elenchi completi", tipo: "sezioni", schede: ["indicazioni", "accessi", "fratture", "classificazioni", "anatomia-distretti"] },
      { titolo: "Regole per ogni intervento", tipo: "rapido", schede: ["prima-intervento", "checklist-sala", "marcatura-sito", "profilassi-adulto", "antibiotico-pediatrico", "pelle-campo", "tranexamico", "tev-chi", "laccio", "cemento-sala", "conta-garze", "dopo-intervento"] },
      { titolo: "Calcolatori", tipo: "strumenti", schede: ["sospendere-anticoagulanti", "quando-operare", "perdite-sangue", "anestetico-locale", "misure-rx", "mirels", "icm-2018"] },
      { titolo: "Com'è il risultato?", tipo: "strumenti", schede: ["constant", "harris", "lysholm", "dash"] },
      { titolo: "Qualcosa va storto", tipo: "urgenti", schede: ["shock-emorragico", "lesione-vascolare", "sindrome-compartimentale", "deficit-neurologico", "embolia-polmonare-tvp", "embolia-grassosa"] },
    ],
  },
  {
    nome: "Studio", file: "studio", descrizione: "Fratture, anatomia e malattie, distretto per distretto. Poi i quiz, anche sulle figure.",
    gruppi: [
      { titolo: "Il tuo programma", tipo: "programma" },
      { titolo: "Mettiti alla prova", tipo: "quiz" },
      { titolo: "Scegli il distretto", tipo: "zone", schede: ["Colonna", "Spalla", "Braccio", "Gomito", "Avambraccio", "Polso e mano", "Bacino", "Anca", "Coscia", "Ginocchio", "Gamba", "Caviglia e piede"] },
      { titolo: "Argomenti a parte", tipo: "temi" },
      { titolo: "Per argomento", tipo: "riquadri", schede: ["fratture", "anatomia-distretti", "malattie", "classificazioni", "test-clinici", "anatomia"] },
      { titolo: "Elenchi completi", tipo: "sezioni", schede: ["indicazioni", "accessi", "score", "calcolatori", "elettroliti"] },
    ],
  },
];

// Come chiamare i distretti nella domanda "Dove fa male?", quando il nome semplice è diverso.
const NOMI_ZONE = { Colonna: "Collo e schiena" };

// Le persone da chiamare. "cerca" sono le parole che le fanno comparire nelle schede.
const PERSONE = [
  { nome: "Rianimatore", cerca: ["rianimator"] },
  { nome: "Strutturato di turno", cerca: ["strutturato"] },
  { nome: "Internista di guardia", cerca: ["internist"] },
  { nome: "Chirurgo vascolare", cerca: ["vascolar"] },
  { nome: "Percorso ictus o neurologo", cerca: ["ictus", "neurolog"] },
  { nome: "Geriatra", cerca: ["geriatra"] },
  { nome: "Anestesista", cerca: ["anestesista"] },
  { nome: "Cardiologo", cerca: ["cardiolog"] },
  { nome: "Nefrologo", cerca: ["nefrolog"] },
  { nome: "Diabetologo", cerca: ["diabetolog", "endocrinolog"] },
  { nome: "Infettivologo o microbiologo", cerca: ["infettivolog", "microbiolog"] },
  { nome: "Centro trasfusionale", cerca: ["trasfusional"] },
  { nome: "Pediatra", cerca: ["pediatr"] },
  { nome: "Chirurgo vertebrale", cerca: ["vertebral"] },
  { nome: "Radiologia", cerca: ["radiolog"] },
];

// Gli strumenti in evidenza nella pagina iniziale.
const IN_EVIDENZA = ["news2", "fratture-accettabili", "misure-rx", "quando-operare", "tripcast", "esami-sangue", "insulina", "antibiotico-pediatrico", "tetano"];

// La pagina "Calcolatori": tutti gli strumenti, divisi per momento di lavoro. Alcuni stanno in altre sezioni.
const GRUPPI_CALCOLATORI = [
  { titolo: "Fratture e radiografie", schede: ["fratture-accettabili", "misure-rx", "ottawa-caviglia", "ottawa-ginocchio", "canadian-cspine", "tlics"] },
  { titolo: "In pronto soccorso", schede: ["tripcast", "anestetico-locale", "tetano", "kocher"] },
  { titolo: "Farmaci e dosi", schede: ["antibiotico-pediatrico", "paracetamolo-vena", "oppioidi", "insulina", "equivalenza-steroidi", "clearance-creatinina"] },
  { titolo: "Prima e dopo la sala", schede: ["quando-operare", "sospendere-anticoagulanti", "tev-chi", "perdite-sangue", "liquidi", "laccio", "calendario-controlli", "nhfs"] },
  { titolo: "Il paziente sta male", schede: ["news2", "esami-sangue", "4at", "wells-ep", "wells-tvp"] },
  { titolo: "Tumori, infezioni, artriti, colonna e mano", schede: ["mirels", "katagiri", "sins", "icm-2018", "acr-eular-ar", "mjoa", "cts6"] },
  { titolo: "Quanto funziona l'articolazione", schede: ["constant", "harris", "lysholm", "dash"] },
];

// I distretti, dall'alto in basso come sul corpo. "Generale" vale per più distretti.
const DISTRETTI = ["Colonna", "Spalla", "Braccio", "Gomito", "Avambraccio", "Polso e mano", "Bacino", "Anca", "Coscia", "Ginocchio", "Gamba", "Caviglia e piede", "Generale"];

// La figura che rappresenta ogni distretto nella pagina "Anatomia".
const COPERTINE = {
  "Colonna": "Gray409.jpg", "Spalla": "Gray410.jpg", "Braccio": "Gray525.jpg", "Gomito": "Gray329.jpg",
  "Avambraccio": "Gray418.jpg", "Polso e mano": "Gray427.jpg", "Bacino": "Gray319.jpg", "Anca": "Gray339.jpg",
  "Coscia": "Gray430.jpg", "Ginocchio": "Gray347.jpg", "Gamba": "Gray438.jpg", "Caviglia e piede": "Gray355.jpg",
};

// Il disegno che rappresenta ogni distretto nella pagina "Fratture".
const COPERTINE_FRATTURE = {
  "Colonna": "vertebra-a3", "Spalla": "neer-3", "Braccio": "holstein-lewis", "Gomito": "gartland-2",
  "Avambraccio": "monteggia", "Polso e mano": "polso-colles", "Bacino": "bacino-lc2", "Anca": "garden-3",
  "Coscia": "winquist-3", "Ginocchio": "schatzker-2", "Gamba": "tibia-alta-energia", "Caviglia e piede": "weber-b", "Generale": "diafisi-obliqua",
};

// Il disegno che rappresenta i test clinici di ogni distretto.
const COPERTINE_TEST = {
  "Colonna": "lasegue-1", "Spalla": "test-neer", "Gomito": "stress-gomito-1", "Polso e mano": "test-tinel",
  "Anca": "fadir-1", "Ginocchio": "lachman", "Caviglia e piede": "cassetto-caviglia-1", "Generale": "compartimentale-esame-1",
};

// Argomenti che attraversano più distretti. Una scheda ne fa parte se ha la "parola" tra le sue parole chiave, o se è nell'elenco "altre".
const TEMI = [
  { nome: "Bambini e ragazzi", descrizione: "Dalla displasia dell'anca alla scoliosi, più le fratture tipiche.", parola: "pediatria", altre: ["osgood-schlatter", "osteocondrite-ginocchio", "frattura-bambino", "sovracondiloidea-bambino", "avambraccio-bambino", "pronazione-dolorosa", "riduzione-avambraccio-bambino", "riduzione-pronazione", "antibiotico-pediatrico", "kocher"] },
  { nome: "Tumori", descrizione: "Dalla lesione trovata per caso alle metastasi.", parola: "tumori", altre: ["mirels", "sins", "metastasi-colonna"] },
  { nome: "Protesi", descrizione: "Come sono fatte e che cosa può andare storto.", parola: "protesi", altre: ["protesi-anca", "protesi-ginocchio", "cemento-sala", "harris", "icm-2018"] },
];

// Le malattie che mancano ancora: le mostra la pagina del distretto. Quando una scheda è pronta, si toglie da qui.
const IN_PREPARAZIONE = {
};
const LUOGHI = [...DISTRETTI, ...TEMI.map((t) => t.nome)];     // tutto ciò che ha una sua pagina con le categorie

// Dice se una scheda sta in un distretto o in un argomento.
function appartiene(scheda, nome) {
  const tema = TEMI.find((t) => t.nome === nome);             // è un argomento?
  return tema ? scheda.paroleChiave.includes(tema.parola) || tema.altre.includes(scheda.id) : scheda.distretto === nome;
}

// "let" crea un nome il cui valore può cambiare.
let schede = [];                       // tutte le schede lette dal database
let membro = null;                     // chi è entrato: nome e ruolo. null = nessuno
let preferiti = leggiPreferiti();      // i codici delle schede preferite
let provenienza = null;                // l'esigenza da cui sei arrivato, per il percorso in alto
let apertaConClic = false;             // vero se la pagina è stata aperta con un clic
let indirizzoAttuale = location.hash;  // la pagina in cui ci troviamo
const posizioni = {};                  // a che altezza eri in ogni pagina, per il tasto Indietro

// Elementi della pagina che ci servono, cercati per "id".
const campoRicerca = document.getElementById("ricerca"); // il campo di ricerca
const vaiPreferiti = document.getElementById("vai-preferiti"); // il collegamento ai preferiti
const vaiAccount = document.getElementById("vai-account"); // il collegamento all'account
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

// I numeri di telefono del reparto: anche questi restano solo in questo browser.
// Non vanno mai scritti nei file del sito, che sono pubblici.
function leggiNumeri() {
  try {                                                        // prova a leggere
    const numeri = JSON.parse(localStorage.getItem("numeri")) || {}; // nome della persona e numero
    const vecchio = numeri["Ortopedico di guardia"];           // il nome usato in passato
    if (vecchio && numeri["Strutturato di turno"] === undefined) numeri["Strutturato di turno"] = vecchio; // conserva quel numero
    return numeri;                                             // li restituisce
  } catch (errore) {                                           // se la memoria non è disponibile
    return {};                                                 // nessun numero
  }
}

// Salva un numero. Restituisce vero se ci è riuscito.
function salvaNumero(nome, numero) {
  try {                                                        // prova a salvare
    localStorage.setItem("numeri", JSON.stringify({ ...leggiNumeri(), [nome]: numero })); // aggiunge o aggiorna
    return true;                                               // riuscito
  } catch (errore) {                                           // se non è possibile
    return false;                                              // lo segnala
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
    s.nomeBreve || "",                                                    // nome corto
    ...s.paroleChiave,                                                    // sinonimi
    ...s.criteri.map((c) => c.nome + " " + c.testo),                      // criteri
    ...(s.ricorda || []),                                                 // da ricordare
    ...(s.capitoli || []).flatMap((c) => c.punti),                        // capitoli delle malattie
    ...(s.immagini || []).flatMap((m) => m.punti.map((p) => p.nome)),     // strutture nelle figure
    ...(s.tipi || []).flatMap((t) => [t.titolo, ...t.disegni.map((d) => d.nome)]), // tipi di frattura
    ...(s.ao ? [...s.ao.gruppi.flatMap((g) => [g.titolo, ...g.disegni.map((d) => d.codice + " " + d.nome)]), ...s.ao.tabelle.flatMap((t) => [t.titolo, ...t.righe.flat()])] : []), // codici AO/OTA
    ...(s.tabelle || []).flatMap((t) => t.righe.flat()),                  // muscoli, legamenti e nervi nelle tabelle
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
    voce.append(crea("strong", (eStudiata(s) ? "✓ " : "") + s.titolo), crea("small", s.definizione), etichettaDi(s)); // titolo (con la spunta, se l'hai studiata), definizione, etichetta
    riquadro.append(voce);                                    // lo aggiunge
  });
  return riquadro;                                            // lo restituisce
}

// Crea i riquadri con una figura: immagine e nome.
// Ogni voce ha: nome, indirizzo da aprire e file della figura. "classe" cambia l'aspetto: "disegnate" per i disegni delle fratture.
function creaTavole(voci, classe = "") {
  const griglia = crea("div", "", "tavole " + classe);        // contenitore
  voci.forEach((v) => {                                       // per ogni voce
    const riquadro = creaLink("", v.indirizzo, "tavola-link"); // il collegamento
    const immagine = crea("img");                             // la figura
    immagine.src = "immagini/" + v.figura;                    // dove si trova
    immagine.alt = "";                                        // è decorativa: il nome è scritto sotto
    immagine.loading = "lazy";                                // la carica solo quando serve
    riquadro.append(immagine, crea("strong", v.nome));        // figura e nome
    griglia.append(riquadro);                                 // lo aggiunge
  });
  return griglia;                                             // la restituisce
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

// Crea i collegamenti ad altre schede, partendo dai loro codici.
function creaCollegamenti(codici) {
  const gruppo = crea("div", "", "collegamenti");             // contenitore
  trovaSchede(codici).forEach((s) => gruppo.append(creaLink("Apri: " + (s.nomeBreve || s.titolo), s.id, "pulsante"))); // un pulsante per scheda
  return gruppo;                                              // lo restituisce
}

// Crea i pulsanti per telefonare alle persone nominate in un testo.
function creaChiamate(testo) {
  const gruppo = crea("div", "", "chiamate");                 // contenitore
  const numeri = leggiNumeri();                               // i numeri salvati
  const citate = PERSONE.filter((p) => p.cerca.some((c) => testo.toLowerCase().includes(c))); // le persone nominate
  citate.filter((p) => numeri[p.nome]).forEach((p) => {       // quelle di cui c'è il numero
    const link = crea("a", p.nome + ": " + numeri[p.nome], "pulsante chiama"); // nome e numero
    link.href = "tel:" + numeri[p.nome].replace(/[^0-9+*#]/g, ""); // sul telefono, il clic chiama
    gruppo.append(link);                                      // lo aggiunge
  });
  if (citate.some((p) => !numeri[p.nome])) gruppo.append(creaLink("Aggiungi i numeri di telefono", "numeri")); // manca qualche numero
  return gruppo;                                              // lo restituisce
}

// Crea i riquadri con i problemi, in parole semplici.
function creaProblemi(elenco) {
  const griglia = crea("div", "", "problemi");                // contenitore
  elenco.forEach((s) => {                                     // per ogni problema
    const riquadro = creaLink("", s.id, "problema");          // il collegamento
    riquadro.append(crea("strong", s.nomeBreve || s.titolo), crea("span", s.inBreve || "")); // problema ed esempi
    griglia.append(riquadro);                                 // lo aggiunge
  });
  return griglia;                                             // la restituisce
}

// Crea i riquadri delle parti del corpo.
function creaZone(distretti) {
  const griglia = crea("div", "", "zone");                    // contenitore
  distretti.forEach((d) => griglia.append(creaLink(NOMI_ZONE[d] || d, indirizzoDistretto(d), "zona tinta-" + indirizzoDistretto(d)))); // uno per parte
  return griglia;                                             // la restituisce
}

// Crea un gruppo di una pagina "esigenza", secondo il suo tipo.
function creaGruppo(gruppo) {
  if (gruppo.tipo === "zone") return creaZone(gruppo.schede); // parti del corpo
  if (gruppo.tipo === "programma") return creaProgramma();    // quanto hai studiato (studio.js)
  if (gruppo.tipo === "quiz") return creaSceltaQuiz();        // i quiz (studio.js)
  if (gruppo.tipo === "temi") {                               // bambini, protesi
    const temi = crea("div", "", "riquadri");
    temi.append(...TEMI.map((t) => creaRiquadro({ ...t, file: indirizzoDistretto(t.nome) })));
    return temi;
  }
  if (gruppo.tipo === "riquadri") {                           // le sezioni, con il loro colore
    const riquadri = crea("div", "", "riquadri");
    riquadri.append(...gruppo.schede.map((file) => creaRiquadro(SEZIONI.find((s) => s.file === file))));
    return riquadri;
  }
  if (gruppo.tipo === "sezioni") {                            // collegamenti alle sezioni
    const altro = crea("div", "", "distretti");               // contenitore
    altro.append(...gruppo.schede.map((file) => creaLink(SEZIONI.find((s) => s.file === file).nome, file))); // uno per sezione
    return altro;
  }
  const elenco = trovaSchede(gruppo.schede);                  // negli altri casi sono schede
  if (gruppo.tipo === "problemi") return creaProblemi(elenco); // parole semplici
  if (gruppo.tipo === "rapido") return creaElencoRapido(elenco); // solo titoli
  if (gruppo.tipo === "urgenti") {                            // solo titoli, in rosso
    const urgenti = creaElencoRapido(elenco);                 // l'elenco
    urgenti.classList.add("urgenti");                         // con il suo colore
    return urgenti;
  }
  const strumenti = creaStrumenti(elenco);                    // strumenti
  if (gruppo.tipo === "allarme") strumenti.classList.add("allarme"); // grande e rosso
  return strumenti;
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
  if (schede.length === 0) {                                  // il database è ancora vuoto
    const vuoto = [creaTestata("Ortopedia Studio", "Non ci sono ancora schede nel database.", "anatomia")];
    if (membro.ruolo === "amministratore") vuoto.push(creaLink("Carica le schede", "account", "pulsante")); // l'amministratore può caricarle
    return vuoto;
  }

  const esigenze = crea("div", "", "riquadri grandi");        // i riquadri grandi: pronto soccorso, reparto, sala e studio
  esigenze.append(...ESIGENZE.map(creaRiquadro));             // uno per esigenza

  const articoli = crea("div", "", "riquadri");               // il riquadro di PubMed
  articoli.append(creaRiquadro({ file: "pubmed", nome: "Cerca su PubMed", descrizione: "Linee guida, revisioni e studi. Puoi scrivere in italiano." }));

  const distretti = crea("div", "", "distretti");             // collegamenti ai distretti
  DISTRETTI.filter((d) => schede.some((s) => s.distretto === d)) // solo quelli che hanno schede
    .forEach((d) => distretti.append(creaLink(d, indirizzoDistretto(d)))); // un collegamento per ognuno

  const titolo = crea("h1", "Ortopedia Studio", "solo-lettori"); // titolo per i lettori di schermo
  titolo.tabIndex = -1;                                       // permette di spostarci la lettura
  return [                                                    // compone la pagina
    titolo, esigenze,                                         // dove sei: pronto soccorso, reparto, sala o studio
    crea("h2", "Strumenti"), creaStrumenti(trovaSchede(IN_EVIDENZA)), // calcoli e regole, a un clic
    creaLink("Tutti i calcolatori", "calcolatori", "pulsante"), // la pagina con tutti gli altri
    crea("h2", "Articoli scientifici"), articoli,             // la ricerca su PubMed
    crea("h2", "Per distretto"), distretti,                   // i distretti
  ];
}

// La pagina di un'esigenza: un titolo e un gruppo dopo l'altro.
function paginaEsigenza(esigenza) {
  const gruppi = esigenza.gruppi.flatMap((g) => [crea("h2", g.titolo), creaGruppo(g)]); // titolo e contenuto di ogni gruppo
  if (esigenza.file === "studio") return [creaPercorso([]), creaTestata(esigenza.nome, esigenza.descrizione, esigenza.file), ...gruppi]; // per studiare i telefoni non servono
  const numeri = crea("div", "", "distretti");                // il collegamento ai numeri
  numeri.append(creaLink("Aggiungi o cambia i numeri", "numeri")); // apre la pagina
  return [creaPercorso([]), creaTestata(esigenza.nome, esigenza.descrizione, esigenza.file), ...gruppi, crea("h2", "Numeri di telefono"), numeri]; // compone la pagina
}

// La pagina con i numeri di telefono del reparto.
function paginaNumeri() {
  const numeri = leggiNumeri();                               // quelli già salvati
  const blocco = crea("section", "", "blocco");               // il riquadro
  const campi = crea("div", "", "campi");                     // i campi
  const stato = crea("p", "Ogni numero si salva mentre lo scrivi.", "introduzione"); // messaggio
  stato.setAttribute("role", "status");                       // letto quando cambia
  PERSONE.forEach((p) => {                                    // un campo per persona
    const campo = crea("input");                              // il campo
    campo.type = "tel";                                       // tastiera da telefono
    campo.autocomplete = "off";                               // nessun suggerimento
    campo.value = numeri[p.nome] || "";                       // il numero già salvato
    campo.addEventListener("input", () => {                   // mentre scrivi
      stato.textContent = salvaNumero(p.nome, campo.value.trim()) // salva e lo dice
        ? "Salvato in questo browser."
        : "Questo browser non permette di salvare i numeri.";
    });
    campi.append(creaEtichetta(p.nome, campo));               // etichetta e campo
  });
  blocco.append(campi, stato);                                // compone il riquadro
  return [creaPercorso([]), creaTestata("Numeri di telefono", "Compaiono nelle schede, quando c'è qualcuno da chiamare. Restano solo in questo browser: non vengono pubblicati.", "preferiti"), blocco]; // compone la pagina
}

// La pagina di una sezione: le schede in ordine di distretto.
function paginaSezione(sez) {
  if (sez.file === "calcolatori") {                           // i calcolatori sono divisi per uso, non per distretto
    const messi = GRUPPI_CALCOLATORI.flatMap((g) => g.schede); // quelli già in un gruppo
    const altri = schede.filter((s) => s.sezione === sez && !messi.includes(s.id)); // eventuali altri, per non perderli
    return [
      creaPercorso([]), creaTestata(sez.nome, "Divisi per momento di lavoro. Non scrivere mai dati che identificano il paziente.", sez.file),
      ...GRUPPI_CALCOLATORI.flatMap((g) => [crea("h2", g.titolo), creaStrumenti(trovaSchede(g.schede))]), // un gruppo dopo l'altro
      ...(altri.length > 0 ? [crea("h2", "Altri"), creaStrumenti(altri)] : []), // solo se ce ne sono
    ];
  }
  if (sez.file === "anatomia-distretti") {                    // l'anatomia si sceglie dal distretto
    const voci = DISTRETTI.filter((d) => schede.some((s) => s.sezione === sez && s.distretto === d)) // solo i distretti che hanno le schede
      .map((d) => ({ nome: d, indirizzo: indirizzoDistretto(d) + "/" + sez.file, figura: COPERTINE[d] })); // ognuno con la sua figura
    return [creaPercorso([]), creaTestata(sez.nome, sez.descrizione, sez.file), crea("h2", "Scegli il distretto"), creaTavole(voci)];
  }
  if (sez.file === "fratture") {                              // anche le fratture si scelgono dal distretto
    const voci = DISTRETTI.filter((d) => schede.some((s) => s.sezione === sez && s.distretto === d)) // solo i distretti che hanno le schede
      .map((d) => ({ nome: d === "Generale" ? "Le basi" : d, indirizzo: indirizzoDistretto(d) + "/" + sez.file, figura: "fratture/" + COPERTINE_FRATTURE[d] + ".svg" })); // ognuno con il suo disegno
    return [creaPercorso([]), creaTestata(sez.nome, sez.descrizione, sez.file), crea("h2", "Scegli il distretto"), creaTavole(voci, "disegnate")];
  }
  if (sez.file === "test-clinici") {                          // i test clinici: prima il distretto, poi il test
    const voci = DISTRETTI.filter((d) => schede.some((s) => s.sezione === sez && s.distretto === d)) // solo i distretti che hanno le schede
      .map((d) => ({ nome: d + " (" + schede.filter((s) => s.sezione === sez && s.distretto === d).length + ")", indirizzo: indirizzoDistretto(d) + "/" + sez.file, figura: "test/" + COPERTINE_TEST[d] + ".svg" })); // nome, quanti test e un disegno
    return [creaPercorso([]), creaTestata(sez.nome, sez.descrizione, sez.file), crea("h2", "Scegli il distretto"), creaTavole(voci, "disegnate larghe")];
  }
  const posto = (s) => DISTRETTI.indexOf(s.distretto);        // la posizione del distretto nell'elenco
  const elenco = schede.filter((s) => s.sezione === sez)      // le schede della sezione...
    .sort((a, b) => posto(a) - posto(b));                     // ...dall'alto in basso come sul corpo
  return [
    creaPercorso([]),                                         // Home
    creaTestata(sez.nome, sez.descrizione, sez.file),         // testata colorata
    creaElencoSchede(elenco, etichettaDistretto),             // le schede, con il distretto
  ];
}

// Le categorie di un distretto, nell'ordine in cui compaiono. Dipendono da dove arrivi.
const CATEGORIE_STUDIO = ["anatomia-distretti", "fratture", "malattie", "classificazioni", "test-clinici", "anatomia", "percorsi", "indicazioni", "accessi", "score"];
const CATEGORIE_SALA = ["indicazioni", "accessi", "fratture", "anatomia-distretti", "classificazioni", "score"];
const CATEGORIE_TUTTE = ["percorsi", "riduzioni", "fratture", "emergenze", "sintomi", "ortogeriatria", "regole", "malattie", "indicazioni", "accessi", "chirurgia", "classificazioni", "test-clinici", "anatomia-distretti", "anatomia", "score", "elettroliti", "calcolatori"];
const SUBITO = ["percorsi", "riduzioni", "emergenze", "sintomi", "ortogeriatria"]; // dal pronto soccorso e dal reparto queste si vedono senza altri clic

// Le schede di un distretto, divise per categoria. Salta le categorie vuote.
function categorieDistretto(nome) {
  const da = provenienza === null ? "" : provenienza.file;     // da dove arrivi
  const ordine = da === "studio" ? CATEGORIE_STUDIO : da === "sala-operatoria" ? CATEGORIE_SALA : CATEGORIE_TUTTE;
  return ordine.map((file) => ({ sezione: SEZIONI.find((s) => s.file === file), elenco: schede.filter((s) => appartiene(s, nome) && s.sezione.file === file) }))
    .filter((c) => c.elenco.length > 0);
}

// Un pulsante per categoria, con il suo colore e il numero di schede.
function creaPulsantiCategorie(nome, categorie) {
  const griglia = crea("div", "", "riquadri categorie");
  categorie.forEach(({ sezione, elenco }) => {
    const pulsante = creaLink("", indirizzoDistretto(nome) + "/" + sezione.file, "riquadro tinta-" + sezione.file);
    const fatte = elenco.filter((s) => s.capitoli && eStudiata(s)).length; // le malattie già studiate
    pulsante.append(crea("strong", sezione.nome), crea("span", quante(elenco.length) + (fatte > 0 ? ", " + fatte + (fatte === 1 ? " studiata" : " studiate") : "")));
    griglia.append(pulsante);
  });
  return griglia;
}

// Il riquadro con le malattie non ancora scritte. Restituisce un elenco vuoto se non ne manca nessuna.
function creaInPreparazione(nome) {
  const mancano = IN_PREPARAZIONE[nome] || [];                 // le malattie che mancano in questo distretto
  if (mancano.length === 0) return [];                         // il distretto è completo
  const riquadro = crea("details", "", "blocco preparazione"); // si apre con un clic: non deve distrarre
  riquadro.append(crea("summary", "In preparazione: " + mancano.length + " malattie"), creaElenco(mancano)); // titolo ed elenco
  return [riquadro];                                           // da mettere in fondo alla pagina
}

// La pagina di un distretto: le categorie tra cui scegliere.
function paginaDistretto(nome) {
  const categorie = categorieDistretto(nome);
  const totale = categorie.reduce((somma, c) => somma + c.elenco.length, 0); // quante schede in tutto
  const percorso = creaPercorso(provenienza ? [creaLink(provenienza.nome, provenienza.file)] : []); // puoi tornare da dove vieni
  const testata = creaTestata(nome, quante(totale), indirizzoDistretto(nome));
  if (totale === 0) return [percorso, testata, crea("p", "Non ci sono ancora schede per questo distretto.", "introduzione")];

  const urgenza = provenienza !== null && ["ps", "reparto"].includes(provenienza.file); // qui conta la velocità
  const subito = urgenza ? categorie.filter((c) => SUBITO.includes(c.sezione.file)) : [];
  const altre = categorie.filter((c) => !subito.includes(c));  // quelle dietro un pulsante
  const quiz = provenienza && provenienza.file === "studio" && categorie.some((c) => c.elenco.some((s) => s.domande || s.immagini)) // da Studio, il quiz del distretto
    ? [creaLink("Quiz: " + nome, "quiz/" + indirizzoDistretto(nome), "pulsante verso-quiz")] : [];
  return [percorso, testata, ...quiz,
    ...subito.flatMap((c) => [crea("h2", c.sezione.nome), creaElencoSchede(c.elenco, etichettaSezione)]),
    ...(altre.length > 0 ? [crea("h2", subito.length > 0 ? "Altro" : "Scegli la categoria"), creaPulsantiCategorie(nome, altre)] : []),
    ...(urgenza ? [] : creaInPreparazione(nome))];             // che cosa manca: non serve in pronto soccorso
}

// Le fratture di un distretto, divise per osso: per ogni osso un titolo e i riquadri con il disegno.
function creaFratturePerOsso(elenco) {
  const ossa = [...new Set(elenco.map((s) => s.osso))];       // i nomi delle ossa, una volta sola
  return ossa.flatMap((osso) => [                             // per ogni osso...
    crea("h2", osso),                                         // ...il titolo
    creaTavole(elenco.filter((s) => s.osso === osso).map((s) => ({ nome: s.titolo, indirizzo: s.id, figura: "fratture/" + s.copertina })), "disegnate"), // ...e le sue fratture
  ]);
}

// I test clinici di un distretto, divisi per ciò che cercano (cuffia, menischi, nervi...). L'ordine è quello del file dei dati.
function creaTestPerGruppo(elenco) {
  const gruppi = [...new Set(elenco.map((s) => s.gruppo))];   // i nomi dei gruppi, una volta sola
  return gruppi.flatMap((gruppo) => [                         // per ogni gruppo...
    crea("h2", gruppo),                                       // ...il titolo
    creaTavole(elenco.filter((s) => s.gruppo === gruppo).map((s) => ({ nome: s.titolo, indirizzo: s.id, figura: "test/" + s.disegni[0].file })), "disegnate larghe"), // ...e i suoi test
  ]);
}

// La pagina di una categoria dentro un distretto, per esempio le malattie del ginocchio.
function paginaCategoria(nome, sezione) {
  const elenco = schede.filter((s) => appartiene(s, nome) && s.sezione === sezione);
  const percorso = [...(provenienza ? [creaLink(provenienza.nome, provenienza.file)] : []), creaLink(nome, indirizzoDistretto(nome))];
  return [creaPercorso(percorso), creaTestata(nome + ": " + sezione.nome[0].toLowerCase() + sezione.nome.slice(1), quante(elenco.length), sezione.file),
    ...(elenco.length > 0 && sezione.file === "fratture" ? creaFratturePerOsso(elenco) // le fratture sono divise per osso
      : elenco.length > 0 && sezione.file === "test-clinici" ? creaTestPerGruppo(elenco) // i test sono divisi per gruppo
      : elenco.length > 0 && sezione.file === "anatomia-distretti" // l'anatomia ha una figura per ogni scheda
      ? [creaTavole(elenco.map((s) => ({ nome: s.titolo.split(": ")[1][0].toUpperCase() + s.titolo.split(": ")[1].slice(1), indirizzo: s.id, figura: s.immagini[0].file })))]
      : elenco.length > 0 ? [creaElencoSchede(elenco, () => "")] : [crea("p", "Non ci sono ancora schede per questa categoria.", "introduzione")])];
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
  const distretto = indirizzoDistretto(scheda.distretto);     // l'indirizzo del suo distretto
  return [creaPercorso([                                      // Home / provenienza / distretto / categoria
    ...(provenienza ? [creaLink(provenienza.nome, provenienza.file)] : []), // pronto soccorso, reparto, sala o studio
    creaLink(scheda.distretto, distretto),                    // vai al distretto
    creaLink(scheda.sezione.nome, distretto + "/" + scheda.sezione.file), // e alla sua categoria
  ]), contenuto, ...(RICERCHE_SCHEDE[scheda.id] ? [creaLink("Cerca articoli su PubMed", indirizzoPubmed(RICERCHE_SCHEDE[scheda.id]), "pulsante verso-pubmed")] : [])]; // la scheda e, se c'è, la ricerca pronta
}

// La pagina con i risultati della ricerca.
function paginaRicerca(testo) {
  const trovate = cerca(testo);                               // le schede trovate
  const conteggio = crea("p", trovate.length > 0 ? quante(trovate.length) : "Nessuna scheda trovata. Prova con meno parole.", "introduzione"); // quante sono
  conteggio.setAttribute("role", "status");                   // i lettori di schermo lo leggono
  return [creaTestata("Risultati per «" + testo + "»", "", "ricerca"), conteggio, creaElencoSchede(trovate, etichettaSezione), // titolo, numero, elenco
    creaLink("Cerca «" + testo + "» su PubMed", indirizzoPubmed(testo), "pulsante verso-pubmed")]; // e gli articoli
}


// ===== 6. QUALE PAGINA MOSTRARE =====

// Mostra la pagina per entrare e nasconde la barra di ricerca.
function mostraAccesso(avviso) {
  membro = null;                                              // nessuno è dentro
  schede = [];                                                // toglie le schede dalla memoria
  campoRicerca.value = "";                                    // svuota la ricerca
  document.body.classList.add("fuori");                       // il CSS nasconde ricerca, preferiti e account
  const invito = location.hash.match(/^#invito-([0-9a-f]{32})$/); // sei arrivato con un link di invito?
  pagina.replaceChildren(...(invito && !avviso                // le disegna account.js
    ? paginaIscrizione(invito[1], apri)                       // sì: la pagina per iscriversi
    : paginaAccesso(avviso, apri)));                          // no: quella per entrare
  document.title = (invito ? "Iscrizione" : "Accesso") + " - Ortopedia Studio"; // titolo della linguetta
}

// Esce dal sito.
async function uscita() {
  await esci();                                               // annulla la sessione (accesso.js)
  location.hash = "";                                         // torna all'indirizzo iniziale
  mostraAccesso("");                                          // mostra il modulo
}

// Legge l'indirizzo e mostra la pagina giusta.
function mostraPagina() {
  if (!membro) return;                                        // se non sei entrato, resta il modulo di accesso
  const testo = campoRicerca.value.trim();                    // cosa c'è scritto nella ricerca
  let indirizzo = location.hash.slice(1);                     // l'indirizzo senza cancelletto
  try { indirizzo = decodeURIComponent(indirizzo); } catch (errore) { indirizzo = ""; } // con gli accenti al loro posto
  const esigenza = ESIGENZE.find((e) => e.file === indirizzo); // è un'esigenza?
  const sezione = SEZIONI.find((s) => s.file === indirizzo);  // è una sezione?
  const distretto = LUOGHI.find((d) => indirizzoDistretto(d) === indirizzo); // è un distretto o un argomento?
  const [parteDistretto, parteCategoria] = indirizzo.split("/"); // "distretto-ginocchio/malattie"
  const distrettoScelto = LUOGHI.find((d) => indirizzoDistretto(d) === parteDistretto);
  const categoria = distrettoScelto && SEZIONI.find((s) => s.file === parteCategoria); // è una categoria di un distretto?
  const scheda = schede.find((s) => s.id === indirizzo);      // è una scheda?

  if (esigenza) provenienza = esigenza;                       // ricorda da dove aprirai le prossime schede
  else if (indirizzo === "" || sezione) provenienza = null;   // dalla Home o da una sezione, dimentica

  let contenuto;                                              // gli elementi da mostrare
  if (testo !== "") contenuto = paginaRicerca(testo);         // la ricerca ha la precedenza
  else if (esigenza) contenuto = paginaEsigenza(esigenza);    // esigenza
  else if (sezione) contenuto = paginaSezione(sezione);       // sezione
  else if (distretto) contenuto = paginaDistretto(distretto); // distretto
  else if (categoria) contenuto = paginaCategoria(distrettoScelto, categoria); // categoria di un distretto
  else if (indirizzo === "numeri") contenuto = paginaNumeri(); // numeri di telefono
  else if (indirizzo === "preferiti") contenuto = paginaPreferiti(); // preferiti
  else if (indirizzo === "account") contenuto = paginaAccount(membro, uscita, caricaSchede); // account
  else if (indirizzo === "colleghi" && membro.ruolo === "amministratore") contenuto = paginaColleghi(); // colleghi
  else if (indirizzo === "pubmed" || indirizzo.startsWith("pubmed/")) contenuto = paginaPubmed(indirizzo); // articoli
  else if (indirizzo === "quiz" || indirizzo.startsWith("quiz/")) contenuto = paginaQuiz(indirizzo); // quiz
  else if (scheda) contenuto = paginaScheda(scheda);          // scheda
  else contenuto = paginaIniziale();                          // in tutti gli altri casi, la pagina iniziale
  pagina.replaceChildren(...contenuto);                       // sostituisce il contenuto

  const titolo = pagina.querySelector("h1").textContent;      // il titolo della pagina
  document.title = indirizzo === "" && testo === "" ? "Ortopedia Studio" : titolo + " - Ortopedia Studio"; // titolo della linguetta

  if (indirizzo === "preferiti" && testo === "") vaiPreferiti.setAttribute("aria-current", "page"); // siamo nei preferiti: evidenzia la voce
  else vaiPreferiti.removeAttribute("aria-current");          // altrimenti toglie l'evidenziazione
  if (indirizzo === "account" && testo === "") vaiAccount.setAttribute("aria-current", "page"); // lo stesso per l'account
  else vaiAccount.removeAttribute("aria-current");
}


// ===== 7. AVVIO =====

// Legge le schede dal database e segna a quale sezione appartengono.
async function caricaSchede() {
  const righe = await leggiSchede();                          // le chiede al database (accesso.js)
  schede = SEZIONI.flatMap((sezione) => righe                 // una sezione alla volta, nell'ordine del sito
    .filter((r) => r.sezione === sezione.file)                // le sue righe
    .map((r) => ({ ...r.contenuto, sezione })));              // la scheda, con la sua sezione
  schede.forEach((s) => { s.testo = testoRicerca(s); });      // prepara il testo per la ricerca
}

// Se sei già entrato apre il sito, altrimenti mostra il modulo di accesso.
async function apri() {
  if (!(await sessioneValida())) return mostraAccesso("");    // nessuna sessione: bisogna entrare
  const chi = await leggiMembro();                            // nome e ruolo
  if (!chi) {                                                 // account esistente ma non autorizzato
    await esci();                                             // lo fa uscire
    return mostraAccesso("Questo account non è tra i membri autorizzati. Chiedi all'amministratore.");
  }
  await caricaSchede();                                       // legge le schede
  membro = chi;                                               // da qui sei dentro
  document.body.classList.remove("fuori");                    // ricompaiono ricerca, preferiti e account
  mostraPagina();                                             // mostra la pagina richiesta
}

// Prepara la pagina e avvia il sito.
async function avvia() {
  try {                                                       // prova a fare quanto segue
    history.scrollRestoration = "manual";                     // all'altezza della pagina pensiamo noi
    campoRicerca.addEventListener("input", mostraPagina);     // mentre scrivi, mostra i risultati

    document.addEventListener("click", (evento) => {          // a ogni clic nel sito
      const link = evento.target.closest("a[href^='#']");     // è un collegamento interno?
      if (!link || !membro) return;                           // se no, o se non sei entrato, non fa nulla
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
      if (!membro) return mostraAccesso("");                  // se non sei entrato: accesso o iscrizione
      mostraPagina();                                         // la mostra
      pagina.querySelector("h1").focus({ preventScroll: true }); // i lettori di schermo partono dal titolo
      window.scrollTo(0, altezza);                            // va all'altezza giusta
    });

    await apri();                                             // entra nel sito o chiede l'accesso
  } catch (errore) {                                          // se qualcosa va storto
    pagina.replaceChildren(crea("p", "Non riesco ad aprire il sito. " + errore.message + " Poi ricarica la pagina.")); // lo spiega
    console.error(errore);                                    // dettagli tecnici nella console (tasto F12)
  }
}

avvia(); // fa partire tutto

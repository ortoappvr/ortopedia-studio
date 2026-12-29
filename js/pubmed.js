// PUBMED.JS: cerca articoli scientifici su PubMed, la banca dati della National Library of Medicine.
// Usa il servizio pubblico e gratuito "E-utilities": nessuna chiave, al massimo 3 richieste al secondo.
// Gli articoli arrivano ogni volta da PubMed: il sito non ne conserva una copia.

const SERVIZIO_PUBMED = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"; // l'indirizzo del servizio
const PER_PAGINA = 10;                                         // quanti articoli mostrare alla volta

// I tipi di studio che si possono scegliere, con il filtro di PubMed.
const TIPI_STUDIO = {
  solidi: { nome: "Prove più solide (linee guida, revisioni, randomizzati)", filtro: '("practice guideline"[pt] OR guideline[pt] OR systematic[sb] OR "meta-analysis"[pt] OR "randomized controlled trial"[pt])' },
  "linee-guida": { nome: "Linee guida", filtro: '("practice guideline"[pt] OR guideline[pt])' },
  revisioni: { nome: "Revisioni sistematiche e metanalisi", filtro: '(systematic[sb] OR "meta-analysis"[pt])' },
  randomizzati: { nome: "Studi randomizzati", filtro: '"randomized controlled trial"[pt]' },
  tutti: { nome: "Tutti, anche casi clinici e studi deboli", filtro: "" },
};
const PERIODI = { "0": "Sempre", "5": "Ultimi 5 anni", "10": "Ultimi 10 anni" }; // quanto indietro andare

// Come chiamare in italiano i tipi di pubblicazione, dal più al meno importante.
const NOMI_TIPI = [
  ["Practice Guideline", "Linea guida"], ["Guideline", "Linea guida"], ["Meta-Analysis", "Metanalisi"],
  ["Systematic Review", "Revisione sistematica"], ["Randomized Controlled Trial", "Studio randomizzato"],
  ["Preprint", "Preprint: non ancora valutato da revisori"], ["Case Reports", "Caso clinico"], ["Editorial", "Editoriale"],
  ["Letter", "Lettera"], ["Comment", "Commento"], ["Review", "Revisione"], ["Observational Study", "Studio osservazionale"], ["Clinical Trial", "Studio clinico"],
];


// ===== 1. DALLA DOMANDA AI CONCETTI =====
// La domanda non si traduce parola per parola: si cercano i concetti che contiene (glossario.js),
// e ogni concetto diventa un gruppo di termini e sinonimi. I gruppi si combinano con AND.

// Le parole che non aiutano a cercare, in italiano e in inglese.
const DA_SALTARE = new Set(("il lo la i gli le l un uno una di del dello della dei degli delle dell d a al allo alla ai agli alle all da dal dallo dalla dai dalle dall in nel nello nella nei negli nelle nell con col su sul sullo sulla sui sulle sull per tra fra e ed o od che chi come dopo prima se non si ci ne e' piu meno anche ancora solo sempre mai "
  + "quando quale quali quanto quanta quanti perche dove cosa meglio migliore migliori peggio migliora migliorare riduce ridotta ridurre ridotto diminuisce aumenta aumentare aumentato serve servono fare fa fatto si deve devo bisogna conviene puo possono usare uso usa utile utili utilita efficace efficacia sicuro sicura sicurezza necessario necessaria indicato indicata indicazione indicazioni "
  + "senza tenere mettere togliere scegliere no entro ora ore giorno giorni settimana settimane mese mesi anno anni presto subito tardi tempo tempi attesa aspettare oltre almeno paziente pazienti persona persone caso casi studio studi effetto effetti confronto contro rispetto versus vs differenza ruolo gestione "
  + "of the an and or for to with without after before versus on by from is are does do what which when how best patients patient effect outcomes between").split(" "));

// Riduce una parola alla radice: "fratture" e "frattura" diventano uguali.
function radice(parola) {
  const p = semplifica(parola);                                // minuscolo e senza accenti (vedi app.js)
  return p.length > 3 ? p.replace(/(che|chi|ghe|ghi)$/, (f) => f[0]).replace(/s$/, "").replace(/[aeio]+$/, "") : p; // toglie la "s" inglese e le vocali finali
}
const radici = (testo) => testo.split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(radice).join(" "); // di un'espressione intera

// Il dizionario "espressione: concetto". Si prepara una volta sola, alla prima ricerca.
let DIZIONARIO = null;
function preparaGlossario() {
  if (DIZIONARIO) return;
  DIZIONARIO = new Map();
  const aggiungi = (parole, voce) => parole.forEach((p) => { const r = radici(p.replaceAll("*", "")); if (r && !DIZIONARIO.has(r)) DIZIONARIO.set(r, voce); });
  const sedi = SEDI.map((sede) => ({ genere: "sede", sede }));
  const problemi = Object.entries(PROBLEMI).map(([chiave, problema]) => ({ genere: "problema", chiave, problema }));
  const altri = CONCETTI.map((concetto) => ({ genere: "concetto", concetto }));
  sedi.forEach((v) => aggiungi(v.sede.parole, v));             // prima l'italiano...
  problemi.forEach((v) => aggiungi(v.problema.parole, v));
  altri.forEach((v) => aggiungi(v.concetto.parole, v));
  problemi.forEach((v) => aggiungi(v.problema.testo, v));      // ...poi l'inglese
  sedi.forEach((v) => aggiungi([...v.sede.sede.testo, ...v.sede.frattura.testo.map((t) => t.replace(/ fracture\*?$/, ""))], v));
  altri.forEach((v) => aggiungi(v.concetto.testo, v));
}

// Crea un gruppo: "ricerca" è scritta nel linguaggio di PubMed, ("Hip Fractures"[mh] OR "hip fracture*"[tiab]);
// "prova" riconosce gli stessi termini in un titolo, e serve a mettere in ordine i risultati.
function creaConcetto(nome, tipo, mesh, testo) {
  const termini = [...new Set([...mesh.map((m) => '"' + m + '"[mh]'), ...testo.map((t) => (/^[a-z]+\*?$/i.test(t) ? t : '"' + t + '"') + "[tiab]")])];
  const forme = testo.map((t) => t.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/[ -]/g, "[ -]").replaceAll("*", "\\w*")); // l'asterisco diventa "ogni finale"
  return { nome, tipo, ricerca: "(" + termini.join(" OR ") + ")", prova: new RegExp("\\b(?:" + forme.join("|") + ")(?!\\w)", "i") };
}

// Legge la domanda. Restituisce i gruppi da cercare, oppure "libera" se va mandata a PubMed così com'è.
function interpreta(domanda) {
  if (/\[|\]|\b(AND|OR|NOT)\b/.test(domanda)) return { gruppi: [], libera: domanda }; // è già scritta nel linguaggio di PubMed
  preparaGlossario();
  const esatte = [...domanda.matchAll(/"([^"]+)"/g)].map((m) => m[1]); // le espressioni tra virgolette
  const testo = domanda.replace(/"[^"]*"/g, " ")
    .replace(/\b(accesso|via)\s+(\p{L}+)\s+(o|e|contro|vs|versus)\s+(anteriore|posteriore|laterale)\b/giu, "$1 $2 $1 $4"); // "accesso anteriore o posteriore" sono due accessi
  const tutte = testo.split(/[^\p{L}\p{N}-]+/u).flatMap((p) => (/\d/.test(p) ? [p] : p.split("-"))).filter(Boolean);

  // Trova le espressioni conosciute, partendo dalle più lunghe.
  const trovate = [];
  const ignote = [];
  const sciolte = [];                                          // le parole fuori dalle espressioni conosciute
  const nonVuote = (p) => !["di", "del", "dello", "della", "dei", "degli", "delle", "dell", "da", "dal", "dalla", "d", "l", "il", "lo", "la", "i", "gli", "le", "al", "alla", "all", "of", "the", "in", "a"].includes(semplifica(p)); // le sole paroline che possono stare dentro un'espressione
  const parole = tutte.filter(nonVuote);
  for (let i = 0; i < parole.length;) {
    let n = Math.min(5, parole.length - i);
    const chiave = () => parole.slice(i, i + n).map(radice).join(" ");
    while (n > 0 && !(DIZIONARIO.has(chiave()) && !(n === 1 && DA_SALTARE.has(semplifica(parole[i]))))) n -= 1;
    if (n > 0) { trovate.push(DIZIONARIO.get(chiave())); i += n; continue; }
    const p = semplifica(parole[i]);
    sciolte.push(p);
    if (!DA_SALTARE.has(p) && !/^\d+$/.test(p) && p.length > 1) ignote.push(parole[i]); // nome proprio o parola che non conosco
    i += 1;
  }

  const sedi = [...new Set(trovate.filter((v) => v.genere === "sede").map((v) => v.sede))];
  const problemi = [...new Map(trovate.filter((v) => v.genere === "problema").map((v) => [v.chiave, v])).values()];
  let concetti = [...new Set(trovate.filter((v) => v.genere === "concetto").map((v) => v.concetto))];

  // "Riduzione della mortalità" non è la riduzione di una frattura.
  const dove = trovate.findIndex((v) => v.genere === "concetto" && v.concetto.nome === "riduzione chiusa");
  if (dove >= 0 && trovate[dove + 1] && trovate[dove + 1].genere === "concetto" && trovate[dove + 1].concetto.tipo === "O") concetti = concetti.filter((c) => c.nome !== "riduzione chiusa");

  // "Operare entro 48 ore", "operare presto", "aspettare a operare": la domanda è sul tempo.
  const chirurgia = concetti.find((c) => c.nome === "intervento chirurgico");
  const parlaDiTempo = /\b\d+\s*(ore|ora|h|giorni|giorno|hours?|days?)\b|\b(entro|presto|subito|precoce|precocemente|tardi|tardivo|ritard\w*|aspett\w*|attesa|temp[oi]|tempistica|early|delay\w*|timing)\b/i.test(sciolte.join(" "));
  if (chirurgia && parlaDiTempo) concetti = [...concetti.filter((c) => c !== chirurgia && c.nome !== "tempo all'intervento"), CONCETTI.find((c) => c.nome === "tempo all'intervento")];

  // Combina ogni problema con la sua sede: "frattura" e "polso" diventano "frattura del polso".
  const gruppi = [];
  const usate = new Set();                                     // le sedi già combinate
  problemi.forEach(({ chiave, problema }) => {
    const adatte = sedi.filter((s) => s[chiave]);              // le sedi con i termini per quel problema
    adatte.forEach((s) => usate.add(s));
    const termini = adatte.length > 0 ? adatte.map((s) => s[chiave]) : [problema];
    gruppi.push(creaConcetto(adatte.length > 0 ? chiave + " (" + adatte.map((s) => s.nome).join(" o ") + ")" : problema.nome, "P", termini.flatMap((t) => t.mesh), termini.flatMap((t) => t.testo)));
  });
  const libere = sedi.filter((s) => !usate.has(s));            // le sedi rimaste sole
  if (libere.length > 0 && usate.size === 0) gruppi.push(creaConcetto(libere.map((s) => s.nome).join(" o "), "S", libere.flatMap((s) => s.sede.mesh), libere.flatMap((s) => s.sede.testo)));
  concetti.forEach((c) => gruppi.push(creaConcetto(c.nome, c.tipo, c.mesh, c.testo)));
  if (gruppi.length === 0 && esatte.length === 0) return { gruppi: [], libera: domanda.replace(/[?!]/g, " ").trim() }; // niente di conosciuto
  esatte.forEach((e) => gruppi.push(creaConcetto("«" + e + "»", "N", [], [e])));
  ignote.forEach((p) => {                                      // si cercano così come sono
    const pulita = p.replace(/[^\p{L}\p{N}-]/gu, "");
    gruppi.push(creaConcetto(p, /\d|^\p{Lu}/u.test(p) && p !== parole[0] || /^[A-Z\d]+$/.test(p) ? "N" : "X", [], [pulita])); // con maiuscole o numeri è probabilmente un nome proprio
  });
  return { gruppi, libera: "" };
}

const DA_ORDINARE = 100;                                       // quanti articoli chiedere a PubMed, prima di metterli in ordine
// Se si trova troppo poco, si rinuncia a qualcosa in quest'ordine: X parole sconosciute, M dettagli,
// "studi" il filtro sul tipo di studio, N nomi propri, O risultato, I intervento, S sede. Il problema (P) resta sempre.
const ORDINE_RINUNCE = ["X", "M", "studi", "N", "O", "I", "S"];
const POCHI = 5;                                               // sotto questo numero si allarga la ricerca


// ===== 2. PARLARE CON PUBMED =====

let ultimaRichiesta = 0;                                       // quando è partita l'ultima richiesta

// Manda una richiesta, lasciando passare almeno 4 decimi di secondo dalla precedente.
async function chiediPubmed(programma, parametri) {
  const attesa = Math.max(0, ultimaRichiesta + 400 - Date.now()); // quanto aspettare
  ultimaRichiesta = Date.now() + attesa;                       // prenota il proprio turno
  await new Promise((fatto) => setTimeout(fatto, attesa));
  let risposta;
  try {
    risposta = await fetch(SERVIZIO_PUBMED + programma + "?" + new URLSearchParams({ db: "pubmed", tool: "ortopedia-studio", ...parametri }));
  } catch (errore) {
    throw new Error("Non riesco a collegarmi a PubMed. Controlla internet e riprova.");
  }
  if (risposta.status === 429) throw new Error("Troppe ricerche in poco tempo. Aspetta qualche secondo e riprova.");
  if (!risposta.ok) throw new Error("PubMed non risponde (codice " + risposta.status + "). Riprova tra poco.");
  return risposta.text();
}

// Unisce i gruppi e aggiunge i filtri scelti.
function componiRicerca(base, tipo, anni) {
  return [base, TIPI_STUDIO[tipo].filtro, anni === "0" ? "" : '"last ' + anni + ' years"[dp]'].filter(Boolean).join(" AND ")
    + ' NOT "retracted publication"[pt]';                      // lascia fuori gli articoli ritirati
}

// Cerca con tutti i gruppi e, se trova troppo poco, rinuncia a una cosa per volta.
// Restituisce la ricerca usata, i gruppi rimasti, quelli tolti, il tipo di studio e il primo risultato.
async function cercaAllargando({ gruppi, libera }, tipoScelto, anni) {
  let rimasti = gruppi;
  let tipo = tipoScelto;
  const tolti = [];
  for (;;) {
    const ricerca = componiRicerca(libera ? "(" + libera + ")" : rimasti.map((g) => g.ricerca).join(" AND "), tipo, anni);
    const esito = await cercaPmid(ricerca);
    const rinuncia = ORDINE_RINUNCE.find((r) => (r === "studi" ? tipo === "solidi" : rimasti.length > 1 && rimasti.some((g) => g.tipo === r)));
    if (esito.totale >= POCHI || !rinuncia) return { ricerca, rimasti, tolti, tipo, esito };
    if (rinuncia === "studi") { tipo = "tutti"; continue; }    // cerca tra tutti gli studi
    const via = rimasti.findLast((g) => g.tipo === rinuncia);  // l'ultimo di quel tipo
    tolti.push(via);
    rimasti = rimasti.filter((g) => g !== via);
  }
}

// Cerca e restituisce quanti articoli ci sono e i codici (PMID) di quelli da mostrare.
async function cercaPmid(ricerca) {
  const testo = await chiediPubmed("esearch.fcgi", { term: ricerca, retmode: "json", retmax: DA_ORDINARE, sort: "relevance" });
  let esito;
  try { esito = JSON.parse(testo).esearchresult; } catch (errore) { esito = null; } // la risposta di PubMed
  if (!esito || esito.ERROR || !Array.isArray(esito.idlist)) throw new Error("PubMed non ha capito la ricerca. Prova con parole più semplici.");
  return { totale: Number(esito.count), codici: esito.idlist };
}

// Mette in ordine gli articoli trovati: prima quelli che hanno nel titolo più concetti della domanda.
// Perde qualche posto chi nel titolo ha un altro problema o un'altra cura che non hai chiesto (per esempio gli anticoagulanti).
// A parità vale l'ordine di PubMed, e una linea guida guadagna qualche posto.
async function ordinaPerTitolo(codici, gruppi) {
  if (codici.length < 2 || gruppi.length < 2) return codici;   // non c'è niente da ordinare
  let schede;
  try {
    schede = JSON.parse(await chiediPubmed("esummary.fcgi", { id: codici.join(","), retmode: "json", version: "2.0" })).result;
  } catch (errore) { return codici; }                          // senza titoli resta l'ordine di PubMed
  const altri = CONCETTI.filter((c) => c.tipo === "P" || c.tipo === "I").map((c) => creaConcetto(c.nome, c.tipo, c.mesh, c.testo)); // problemi e cure del glossario
  const fuoriTema = (titolo) => altri.some((c) => {
    const trovato = c.prova.exec(titolo);                      // le parole di quel concetto nel titolo
    return trovato && !gruppi.some((g) => g.prova.test(trovato[0]) || g.nome === c.nome); // non è tra quelli chiesti
  });
  const punti = new Map(codici.map((codice, posto) => {
    const { title = "", pubtype = [] } = (schede && schede[codice]) || {};
    const concetti = gruppi.filter((g) => g.prova.test(title)).length; // quanti concetti ci sono nel titolo
    return [codice, concetti + (pubtype.some((t) => /guideline/i.test(t)) ? 0.5 : 0) - (fuoriTema(title) ? 1 : 0) - posto / 40]; // 40 posti più giù valgono un concetto
  }));
  return [...codici].sort((a, b) => punti.get(b) - punti.get(a));
}

// Legge gli articoli a partire dai codici.
async function leggiArticoli(codici) {
  const testo = await chiediPubmed("efetch.fcgi", { id: codici.join(","), retmode: "xml" });
  const documento = new DOMParser().parseFromString(testo, "text/xml"); // la risposta è in formato XML
  if (documento.querySelector("parsererror")) throw new Error("La risposta di PubMed è incompleta. Riprova.");
  const articoli = [...documento.querySelectorAll("PubmedArticle")].map(leggiArticolo);
  return codici.map((c) => articoli.find((a) => a.pmid === c)).filter(Boolean); // nell'ordine della ricerca
}

// Estrae da un articolo le informazioni che servono.
function leggiArticolo(nodo) {
  const testo = (selettore) => { const n = nodo.querySelector(selettore); return n ? n.textContent.trim() : ""; }; // il testo di un campo
  const codice = (tipo) => { const n = nodo.querySelector('PubmedData > ArticleIdList > ArticleId[IdType="' + tipo + '"]'); return n ? n.textContent.trim() : ""; }; // DOI o PMC
  const autori = [...nodo.querySelectorAll("Article > AuthorList > Author")].map((a) => {
    const parte = (nome) => { const n = a.querySelector(nome); return n ? n.textContent.trim() : ""; };
    return parte("CollectiveName") || (parte("LastName") + " " + parte("Initials")).trim(); // "Rossi M", oppure il nome del gruppo
  }).filter(Boolean);
  const tipi = [...nodo.querySelectorAll("PublicationTypeList > PublicationType")].map((t) => t.textContent.trim());
  return {
    pmid: testo("MedlineCitation > PMID"),
    titolo: testo("Article > ArticleTitle") || testo("Article > VernacularTitle") || "Titolo non disponibile",
    autori,
    rivista: testo("MedlineJournalInfo > MedlineTA") || testo("Journal > Title"),
    anno: testo("JournalIssue > PubDate > Year") || testo("JournalIssue > PubDate > MedlineDate").slice(0, 4) || testo("ArticleDate > Year"),
    volume: testo("JournalIssue > Volume"), numero: testo("JournalIssue > Issue"), pagine: testo("Pagination > MedlinePgn"),
    doi: codice("doi"), pmc: codice("pmc"),
    tipo: (NOMI_TIPI.find(([inglese]) => tipi.includes(inglese)) || ["", ""])[1], // il più importante
    ritirato: tipi.includes("Retracted Publication") || nodo.querySelector('CommentsCorrections[RefType="RetractionIn"]') !== null,
    dubbio: nodo.querySelector('CommentsCorrections[RefType="ExpressionOfConcernIn"]') !== null,
    riassunto: [...nodo.querySelectorAll("Article > Abstract > AbstractText")].map((p) => ({ titolo: p.getAttribute("Label") || "", testo: p.textContent.trim() })),
  };
}

// Scrive la citazione completa, da copiare.
function componiCitazione(a) {
  const autori = a.autori.length > 6 ? a.autori.slice(0, 6).join(", ") + ", et al" : a.autori.join(", "); // al massimo sei
  const posto = [a.anno, a.volume && ";" + a.volume, a.numero && "(" + a.numero + ")", a.pagine && ":" + a.pagine].filter(Boolean).join("");
  return [autori && autori + ".", /[.?!]$/.test(a.titolo) ? a.titolo : a.titolo + ".", a.rivista + ".", posto + ".", a.doi && "doi:" + a.doi + ".", "PMID: " + a.pmid + "."].filter(Boolean).join(" ");
}


// ===== 3. LA PAGINA =====

// Compone l'indirizzo di una ricerca, per esempio "pubmed/revisioni/5/frattura polso".
const indirizzoPubmed = (testo, tipo = "solidi", anni = "0") => ["pubmed", tipo, anni, encodeURIComponent(testo)].join("/");

// Crea un collegamento a un altro sito, che si apre in una nuova scheda.
function creaLinkEsterno(testo, indirizzo, classe) {
  const link = crea("a", testo, classe);
  link.href = indirizzo;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

// Crea un menu a partire da un elenco di valori e nomi.
function creaMenu(scelte, attuale) {
  const menu = crea("select");
  scelte.forEach(([valore, nome]) => {
    const voce = crea("option", nome);
    voce.value = valore;
    menu.append(voce);
  });
  menu.value = attuale;                                        // quella scelta
  return menu;
}

// La pagina di ricerca. "indirizzo" contiene tipo di studio, periodo e parole.
function paginaPubmed(indirizzo) {
  const parti = indirizzo.split("/");                          // "pubmed", tipo, anni, parole
  const tipo = Object.hasOwn(TIPI_STUDIO, parti[1]) ? parti[1] : "solidi"; // all'inizio, le prove più solide
  const anni = Object.hasOwn(PERIODI, parti[2]) ? parti[2] : "0";
  const cercato = parti.slice(3).join("/").trim();             // le parole cercate

  const campo = crea("input");                                 // il campo di testo
  campo.type = "search";
  campo.value = cercato;
  campo.required = true;
  campo.maxLength = 300;
  campo.placeholder = "Per esempio: operare entro 48 ore riduce la mortalità nella frattura di femore?";
  campo.autocomplete = "off";
  const menuTipo = creaMenu(Object.entries(TIPI_STUDIO).map(([v, t]) => [v, t.nome]), tipo);
  const menuAnni = creaMenu(Object.entries(PERIODI), anni);
  const campi = crea("div", "", "campi");
  campi.append(creaEtichetta("Tipo di studio", menuTipo), creaEtichetta("Periodo", menuAnni));
  const pulsante = crea("button", "Cerca", "pulsante");

  const modulo = crea("form", "", "modulo-pubmed");
  modulo.append(creaEtichetta("Che cosa vuoi sapere? Scrivi una domanda o un argomento", campo), campi, pulsante);
  modulo.addEventListener("submit", (evento) => {              // quando premi Cerca
    evento.preventDefault();
    const nuovo = "#" + indirizzoPubmed(campo.value.trim(), menuTipo.value, menuAnni.value);
    if (campo.value.trim() === "") return;                     // niente da cercare
    if (nuovo === location.hash) mostraPagina();               // stessa ricerca: la ripete
    else location.hash = nuovo;                                // ricerca nuova: cambia pagina, così funziona "Indietro"
  });
  const blocco = crea("section", "", "blocco");
  blocco.append(modulo, crea("p", "Non scrivere dati di pazienti: le parole che cerchi vengono mandate a PubMed.", "introduzione"));

  const risultati = crea("div", "", "risultati");              // qui compaiono gli articoli
  if (cercato) mostraRisultati(risultati, cercato, tipo, anni); // c'è già una ricerca: la esegue

  const nota = crea("footer", "", "nota-scheda");              // la fonte, come chiede la National Library of Medicine
  const fonte = crea("p", "Fonte: PubMed, National Library of Medicine (Stati Uniti), che non è responsabile di questo sito e non lo approva. I riassunti possono essere protetti dal diritto d'autore. ");
  fonte.append(creaLinkEsterno("Avvertenze e copyright", "https://www.ncbi.nlm.nih.gov/home/about/policies/"));
  nota.append(fonte);
  return [creaPercorso([]), creaTestata("Cerca su PubMed", "Articoli scientifici, con riassunto e PMID.", "pubmed"), blocco, risultati, nota];
}

// Dice che cosa ha cercato, che cosa ha dovuto togliere e come vedere la ricerca su PubMed.
function spiegaRicerca(spazio, { ricerca, rimasti, tolti, tipo }, tipoScelto) {
  const frase = crea("p", rimasti.length > 0 ? "Ho cercato: " + rimasti.map((g) => g.nome).join(" + ") + ". " : "Ho mandato a PubMed le tue parole così come sono. ");
  frase.append(creaLinkEsterno("Apri la ricerca su PubMed", "https://pubmed.ncbi.nlm.nih.gov/?term=" + encodeURIComponent(ricerca)));
  spazio.append(frase);
  if (tipo !== tipoScelto) spazio.append(crea("p", "Di linee guida, revisioni e studi randomizzati ce n'erano troppo pochi, quindi ho cercato tra tutti gli studi."));
  if (tolti.length > 0) spazio.append(crea("p", "Con tutte le parole trovavo troppo poco, quindi ho tolto: " + tolti.map((g) => g.nome).join(", ") + "."));
}

// Esegue la ricerca e mostra gli articoli.
async function mostraRisultati(spazio, cercato, tipo, anni) {
  const soloPmid = /^(pmid:?\s*)?(\d{1,8})$/i.exec(cercato);   // hai scritto un PMID?
  const stato = crea("p", "Cerco su PubMed…", "messaggio");    // a che punto siamo
  stato.setAttribute("role", "status");
  const elenco = crea("div", "", "articoli");
  const altri = crea("button", "Mostra altri", "pulsante");
  altri.type = "button";
  altri.hidden = true;
  const spiegazione = crea("div", "", "traduzione");
  const visti = [];                                            // gli articoli mostrati
  const scelti = new Set();                                    // i PMID da mandare all'IA
  const assistente = creaAssistente(visti, scelti, soloPmid ? "" : cercato); // il riquadro per la domanda (assistente.js)
  assistente.hidden = true;                                    // compare quando ci sono articoli
  spazio.replaceChildren(stato, spiegazione, assistente, elenco, altri);

  let codici = null;                                           // i PMID trovati, in ordine
  let totale = 0;                                              // quanti ne ha trovati PubMed
  let mostrati = 0;                                            // quanti articoli ci sono già
  const carica = async () => {                                 // ne carica altri dieci
    altri.disabled = true;
    stato.classList.remove("sbagliato");
    stato.textContent = "Cerco su PubMed…";
    try {
      if (soloPmid) codici = [soloPmid[2]];
      if (!codici) {                                           // la prima volta: cerca e mette in ordine
        const domanda = interpreta(cercato);
        const trovata = await cercaAllargando(domanda, tipo, anni);
        totale = trovata.esito.totale;
        const ordinati = await ordinaPerTitolo(trovata.esito.codici, domanda.gruppi);
        spiegaRicerca(spiegazione, trovata, tipo);             // dice che cosa ha cercato
        codici = ordinati;
      }
      const nuovi = codici.slice(mostrati, mostrati + PER_PAGINA); // i prossimi dieci
      const articoli = nuovi.length > 0 ? await leggiArticoli(nuovi) : [];
      articoli.forEach((a) => {                                // li aggiunge
        visti.push(a);
        if (utilizzabile(a) && visti.length <= PER_PAGINA) scelti.add(a.pmid); // all'inizio sono scelti i primi dieci
        elenco.append(creaArticolo(a, scelti));
      });
      assistente.hidden = !visti.some(utilizzabile);
      mostrati += nuovi.length;
      const quanti = soloPmid ? articoli.length : totale;
      stato.textContent = quanti === 0 ? "Nessun articolo trovato. Prova con meno parole."
        : quanti === 1 ? "1 articolo" : quanti.toLocaleString("it-IT") + " articoli, dal più pertinente. Ne vedi " + mostrati + ".";
      if (quanti === 0 && !soloPmid && tipo !== "tutti") spiegazione.append(creaLink("Cerca tra tutti gli articoli", indirizzoPubmed(cercato, "tutti", "0"), "pulsante")); // via i filtri
      altri.hidden = mostrati >= codici.length;                // oltre i primi cento conviene cambiare domanda
    } catch (errore) {
      stato.classList.add("sbagliato");
      stato.textContent = errore.message;
      altri.textContent = "Riprova";
      altri.hidden = false;
      altri.disabled = false;
      return;
    }
    altri.textContent = "Mostra altri";
    altri.disabled = false;
  };
  altri.addEventListener("click", carica);
  await carica();
}

// Crea il riquadro di un articolo.
function creaArticolo(a, scelti) {
  const riquadro = crea("article", "", "articolo");
  const titolo = crea("h2");
  titolo.append(creaLinkEsterno(a.titolo, "https://pubmed.ncbi.nlm.nih.gov/" + a.pmid + "/")); // porta alla pagina di PubMed
  const autori = a.autori.length > 3 ? a.autori.slice(0, 3).join(", ") + " e altri" : a.autori.join(", ");

  if (a.ritirato) riquadro.append(crea("p", "ARTICOLO RITIRATO: non usarlo.", "avviso-articolo")); // il controllo più importante
  else if (a.dubbio) riquadro.append(crea("p", "Attenzione: la rivista ha espresso dubbi su questo articolo.", "avviso-articolo"));
  if (a.tipo) riquadro.append(crea("span", a.tipo, "etichetta"));
  riquadro.append(titolo, crea("p", [autori, a.rivista, a.anno].filter(Boolean).join(". ") + ". PMID " + a.pmid, "dati-articolo"));

  if (a.riassunto.length > 0) {                                // il riassunto, chiuso finché non lo apri
    const dettagli = crea("details");
    dettagli.append(crea("summary", "Leggi il riassunto"));
    a.riassunto.forEach((p) => {
      const paragrafo = crea("p");
      if (p.titolo) paragrafo.append(crea("strong", p.titolo + ". ")); // "METHODS", "RESULTS"...
      paragrafo.append(p.testo);
      dettagli.append(paragrafo);
    });
    dettagli.lang = "en";                                      // i lettori di schermo lo leggono in inglese
    dettagli.firstChild.lang = "it";
    riquadro.append(dettagli);
  } else riquadro.append(crea("p", "PubMed non ha il riassunto di questo articolo.", "dati-articolo"));

  const avviso = creaMessaggio();
  const comandi = crea("div", "", "comandi");
  if (/^PMC\d+$/.test(a.pmc)) comandi.append(creaLinkEsterno("Testo completo gratuito", "https://pmc.ncbi.nlm.nih.gov/articles/" + a.pmc + "/", "pulsante"));
  else if (/^10\.\S+$/.test(a.doi)) comandi.append(creaLinkEsterno("Vai alla rivista", "https://doi.org/" + encodeURI(a.doi).replace(/[?#]/g, encodeURIComponent), "pulsante chiaro"));
  comandi.append(creaAzione("Copia la citazione", "chiaro", avviso, (p) => copia(componiCitazione(a), p)));
  if (utilizzabile(a)) {                                       // la casella per mandarlo all'IA
    const casella = crea("input");
    casella.type = "checkbox";
    casella.checked = scelti.has(a.pmid);
    casella.addEventListener("change", () => { if (casella.checked) scelti.add(a.pmid); else scelti.delete(a.pmid); });
    const etichetta = crea("label", "", "ricorda");
    etichetta.append(casella, crea("span", "Usa per la domanda all'IA"));
    comandi.append(etichetta);
  }
  riquadro.append(comandi, avviso);
  return riquadro;
}

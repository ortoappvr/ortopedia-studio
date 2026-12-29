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


// ===== 1. DALL'ITALIANO ALL'INGLESE =====

// Le paroline da saltare.
const DA_SALTARE = new Set("il lo la i gli le l un uno una di del dello della dei degli delle dell d a al allo alla ai agli alle all da dal dallo dalla dai dalle dall in nel nello nella nei negli nelle nell con col su sul sullo sulla sui sulle sull per tra fra e ed o che come dopo prima".split(" "));

// Riduce una parola alla radice: "fratture" e "frattura" diventano uguali.
function radice(parola) {
  const p = semplifica(parola);                                // minuscolo e senza accenti (vedi app.js)
  return p.length > 3 ? p.replace(/(che|chi|ghe|ghi)$/, (f) => f[0]).replace(/[aeio]+$/, "") : p; // toglie le vocali finali
}

// Il glossario con le radici al posto delle parole: si prepara una volta sola, alla prima ricerca.
let RADICI = null;
function preparaGlossario() {
  if (!RADICI) RADICI = new Map(Object.entries(GLOSSARIO).map(([italiano, inglese]) => [italiano.split(" ").map(radice).join(" "), inglese]));
}

// Traduce una ricerca. Restituisce il testo inglese e le parole che non conosce.
function traduciRicerca(testo) {
  if (/["[\]()]|\b(AND|OR|NOT)\b/.test(testo)) return { inglese: testo, ignote: [] }; // è già scritta nel linguaggio di PubMed
  preparaGlossario();                                          // la prima volta
  const parole = testo.replace(/['’]/g, " ").split(/[^\p{L}\p{N}-]+/u).filter(Boolean); // divide in parole
  const italiane = parole.filter((p) => !DA_SALTARE.has(semplifica(p))); // toglie le paroline
  const radici = italiane.map(radice);
  const pezzi = [];                                            // le parti tradotte
  const ignote = [];                                           // le parole sconosciute
  let trovate = 0;                                             // quante parti ha tradotto
  for (let i = 0; i < radici.length;) {
    let lunghezza = Math.min(5, radici.length - i);            // prova prima le espressioni più lunghe
    while (lunghezza > 0 && !RADICI.has(radici.slice(i, i + lunghezza).join(" "))) lunghezza -= 1;
    if (lunghezza > 0) {                                       // espressione conosciuta
      const inglese = RADICI.get(radici.slice(i, i + lunghezza).join(" "));
      pezzi.push(inglese);
      if (inglese !== italiane.slice(i, i + lunghezza).join(" ").toLowerCase()) trovate += 1; // "trauma" è uguale nelle due lingue: non conta
      i += lunghezza;
    } else {                                                   // sconosciuta: la lascia com'è
      pezzi.push(italiane[i]);
      ignote.push(italiane[i]);
      i += 1;
    }
  }
  if (trovate === 0) return { inglese: testo.trim(), ignote: [] }; // nessuna parola italiana: era già in inglese
  return { inglese: pezzi.filter(Boolean).join(" "), ignote };
}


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

// Aggiunge i filtri scelti alle parole cercate.
function componiRicerca(inglese, tipo, anni) {
  return ["(" + inglese + ")", TIPI_STUDIO[tipo].filtro, anni === "0" ? "" : '"last ' + anni + ' years"[dp]'].filter(Boolean).join(" AND ")
    + ' NOT "retracted publication"[pt]';                      // lascia fuori gli articoli ritirati
}

// Cerca e restituisce quanti articoli ci sono e i codici (PMID) di quelli da mostrare.
async function cercaPmid(ricerca, partenza) {
  const testo = await chiediPubmed("esearch.fcgi", { term: ricerca, retmode: "json", retmax: PER_PAGINA, retstart: partenza, sort: "relevance" });
  let esito;
  try { esito = JSON.parse(testo).esearchresult; } catch (errore) { esito = null; } // la risposta di PubMed
  if (!esito || esito.ERROR || !Array.isArray(esito.idlist)) throw new Error("PubMed non ha capito la ricerca. Prova con parole più semplici.");
  return { totale: Number(esito.count), codici: esito.idlist, sconosciute: (esito.errorlist && esito.errorlist.phrasesnotfound) || [] };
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
  campo.autocomplete = "off";
  const menuTipo = creaMenu(Object.entries(TIPI_STUDIO).map(([v, t]) => [v, t.nome]), tipo);
  const menuAnni = creaMenu(Object.entries(PERIODI), anni);
  const campi = crea("div", "", "campi");
  campi.append(creaEtichetta("Tipo di studio", menuTipo), creaEtichetta("Periodo", menuAnni));
  const pulsante = crea("button", "Cerca", "pulsante");

  const modulo = crea("form", "", "modulo-pubmed");
  modulo.append(creaEtichetta("Che cosa cerchi? In italiano o in inglese", campo), campi, pulsante);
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

// Esegue la ricerca e mostra gli articoli.
async function mostraRisultati(spazio, cercato, tipo, anni) {
  const stato = crea("p", "Cerco su PubMed…", "messaggio");    // a che punto siamo
  stato.setAttribute("role", "status");
  const elenco = crea("div", "", "articoli");
  const altri = crea("button", "Mostra altri", "pulsante");
  altri.type = "button";
  altri.hidden = true;
  const spiegazione = crea("div", "", "traduzione");
  const visti = [];                                            // gli articoli mostrati
  const scelti = new Set();                                    // i PMID da mandare all'IA
  const assistente = creaAssistente(visti, scelti);            // il riquadro per la domanda (assistente.js)
  assistente.hidden = true;                                    // compare quando ci sono articoli
  spazio.replaceChildren(stato, spiegazione, assistente, elenco, altri);

  const soloPmid = /^(pmid:?\s*)?(\d{1,8})$/i.exec(cercato);   // hai scritto un PMID?
  const { inglese, ignote } = soloPmid ? { inglese: soloPmid[2], ignote: [] } : traduciRicerca(cercato);
  if (inglese !== cercato && !soloPmid) {                      // è stata tradotta: lo dice, e si può correggere
    const frase = crea("p", "In inglese ho cercato: «" + inglese + "». ");
    frase.append(creaLink("Correggi la ricerca", indirizzoPubmed(inglese, tipo, anni)));
    spiegazione.append(frase);
    if (ignote.length > 0) spiegazione.append(crea("p", "Non so tradurre: " + ignote.join(", ") + ". Se puoi, scrivilo in inglese."));
  }

  let mostrati = 0;                                            // quanti articoli ci sono già
  const carica = async () => {                                 // ne carica altri dieci
    altri.disabled = true;
    stato.classList.remove("sbagliato");
    stato.textContent = "Cerco su PubMed…";
    try {
      const esito = soloPmid ? { totale: 1, codici: [soloPmid[2]], sconosciute: [] } : await cercaPmid(componiRicerca(inglese, tipo, anni), mostrati);
      const articoli = esito.codici.length > 0 ? await leggiArticoli(esito.codici) : [];
      articoli.forEach((a) => {                                // li aggiunge
        visti.push(a);
        if (utilizzabile(a) && visti.length <= PER_PAGINA) scelti.add(a.pmid); // all'inizio sono scelti i primi dieci
        elenco.append(creaArticolo(a, scelti));
      });
      assistente.hidden = !visti.some(utilizzabile);
      mostrati += esito.codici.length;
      const quanti = soloPmid ? articoli.length : esito.totale;
      stato.textContent = quanti === 0 ? "Nessun articolo trovato. Prova con meno parole."
        : quanti === 1 ? "1 articolo" : quanti.toLocaleString("it-IT") + " articoli, dal più pertinente. Ne vedi " + mostrati + ".";
      if (quanti === 0 && !soloPmid && tipo !== "tutti") spiegazione.append(creaLink("Cerca tra tutti gli articoli", indirizzoPubmed(cercato, "tutti", "0"), "pulsante")); // via i filtri
      if (esito.sconosciute.length > 0 && mostrati <= PER_PAGINA) spiegazione.append(crea("p", "PubMed non conosce: " + esito.sconosciute.join(", ") + "."));
      altri.hidden = esito.codici.length === 0 || mostrati >= quanti || mostrati >= 100; // al massimo cento: poi conviene restringere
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

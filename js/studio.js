// STUDIO.JS: tutto ciò che serve per studiare: capitoli delle malattie, quiz e programma.
// Le domande scritte stanno dentro le schede, nel campo "domande"; "figura" è il disegno da mostrare.
// Le domande sulle tavole anatomiche e sulle radiografie nascono dai numeri delle figure.

// ===== 1. MEMORIA DEL BROWSER =====
// Schede studiate e domande sbagliate restano solo in questo browser, come i preferiti.

function leggiElenco(nome) {
  try {
    const letti = JSON.parse(localStorage.getItem(nome));      // legge e trasforma in elenco
    return Array.isArray(letti) ? letti : [];                  // se non è un elenco, parte da vuoto
  } catch (errore) { return []; }                              // memoria non disponibile
}
function salvaElenco(nome, elenco) {
  try { localStorage.setItem(nome, JSON.stringify(elenco)); } catch (errore) { console.error(errore); } // se non è possibile, lo scrive nella console
}

// Aggiunge ("dentro" vero) o toglie una voce da un elenco salvato.
function segnaInElenco(nome, voce, dentro) {
  const senza = leggiElenco(nome).filter((v) => v !== voce);   // la toglie comunque...
  salvaElenco(nome, dentro ? [...senza, voce] : senza);        // ...e la rimette, se serve
}

const STUDIATE = "studiate";                                   // i codici delle schede studiate
const SBAGLIATE = "domande-sbagliate";                         // le domande da ripassare
const eStudiata = (s) => leggiElenco(STUDIATE).includes(s.id);


// ===== 2. NELLA SCHEDA =====

// "Da ricordare": le tre cose più importanti, subito sotto il titolo.
function creaRicorda(frasi) {
  const blocco = crea("section", "", "blocco ricorda-bene");
  blocco.append(crea("h2", "Da ricordare"), creaElenco(frasi));
  return blocco;
}

// I capitoli di una malattia: su uno schermo largo stanno su due colonne.
function creaCapitoli(capitoli) {
  const blocco = crea("section", "", "blocco capitoli");
  capitoli.forEach((c) => {
    const capitolo = crea("div", "", "capitolo");              // titolo e punti, che restano insieme
    capitolo.append(crea("h2", c.titolo), creaElenco(c.punti));
    blocco.append(capitolo);
  });
  return blocco;
}

// Il pulsante che porta al quiz di una scheda di fratture o di anatomia.
function creaInvitoQuiz(scheda) {
  const n = (scheda.domande || []).length + (scheda.immagini || []).flatMap((f) => creaDomandeFigura(f, scheda)).length;
  const codici = creaDomandeAo(scheda).length;                 // e quelle sui codici AO/OTA
  if (n + codici === 0) return null;                           // niente domande, niente pulsante
  const blocco = crea("p", "", "comandi");
  if (n > 0) blocco.append(creaLink("Mettiti alla prova: " + quanteDomande(n, tipoDi(scheda).unita), "quiz/scheda/" + scheda.id, "pulsante"));
  if (codici > 0) blocco.append(creaLink("Quiz sui codici AO: " + quanteDomande(codici, ["disegno", "disegni"]), "quiz/scheda/" + scheda.id + "/ao", "pulsante" + (n > 0 ? " chiaro sul-fondo" : "")));
  return blocco;
}

// La fine della scheda: quiz, "studiata" e schede collegate.
function creaFineStudio(scheda) {
  const blocco = crea("section", "", "blocco");
  const quiz = creaLink("Mettiti alla prova: " + scheda.domande.length + " domande", "quiz/scheda/" + scheda.id, "pulsante");
  const fatta = crea("button", "", "pulsante chiaro");
  fatta.type = "button";
  const aggiorna = () => {                                     // scrive lo stato sul pulsante
    fatta.textContent = eStudiata(scheda) ? "✓ Studiata" : "Segna come studiata";
    fatta.setAttribute("aria-pressed", String(eStudiata(scheda)));
  };
  fatta.addEventListener("click", () => { segnaInElenco(STUDIATE, scheda.id, !eStudiata(scheda)); aggiorna(); });
  aggiorna();
  const comandi = crea("div", "", "comandi");
  comandi.append(quiz, fatta);
  blocco.append(crea("h2", "Hai finito?"), comandi);

  const collegate = [...new Set([...trovaSchede(scheda.collegate || []), ...testPer(scheda.id)])]; // le altre schede utili, con i test clinici che servono
  if (collegate.length > 0) blocco.append(crea("h2", "Collegate"), creaElencoRapido(collegate));
  return blocco;
}


// ===== 3. LA PAGINA STUDIO =====

// I cinque quiz. "sezioni": da quali schede vengono le domande.
const TIPI_QUIZ = [
  { file: "fratture", nome: "Riconosci la frattura", descrizione: "Vedi un disegno, scegli il tipo", unita: ["disegno", "disegni"], sezioni: ["fratture"] },
  { file: "ao", nome: "Codice AO/OTA", descrizione: "Vedi il disegno ufficiale, scegli il codice", unita: ["disegno", "disegni"], sezioni: [] }, // nascono dal campo "ao" delle schede
  { file: "anatomia", nome: "Riconosci la struttura", descrizione: "Un punto sulla tavola anatomica, scegli il nome", unita: ["struttura", "strutture"], sezioni: ["anatomia-distretti"] },
  { file: "radiografie", nome: "Leggi la radiografia", descrizione: "Un punto sulla radiografia normale, scegli il nome", unita: ["struttura", "strutture"], sezioni: ["anatomia"] },
  { file: "malattie", nome: "Malattie", descrizione: "Cause, diagnosi e trattamento", unita: ["domanda", "domande"], sezioni: null }, // null = tutte le altre
];

// Il tipo di quiz a cui appartengono le domande di una scheda.
const tipoDomanda = (d) => (d.ao ? TIPI_QUIZ.find((t) => t.file === "ao") : tipoDi(d.scheda)); // il tipo di una domanda
const tipoDi = (scheda) => TIPI_QUIZ.find((t) => t.sezioni && t.sezioni.includes(scheda.sezione.file)) || TIPI_QUIZ[TIPI_QUIZ.length - 1];

// Tutte le domande, con la scheda da cui vengono e un codice per ricordarle.
// Quelle scritte stanno nella scheda; quelle sulle figure numerate nascono dai numeri della figura.
const tutteLeDomande = () => schede.flatMap((s) => [
  ...(s.domande || []).map((d, i) => ({ ...d, scheda: s, codice: d.figura || s.id + "/" + i })),
  ...(s.immagini || []).flatMap((figura) => creaDomandeFigura(figura, s)),
  ...creaDomandeAo(s),
]);

// La stessa figura può stare in più schede: tiene una sola volta ogni domanda.
function senzaDoppioni(domande) {
  const viste = new Set();                                     // i codici già incontrati
  return domande.filter((d) => !viste.has(d.codice) && viste.add(d.codice));
}

// Le domande di un tipo di quiz, in un distretto oppure in tutti.
const domandeDi = (domande, tipo, luogo) => senzaDoppioni(domande.filter((d) => tipoDomanda(d) === tipo && (!luogo || appartiene(d.scheda, luogo))));

// "1 domanda" oppure "3 domande". "unita" sono le due parole, al singolare e al plurale.
const quanteDomande = (n, unita = ["domanda", "domande"]) => n + " " + (n === 1 ? unita[0] : unita[1]);

// Il programma: per ogni distretto, quante malattie hai studiato.
function creaProgramma() {
  const elenco = crea("div", "", "programma");
  DISTRETTI.forEach((d) => {
    const malattie = schede.filter((s) => s.distretto === d && s.sezione.file === "malattie");
    if (malattie.length === 0) return;                         // distretto ancora da scrivere
    const fatte = malattie.filter(eStudiata).length;
    const riga = creaLink("", indirizzoDistretto(d), "tappa");
    const barra = crea("progress");                            // la barra di avanzamento
    barra.max = malattie.length;
    barra.value = fatte;
    barra.setAttribute("aria-hidden", "true");                 // il numero lo dice già il testo
    riga.append(crea("strong", d), crea("span", fatte + " di " + malattie.length + (fatte === 1 ? " studiata" : " studiate")), barra);
    elenco.append(riga);
  });
  if (elenco.children.length === 0) return crea("p", "Le schede delle malattie non sono ancora state caricate nel sito.", "introduzione");
  return elenco;
}

// Una griglia di collegamenti ai quiz. Ogni voce è: nome, spiegazione, indirizzo.
function creaGrigliaQuiz(voci) {
  const griglia = crea("div", "", "strumenti");
  voci.forEach(([nome, spiegazione, indirizzo]) => {
    const riquadro = creaLink("", indirizzo, "strumento-link");
    riquadro.append(crea("strong", nome), crea("span", spiegazione));
    griglia.append(riquadro);
  });
  return griglia;
}

// La scelta del tipo di quiz: tutti, oppure solo quelli di un distretto.
function creaSceltaQuiz(luogo) {
  const tutte = tutteLeDomande();
  const voci = TIPI_QUIZ.map((t) => ({ t, n: domandeDi(tutte, t, luogo).length })).filter((x) => x.n > 0)
    .map(({ t, n }) => [t.nome, t.descrizione + ". " + quanteDomande(n, t.unita), "quiz/" + t.file + (luogo ? "/" + indirizzoDistretto(luogo) : "")]);
  if (voci.length === 0) return crea("p", "Il quiz si apre quando ci sono le schede.", "introduzione");
  const memoria = leggiElenco(SBAGLIATE);                      // quelle da ripassare
  const sbagliate = luogo ? 0 : senzaDoppioni(tutte.filter((d) => memoria.includes(d.codice))).length;
  if (sbagliate > 0) voci.push(["Da ripassare", quanteDomande(sbagliate) + " che hai sbagliato", "quiz/sbagliate"]);
  return creaGrigliaQuiz(voci);
}

// La scelta del distretto, dentro un tipo di quiz.
function creaSceltaDistretto(tipo, tutte) {
  const conta = (luogo) => domandeDi(tutte, tipo, luogo).length;
  return creaGrigliaQuiz([
    ["Tutti i distretti", quanteDomande(conta(), tipo.unita) + ": ne escono " + DOMANDE_PER_QUIZ + " a caso", "quiz/" + tipo.file + "/tutto"],
    ...LUOGHI.map((d) => [d, conta(d)]).filter(([, n]) => n > 0).map(([d, n]) => [d, quanteDomande(n, tipo.unita), "quiz/" + tipo.file + "/" + indirizzoDistretto(d)]),
  ]);
}


// ===== 4. LE DOMANDE SULLE FIGURE NUMERATE =====
// Nella figura resta un solo punto, dentro un cerchio. Le risposte sbagliate sono altre strutture della stessa figura.

// Nelle tavole delle ossa alcuni numeri indicano dove si attacca un muscolo: qui i numeri di quei punti.
const ATTACCHI = {
  "Gray202.jpg": [3, 4, 9, 10, 11], "Gray203.jpg": [6, 7, 9, 10, 13, 15], "Gray207.jpg": [7, 8, 9, 10, 11, 12, 13],
  "Gray213.jpg": [4, 8, 9, 10, 11, 12, 15], "Gray219.jpg": [14, 15, 16, 17], "Gray235.jpg": [5, 6, 7, 16, 17, 18],
  "Gray244.jpg": [7, 8, 9, 10], "Gray245.jpg": [5, 7, 9, 10, 11], "Gray258.jpg": [5, 7, 10],
  "Gray259.jpg": [1, 2, 3, 4, 5, 6, 7], "Gray269.jpg": [3, 7, 11, 12, 13, 17, 18],
};

// Nomi troppo larghi: contengono altre strutture della figura, quindi non si usano come risposte sbagliate.
const GENERICI = ["Ulna", "Radio", "Radio e ulna", "Tibia", "Perone", "Omero", "Femore", "Femore distale", "Omero distale", "Scapola", "Corpo della scapola", "Astragalo", "Calcagno", "Metacarpo", "Rotula",
  "Capsula", "Corpo vertebrale", "Plesso brachiale", "Plesso sacrale", "Estremo laterale della clavicola", "Piatto tibiale", "Epifisi distale del radio, di lato", "Muscoli del pollice", "Muscoli del mignolo", "Estensori delle dita", "Adduttori", "Pube", "Ischio", "Diafisi", "Metafisi"];

// I nomi brevi di una figura, per le risposte: "Forame trasverso: arteria vertebrale" diventa "Forame trasverso".
const breviGiaFatti = new Map();                               // li calcola una volta sola per figura
function nomiBrevi(figura) {
  if (breviGiaFatti.has(figura)) return breviGiaFatti.get(figura);
  const puliti = figura.punti.map((p) => p.nome.replace(/ \((ombra )?aggiunt[oa]\)|, (tagliat|ribaltat|segat)[oaie]|, origine (tagliata|tolta)/g, "") // toglie "tagliato", "aggiunto"...
    .replace(/, (in parte |quasi )?sovrappost[oaie].*|, (visto )?di punta$/, "") // ..."sovrapposto", "di punta"...
    .replace(/,? (di )?un lato$|,? (l'|dell')altro lato$/, ""));
  const corti = puliti.map((n) => n.split(":")[0].trim());
  const brevi = corti.map((n, i) => (corti.filter((x) => x === n).length > 1 ? puliti[i] : n)); // se due sono uguali, li tiene interi
  breviGiaFatti.set(figura, brevi);
  return brevi;
}

// Che cosa è: serve a mettere vicine risposte simili, per esempio nervi con nervi.
function famiglia(nome) {
  const parola = semplifica(nome);                             // minuscolo e senza accenti
  if (/^(nerv|plesso|radice|tronco|corda|ram[oi] )|cutaneo/.test(parola)) return "nervo";
  if (/^(arteri|ven[ae] |vasi|carotide|giugulare|aorta|arcata|interossea|ricorrente|genicolare)/.test(parola)) return "vaso";
  if (/legament|crociat|menisc|collateral|capsula|membrana|retinacol|gleno-omeral|peroneo-(astr|calc)|tibio-peroneale|deltoide,|lisfranc|cercine/.test(parola)) return "legamento";
  if (/^(guaina|fascia|borsa|setto|aponeurosi|loggia)|compartimento/.test(parola)) return "fascia";
  if (/^(corpo|process|arco|dente|fossa|spina|testa|collo|condil|epicondil|tuberosit|trocant|grande trocant|piccolo trocant|troclea|malleol|scafoide|cuneiform|cuboide|i+ meta|iv meta|v meta|acromion|clavicola|glena|cresta|olecrano|foram)/.test(parola)) return "osso";
  return "altro";
}

// Le domande di una figura: una per ogni numero.
function creaDomandeFigura(figura, scheda) {
  const attacchi = ATTACCHI[figura.file] || [];
  return figura.punti.map((punto, i) => ({
    domanda: attacchi.includes(i + 1) ? "Quale muscolo si attacca qui?" : "Che cosa indica il punto?",
    tavola: figura, numero: i, scheda, codice: "figura/" + figura.file + "/" + i,
    perche: punto.nome[0].toUpperCase() + punto.nome.slice(1) + ".",
  })).filter((d, i) => altreRisposte(figura, i).length >= 2);  // servono almeno due risposte sbagliate
}

// Le risposte sbagliate possibili per un punto: niente doppioni, nomi larghi o uno contenuto nell'altro.
function altreRisposte(figura, i) {
  const attacchi = ATTACCHI[figura.file] || [];
  const nomi = nomiBrevi(figura);
  const parole = (n) => " " + semplifica(n).replace(/[^a-z0-9]+/g, " ") + " "; // solo parole intere: "I metatarso" non sta dentro "II metatarso"
  const giusta = parole(nomi[i]);
  const altre = nomi.filter((n, j) => attacchi.includes(j + 1) === attacchi.includes(i + 1) // muscoli con muscoli, ossa con ossa
    && !parole(n).includes(giusta) && !giusta.includes(parole(n)) && !GENERICI.includes(n));
  return [...new Set(altre)];
}

// Le risposte di una domanda. Per le figure cambiano ogni volta.
function risposteDi(d) {
  if (d.ao) return [{ testo: d.giusto, giusta: true }, ...codiciSimili(d).map((testo) => ({ testo, giusta: false }))]; // codici AO/OTA
  if (!d.tavola) return d.opzioni.map((testo, i) => ({ testo, giusta: i === d.giusta })); // già scritte nella scheda
  const giusta = nomiBrevi(d.tavola)[d.numero];
  const altre = mescola(altreRisposte(d.tavola, d.numero));
  const vicine = altre.filter((n) => famiglia(n) === famiglia(giusta)); // prima quelle della stessa famiglia
  const sbagliate = [...vicine, ...altre.filter((n) => !vicine.includes(n))].slice(0, 3);
  return [{ testo: giusta, giusta: true }, ...sbagliate.map((testo) => ({ testo, giusta: false }))];
}

// Le domande sui codici AO/OTA: una per ogni disegno ufficiale. Le risposte sbagliate sono altri codici della stessa scheda.
function creaDomandeAo(scheda) {
  if (!scheda.ao || scheda.id === "fr-ao") return [];          // la scheda generale spiega il codice, non lo chiede
  const veri = scheda.ao.gruppi.flatMap((g) => g.disegni.map((d) => ({ ...d, gruppo: g.titolo }))).filter((d) => /\d/.test(d.codice) && !d.codice.includes("("));
  if (new Set(veri.map((d) => d.codice)).size < 3) return [];  // troppo pochi per un quiz
  return veri.map((d) => ({
    domanda: "Che codice AO/OTA è?", ao: scheda.ao, ritaglio: d.r, giusto: d.codice, scheda, codice: "ao/" + d.codice,
    altri: [...new Set(veri.map((x) => x.codice))].filter((c) => c !== d.codice),
    perche: d.codice + ": " + d.nome[0].toLowerCase() + d.nome.slice(1) + ". Gruppo " + d.gruppo + ".",
  }));
}

// Tre codici sbagliati, prima quelli più simili: 31A2.2 e 31A2.3, poi 31A1.2, poi 31B.
function codiciSimili(d) {
  const uguali = (c) => { let i = 0; while (i < c.length && c[i] === d.giusto[i]) i += 1; return i; }; // quante lettere iniziali in comune
  return mescola(d.altri).sort((a, b) => uguali(b) - uguali(a)).slice(0, 3);
}

// La figura di una domanda: un disegno di frattura, oppure una figura con un solo punto.
function creaFiguraQuiz(d) {
  const figura = crea("figure", "", "figura-quiz");
  if (d.ao) {                                                  // un disegno del compendio AO/OTA
    const riquadro = crea("div", "", "ritaglio-quiz");
    riquadro.setAttribute("role", "img");
    riquadro.setAttribute("aria-label", "Disegno della frattura da classificare."); // non svela la risposta
    riquadro.append(creaRitaglio(d.ao, d.ritaglio));
    figura.append(riquadro, crea("p", CREDITO_AO, "credito"));
    return figura;
  }
  const quadro = crea("div", "", d.tavola && d.tavola.tavola ? "quadro tavola" : "quadro");
  const immagine = crea("img");
  immagine.src = "immagini/" + (d.tavola ? d.tavola.file : d.figura);
  immagine.alt = d.tavola ? "Figura: " + d.tavola.titolo + ". Un punto indica la struttura da riconoscere." : "Disegno della frattura da riconoscere."; // non svela la risposta
  quadro.append(immagine);
  figura.append(quadro);
  if (!d.tavola) return figura;
  const punto = crea("span", "", "mirino");                    // un cerchio vuoto, centrato sulla struttura
  punto.style.left = d.tavola.punti[d.numero].x + "%";
  punto.style.top = d.tavola.punti[d.numero].y + "%";
  punto.setAttribute("aria-hidden", "true");
  quadro.append(punto);
  const ingrandisci = crea("button", "Ingrandisci", "pulsante chiaro"); // utile sul telefono
  ingrandisci.type = "button";
  ingrandisci.addEventListener("click", () => { ingrandisci.textContent = figura.classList.toggle("grande") ? "Rimpicciolisci" : "Ingrandisci"; });
  figura.append(crea("figcaption", d.tavola.titolo), ingrandisci, crea("p", d.tavola.credito, "credito"));
  return figura;
}


// ===== 5. IL QUIZ =====

const DOMANDE_PER_QUIZ = 10;                                   // quante domande alla volta

// Mescola un elenco, senza toccare l'originale.
function mescola(elenco) {
  const copia = [...elenco];
  for (let i = copia.length - 1; i > 0; i -= 1) {              // scambia ogni voce con una a caso prima di lei
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// La pagina di un quiz. L'indirizzo dice quali domande usare:
//   quiz                    la scelta del tipo            quiz/fratture            la scelta del distretto
//   quiz/fratture/tutto     si gioca con tutti            quiz/fratture/distretto-anca   si gioca con un distretto
//   quiz/distretto-anca     i tipi di quel distretto      quiz/scheda/...  quiz/sbagliate
function paginaQuiz(indirizzo) {
  const [primo, secondo, terzo] = indirizzo.split("/").slice(1);      // quello che c'è dopo "quiz/"
  const trovaLuogo = (nome) => LUOGHI.find((d) => indirizzoDistretto(d) === nome);
  const tutte = tutteLeDomande();
  const studio = creaLink("Studio", "studio");
  const gioca = (percorso, titolo, domande) => {               // la pagina con le domande
    const spazio = crea("div", "", "quiz");
    giocaQuiz(spazio, domande);
    return [creaPercorso(percorso), creaTestata(titolo, "Scegli una risposta: la spiegazione compare subito.", "studio"), spazio];
  };

  const scheda = primo === "scheda" ? schede.find((s) => s.id === secondo) : null; // una scheda sola
  const domandeScheda = scheda ? tutte.filter((d) => d.scheda === scheda && Boolean(d.ao) === (terzo === "ao")) : []; // con "/ao" solo i codici
  if (domandeScheda.length > 0) return gioca([studio, creaLink(scheda.titolo, scheda.id)], scheda.titolo, domandeScheda);

  if (primo === "sbagliate") {                                 // quelle sbagliate, di tutti i tipi
    const memoria = leggiElenco(SBAGLIATE);
    const daRipassare = senzaDoppioni(tutte.filter((d) => memoria.includes(d.codice)));
    if (daRipassare.length > 0) return gioca([studio], "Da ripassare", daRipassare);
    return [creaPercorso([studio]), creaTestata("Da ripassare", "Nessuna domanda da ripassare.", "studio"), crea("h2", "Scegli il tipo di quiz"), creaSceltaQuiz()];
  }

  const tipo = TIPI_QUIZ.find((t) => t.file === primo);        // un tipo di quiz
  if (tipo) {
    const luogo = trovaLuogo(secondo);
    const domande = domandeDi(tutte, tipo, luogo);
    if (domande.length > 0 && (luogo || secondo === "tutto")) {
      return gioca([studio, creaLink(tipo.nome, "quiz/" + tipo.file)], luogo ? tipo.nome + ": " + luogo : tipo.nome, domande);
    }
    return [creaPercorso([studio]), creaTestata(tipo.nome, tipo.descrizione + ".", "studio"), crea("h2", "Scegli il distretto"),
      domandeDi(tutte, tipo).length > 0 ? creaSceltaDistretto(tipo, tutte) : creaSceltaQuiz()];
  }

  const luogo = trovaLuogo(primo);                             // un distretto: prima si sceglie il tipo...
  const tipi = luogo ? TIPI_QUIZ.filter((t) => domandeDi(tutte, t, luogo).length > 0) : [];
  if (tipi.length === 1) return gioca([studio, creaLink(luogo, primo)], "Quiz: " + luogo, domandeDi(tutte, tipi[0], luogo)); // ...se ce n'è più di uno
  return [creaPercorso(luogo ? [studio, creaLink(luogo, primo)] : [studio]), creaTestata(luogo ? "Quiz: " + luogo : "Quiz", "Scegli una risposta: la spiegazione compare subito.", "studio"), crea("h2", "Scegli il tipo di quiz"), creaSceltaQuiz(tipi.length > 0 ? luogo : undefined)];
}

// Fa partire un giro di domande dentro "spazio".
function giocaQuiz(spazio, domande) {
  const giro = mescola(domande).slice(0, DOMANDE_PER_QUIZ);    // le domande di questo giro
  const errori = [];                                           // quelle sbagliate
  let numero = 0;                                              // a che punto siamo

  const mostra = (sposta) => {                                 // mostra una domanda, oppure la fine
    if (numero === giro.length) { spazio.replaceChildren(fineQuiz(spazio, domande, giro, errori)); if (sposta) spazio.querySelector("h2").focus(); return; }
    const d = giro[numero];
    const blocco = crea("section", "", "blocco domanda-quiz");
    const testo = crea("h2", d.domanda);
    testo.tabIndex = -1;                                       // per spostarci la lettura
    const risposte = crea("div", "", "risposte");
    const esito = crea("div", "", "esito-quiz");               // qui compare la spiegazione
    esito.setAttribute("role", "status");
    const pulsanti = mescola(risposteDi(d)).map((r) => {
      const giusta = r.giusta;                                 // è quella giusta?
      const p = crea("button", r.testo, "risposta");
      p.type = "button";
      p.addEventListener("click", () => {
        pulsanti.forEach((x) => { x.elemento.disabled = true; if (x.giusta) x.elemento.classList.add("giusta"); }); // mostra quella giusta
        if (!giusta) { p.classList.add("sbagliata"); errori.push(d); }
        segnaInElenco(SBAGLIATE, d.codice, !giusta);           // la ricorda, o la toglie da quelle da ripassare
        numero += 1;
        const avanti = crea("button", numero === giro.length ? "Vedi il risultato" : "Avanti", "pulsante");
        avanti.type = "button";
        avanti.addEventListener("click", () => mostra(true));
        const comandi = crea("div", "", "comandi");
        comandi.append(avanti, creaLink("Apri la scheda", d.scheda.id, "pulsante chiaro"));
        esito.append(crea("strong", giusta ? "Giusto." : "Sbagliato."), crea("p", d.perche), comandi);
        avanti.focus({ preventScroll: true });
        comandi.scrollIntoView({ block: "nearest" });          // sul telefono la spiegazione può essere più in basso
      });
      return { elemento: p, giusta };
    });
    risposte.append(...pulsanti.map((x) => x.elemento));
    const contatore = crea("p", "Domanda " + (numero + 1) + " di " + giro.length, "introduzione");
    if (d.figura || d.tavola || d.ao) {                                // con una figura: figura da una parte, risposte dall'altra
      blocco.classList.add("con-figura");
      const testa = crea("div", "", "testa-quiz");             // numero e domanda: sul telefono stanno sopra la figura
      testa.append(contatore, testo);
      const colonna = crea("div", "", "colonna-quiz");
      colonna.append(risposte, esito);
      blocco.append(testa, creaFiguraQuiz(d), colonna);
    } else blocco.append(contatore, testo, risposte, esito);
    spazio.replaceChildren(blocco);
    if (sposta) testo.focus();
  };
  mostra(false);
}

// La fine: punteggio, errori e che cosa fare dopo.
function fineQuiz(spazio, domande, giro, errori) {
  const giuste = giro.length - errori.length;
  const blocco = crea("section", "", "blocco");
  const titolo = crea("h2", giuste + " su " + giro.length);
  titolo.tabIndex = -1;
  blocco.append(titolo);
  if (errori.length > 0) {
    const daRivedere = [...new Set(errori.map((d) => d.scheda))]; // le schede da rileggere
    blocco.append(crea("p", "Rileggi queste schede:"), creaElencoRapido(daRivedere));
  } else blocco.append(crea("p", "Tutte giuste."));
  const comandi = crea("div", "", "comandi");
  const pulsante = (testo, classe, quali) => {
    const p = crea("button", testo, "pulsante " + classe);
    p.type = "button";
    p.addEventListener("click", () => { giocaQuiz(spazio, quali); spazio.querySelector("h2").focus(); });
    comandi.append(p);
  };
  if (errori.length > 0) pulsante("Ripeti quelle sbagliate", "", errori);
  pulsante("Altro giro", errori.length > 0 ? "chiaro" : "", domande);
  comandi.append(creaLink("Torna a Studio", "studio", "pulsante chiaro"));
  blocco.append(comandi);
  return blocco;
}

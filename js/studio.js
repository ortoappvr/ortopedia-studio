// STUDIO.JS: tutto ciò che serve per studiare: capitoli delle malattie, quiz e programma.
// Le domande del quiz stanno dentro le schede, nel campo "domande".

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

  const collegate = trovaSchede(scheda.collegate || []);       // le altre schede utili
  if (collegate.length > 0) blocco.append(crea("h2", "Collegate"), creaElencoRapido(collegate));
  return blocco;
}


// ===== 3. LA PAGINA STUDIO =====

// Tutte le domande, con la scheda da cui vengono e un codice per ricordarle.
const tutteLeDomande = () => schede.flatMap((s) => (s.domande || []).map((d, i) => ({ ...d, scheda: s, codice: s.id + "/" + i })));

// "1 domanda" oppure "3 domande".
const quanteDomande = (n) => (n === 1 ? "1 domanda" : n + " domande");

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

// I collegamenti ai quiz.
function creaSceltaQuiz() {
  const domande = tutteLeDomande();
  if (domande.length === 0) return crea("p", "Il quiz si apre quando ci sono le schede delle malattie.", "introduzione");
  const griglia = crea("div", "", "strumenti");
  const aggiungi = (nome, spiegazione, indirizzo) => {
    const riquadro = creaLink("", indirizzo, "strumento-link");
    riquadro.append(crea("strong", nome), crea("span", spiegazione));
    griglia.append(riquadro);
  };
  aggiungi("Tutto", quanteDomande(domande.length) + ": ne escono 10 a caso", "quiz/tutto");
  LUOGHI.forEach((d) => {                                     // distretti e argomenti
    const quante = domande.filter((x) => appartiene(x.scheda, d)).length;
    if (quante > 0) aggiungi(d, quanteDomande(quante), "quiz/" + indirizzoDistretto(d));
  });
  const sbagliate = domande.filter((x) => leggiElenco(SBAGLIATE).includes(x.codice)).length;
  if (sbagliate > 0) aggiungi("Da ripassare", quanteDomande(sbagliate) + " che hai sbagliato", "quiz/sbagliate");
  return griglia;
}


// ===== 4. IL QUIZ =====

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

// La pagina di un quiz. L'indirizzo dice quali domande usare.
function paginaQuiz(indirizzo) {
  const parti = indirizzo.split("/").slice(1);                 // quello che c'è dopo "quiz/"
  const tutte = tutteLeDomande();
  const scheda = parti[0] === "scheda" ? schede.find((s) => s.id === parti[1]) : null;
  const distretto = LUOGHI.find((d) => indirizzoDistretto(d) === parti[0]);
  let titolo = "Quiz";
  let domande = [];
  if (scheda) { titolo = scheda.titolo; domande = tutte.filter((d) => d.scheda === scheda); } // una scheda sola
  else if (distretto) { titolo = "Quiz: " + distretto; domande = tutte.filter((d) => appartiene(d.scheda, distretto)); }
  else if (parti[0] === "sbagliate") { titolo = "Da ripassare"; domande = tutte.filter((d) => leggiElenco(SBAGLIATE).includes(d.codice)); }
  else if (parti[0] === "tutto") domande = tutte;
  const torna = scheda ? [creaLink("Studio", "studio"), creaLink(scheda.titolo, scheda.id)] : [creaLink("Studio", "studio")];
  if (domande.length === 0) {                                  // indirizzo senza domande: propone la scelta
    return [creaPercorso(torna), creaTestata(titolo, parti[0] === "sbagliate" ? "Nessuna domanda da ripassare." : "Scegli l'argomento.", "studio"), creaSceltaQuiz()];
  }
  const spazio = crea("div", "", "quiz");
  giocaQuiz(spazio, domande);
  return [creaPercorso(torna), creaTestata(titolo, "Scegli una risposta: la spiegazione compare subito.", "studio"), spazio];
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
    const pulsanti = mescola(d.opzioni.map((opzione, i) => ({ opzione, giusta: i === d.giusta }))).map(({ opzione, giusta }) => {
      const p = crea("button", opzione, "risposta");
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
      });
      return { elemento: p, giusta };
    });
    risposte.append(...pulsanti.map((x) => x.elemento));
    blocco.append(crea("p", "Domanda " + (numero + 1) + " di " + giro.length, "introduzione"), testo, risposte, esito);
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

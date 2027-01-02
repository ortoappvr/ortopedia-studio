// SCHEDE.JS: trasforma i dati di una scheda in elementi della pagina.

// ===== 1. PICCOLI AIUTANTI =====
// Una "funzione" è un blocco di istruzioni con un nome, che si può riusare.

// Crea un elemento della pagina, per esempio crea("p", "Ciao") crea un paragrafo.
function crea(tag, testo, classe) {
  const elemento = document.createElement(tag);  // crea l'elemento
  if (testo) elemento.textContent = testo;       // se c'è un testo, lo inserisce (come testo, mai come codice)
  if (classe) elemento.className = classe;       // se c'è una classe CSS, la assegna
  return elemento;                               // restituisce l'elemento pronto
}

// Crea un elenco puntato partendo da una lista di frasi.
function creaElenco(frasi) {
  const ul = crea("ul");                                  // crea l'elenco vuoto
  frasi.forEach((frase) => ul.append(crea("li", frase))); // aggiunge un punto per ogni frase
  return ul;                                              // restituisce l'elenco
}

// Trasforma la data 2026-12-24 in 24/12/2026.
function dataItaliana(data) {
  return data.split("-").reverse().join("/"); // divide ai trattini, inverte, riunisce con le barre
}


// ===== 2. PARTI DELLA SCHEDA =====

// Crea la tabella di sensibilità e specificità.
function creaTabella(righe) {
  const contenitore = crea("div", "", "tabella");  // contenitore che può scorrere di lato
  const tabella = crea("table");                   // la tabella
  const testa = crea("tr");                        // la riga delle intestazioni
  ["Studio", "Sensibilità (IC 95%)", "Specificità (IC 95%)"].forEach((titolo) => { // per ogni intestazione
    const cella = crea("th", titolo);              // crea la cella
    cella.scope = "col";                           // dichiara che descrive una colonna
    testa.append(cella);                           // la aggiunge alla riga
  });
  tabella.append(testa);                           // mette le intestazioni nella tabella
  righe.forEach((r) => {                           // per ogni studio
    const riga = crea("tr");                       // crea una riga
    riga.append(crea("td", r.studio), crea("td", r.sensibilita), crea("td", r.specificita)); // tre celle
    tabella.append(riga);                          // aggiunge la riga
  });
  contenitore.append(tabella);                     // mette la tabella nel contenitore
  return contenitore;                              // restituisce tutto
}

// Crea una tabella con le colonne che servono: muscoli, legamenti, nervi...
// Sul telefono ogni riga diventa un riquadro: il CSS usa "data-nome" per scrivere il nome della colonna.
function creaTabellaDati(dati) {
  const tabella = crea("table", "", "tabella-dati");              // la tabella
  const testa = crea("thead");                                    // la parte alta
  const titoli = crea("tr");                                      // la riga delle intestazioni
  dati.colonne.forEach((nome) => {                                // per ogni colonna
    const cella = crea("th", nome);                               // la sua intestazione
    cella.scope = "col";                                          // dichiara che descrive una colonna
    titoli.append(cella);                                         // la aggiunge
  });
  testa.append(titoli);                                           // completa la parte alta
  const corpo = crea("tbody");                                    // la parte con i dati
  dati.righe.forEach((valori) => {                                // per ogni riga
    const riga = crea("tr");                                      // la riga
    valori.forEach((valore, i) => {                               // per ogni valore
      const cella = crea(i === 0 ? "th" : "td", valore);          // il primo è il nome della riga
      if (i === 0) cella.scope = "row";                           // e lo dichiara
      else cella.dataset.nome = dati.colonne[i];                  // agli altri dà il nome della colonna
      if (valore) riga.append(cella);                             // aggiunge la cella
      else riga.append(crea("td", "", "vuota"));                  // se non c'è niente, una cella vuota
    });
    corpo.append(riga);                                           // aggiunge la riga
  });
  tabella.append(testa, corpo);                                   // compone la tabella
  return tabella;                                                 // la restituisce
}

// Crea l'elenco delle fonti con i collegamenti.
function creaFonti(fonti) {
  const ul = crea("ul");                            // elenco vuoto
  fonti.forEach((fonte) => {                        // per ogni fonte
    const riga = crea("li", fonte.testo + " ");     // scrive la citazione
    if (fonte.url) {                                // se c'è un indirizzo
      const link = crea("a", "Apri la fonte");      // crea il collegamento
      link.href = fonte.url;                        // imposta l'indirizzo
      link.target = "_blank";                       // lo apre in una nuova scheda
      link.rel = "noopener noreferrer";             // misura di sicurezza per i siti esterni
      link.setAttribute("aria-label", "Apri la fonte: " + fonte.testo); // descrizione per i lettori di schermo
      riga.append(link);                            // lo aggiunge alla riga
    }
    if (!fonte.consultata) {                        // "!" significa "non": se non è stata letta direttamente
      riga.append(crea("strong", "DA VERIFICARE: originale non consultato.")); // lo segnala
    }
    ul.append(riga);                                // aggiunge la riga all'elenco
  });
  return ul;                                        // restituisce l'elenco
}

// Crea una figura: immagine, numeri sulle strutture ed elenco dei nomi.
function creaFigura(dati) {
  const figura = crea("figure", "", "figura");       // "figure" raccoglie un'immagine e la sua descrizione
  figura.append(crea("figcaption", dati.titolo));    // il titolo della figura

  const quadro = crea("div", "", dati.tavola ? "quadro tavola" : "quadro"); // riquadro su cui posare i numeri (le tavole anatomiche hanno numeri blu)
  const immagine = crea("img");                      // l'immagine
  immagine.src = "immagini/" + dati.file;            // dove si trova il file
  immagine.alt = dati.descrizione;                   // descrizione per chi non può vedere l'immagine
  immagine.loading = "lazy";                         // la carica solo quando serve
  if (dati.larga) immagine.style.width = dati.larga + "px"; // le tavole piccole si ingrandiscono
  quadro.append(immagine);                           // la mette nel riquadro

  const nomi = crea("ol");                           // elenco numerato dei nomi
  dati.punti.forEach((p, i) => {                     // per ogni punto ("i" parte da 0)
    const punto = crea("span", String(i + 1), "punto"); // crea il numero: i + 1, così si parte da 1
    punto.style.left = p.x + "%";                    // distanza dal bordo sinistro, in percentuale
    punto.style.top = p.y + "%";                     // distanza dal bordo superiore, in percentuale
    punto.setAttribute("aria-hidden", "true");       // i lettori di schermo usano l'elenco, non i numeri
    quadro.append(punto);                            // lo posa sull'immagine
    const voce = crea("li");                         // la riga dell'elenco
    const nome = crea("button", p.nome, "nome-punto"); // il nome si può toccare
    nome.type = "button";                            // un pulsante semplice
    const scegli = () => {                           // mette in evidenza numero e nome
      const era = punto.classList.contains("scelto"); // era già in evidenza?
      figura.querySelectorAll(".scelto").forEach((e) => e.classList.remove("scelto")); // toglie l'evidenza agli altri
      if (!era) { punto.classList.add("scelto"); nome.classList.add("scelto"); } // e la dà a questo
    };
    punto.addEventListener("click", scegli);         // toccando il numero
    nome.addEventListener("click", scegli);          // o toccando il nome
    voce.append(nome);                               // mette il nome nella riga
    nomi.append(voce);                               // aggiunge la riga all'elenco
  });

  const casella = crea("input");                     // casella da spuntare
  casella.type = "checkbox";                         // tipo: casella
  casella.checked = true;                            // all'inizio è spuntata
  casella.addEventListener("change", () => {         // quando cambia:
    quadro.classList.toggle("senza-numeri", !casella.checked); // nasconde o mostra i numeri
  });
  const etichetta = crea("label", "", "mostra-numeri"); // etichetta cliccabile
  etichetta.append(casella, " Mostra i numeri");     // casella e testo insieme
  const ripasso = crea("input");                     // seconda casella, per ripassare
  ripasso.type = "checkbox";                         // tipo: casella
  ripasso.addEventListener("change", () => {         // quando cambia:
    nomi.classList.toggle("nascosti", ripasso.checked); // copre i nomi: si scoprono toccando il numero
  });
  const etichettaRipasso = crea("label", "", "mostra-numeri"); // la sua etichetta
  etichettaRipasso.append(ripasso, " Copri i nomi per ripassare"); // casella e testo insieme

  const credito = crea("p", dati.credito + " ", "credito"); // autore e licenza
  const link = crea("a", "Pagina dell'immagine");    // collegamento alla pagina di origine
  link.href = dati.url;                              // il suo indirizzo
  link.target = "_blank";                            // si apre in una nuova scheda
  link.rel = "noopener noreferrer";                  // misura di sicurezza per i siti esterni
  if (dati.url) credito.append(link);                // lo aggiunge al credito, se l'indirizzo c'è

  const legenda = crea("div", "", "legenda");        // colonna accanto all'immagine
  const caselle = crea("div", "", "caselle-figura"); // le due caselle vicine
  caselle.append(etichetta, etichettaRipasso);       // le mette insieme
  legenda.append(caselle, nomi);                     // caselle e nomi
  if (dati.nota) legenda.append(crea("p", dati.nota)); // la nota, se c'è
  legenda.append(credito);                           // e il credito
  const corpo = crea("div", "", "figura-corpo");     // affianca immagine e legenda
  corpo.append(quadro, legenda);                     // le mette insieme
  figura.append(corpo);                              // completa la figura
  return figura;                                     // la restituisce
}


// ===== CLASSIFICAZIONE AO/OTA =====
// I disegni di una scheda stanno tutti in un solo foglio (immagini/ao/): così la pagina carica un file invece di trenta.
// "r" dice dove si trova un disegno nel foglio: distanza da sinistra, dall'alto, larghezza e altezza.

const CREDITO_AO = "Disegni: AO/OTA Fracture and Dislocation Classification Compendium 2018, © AO Foundation e Orthopaedic Trauma Association. Riprodotti per uso educativo, non commerciale.";

// Mostra solo un pezzo del foglio.
function creaRitaglio(ao, r) {
  const crea2 = (tag, valori) => {                   // gli elementi SVG si creano così
    const elemento = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.entries(valori).forEach(([nome, valore]) => elemento.setAttribute(nome, valore)); // e questi sono i loro valori
    return elemento;
  };
  const [, , larga, alta] = r;                       // larghezza e altezza del pezzo
  const svg = crea2("svg", { viewBox: "0 0 " + larga + " " + alta, "aria-hidden": "true" }); // il disegno; la didascalia dice già tutto
  const finestra = crea2("svg", { x: 0, y: 0, width: larga, height: alta, viewBox: r.join(" "), overflow: "hidden" }); // taglia i disegni vicini
  finestra.append(crea2("image", { href: "immagini/" + ao.foglio, width: ao.misure[0], height: ao.misure[1] })); // il foglio intero, dietro
  svg.append(finestra);
  return svg;
}

// Il riquadro con i gruppi, le tabelle e le lettere da aggiungere al codice.
function creaAo(ao) {
  const blocco = creaBlocco(crea("h2", "Classificazione AO/OTA")); // il riquadro con il titolo
  blocco.id = "ao";                                  // il nome serve al pulsante in alto
  if (ao.nota) blocco.append(crea("p", ao.nota));    // come si usa, se serve
  ao.gruppi.forEach((gruppo) => {                    // per ogni gruppo, per esempio 31A1
    const griglia = crea("div", "", "disegni piccoli ufficiali"); // disegni uno accanto all'altro
    gruppo.disegni.forEach((d) => {                  // per ogni codice
      const figura = crea("figure", "", d.grande ? "grande" : d.r[2] / d.r[3] > 1.6 ? "largo" : ""); // quelli larghi occupano due posti
      const lente = crea("button", "", "lente");     // un clic ingrandisce il disegno
      lente.type = "button";                         // un pulsante semplice
      lente.setAttribute("aria-label", "Ingrandisci: " + d.codice); // per chi usa la voce
      lente.setAttribute("aria-expanded", String(Boolean(d.grande))); // quasi sempre all'inizio è piccolo
      lente.append(creaRitaglio(ao, d.r));           // il disegno
      lente.addEventListener("click", () => lente.setAttribute("aria-expanded", String(figura.classList.toggle("grande")))); // grande, piccolo
      const testo = crea("figcaption");              // la didascalia
      testo.append(crea("strong", d.codice), crea("span", d.nome)); // codice e spiegazione
      figura.append(lente, testo);                   // compone
      griglia.append(figura);                        // lo aggiunge
    });
    blocco.append(crea("h3", gruppo.titolo), griglia); // titolo del gruppo e disegni
    if (gruppo.nota) blocco.append(crea("p", gruppo.nota, "nota-ao")); // le lettere da aggiungere
  });
  ao.tabelle.forEach((t) => blocco.append(crea("h3", t.titolo), creaTabellaDati(t))); // codici senza disegno
  blocco.append(crea("p", ao.gruppi.length > 0 ? CREDITO_AO : "Fonte: AO/OTA Fracture and Dislocation Classification Compendium 2018.", "credito")); // fonte
  return blocco;                                     // restituisce il riquadro
}


// Crea l'elenco "nome: descrizione" dei criteri.
function creaCriteri(criteri) {
  const dl = crea("dl", "", "criteri");              // "dl" è un elenco di nomi e descrizioni
  criteri.forEach((c) => {                           // per ogni criterio
    const riga = crea("div");                        // una riga
    riga.append(crea("dt", c.nome), crea("dd", c.testo)); // con nome e descrizione
    dl.append(riga);                                 // la aggiunge all'elenco
  });
  return dl;                                         // restituisce l'elenco
}


// Trova i test clinici che servono per una malattia o una frattura. Il legame è scritto una volta sola, nella scheda del test.
const testPer = (id) => schede.filter((s) => s.sezione.file === "test-clinici" && s.collegate.includes(id));


// ===== 3. SCHEDA COMPLETA =====

// Crea un riquadro bianco con dentro gli elementi ricevuti.
function creaBlocco(...elementi) {
  const blocco = crea("section", "", "blocco");      // il riquadro
  blocco.append(...elementi);                        // ci mette dentro tutto
  return blocco;                                     // lo restituisce
}

// Mette insieme tutte le parti. Quelle facoltative compaiono solo se ci sono i dati.
function creaScheda(scheda, preferita, alClicPreferiti) {
  // Il contenitore ha il colore della sezione: lo usa la linea dei passaggi.
  const pagina = crea("article", "", "scheda scheda-" + scheda.sezione.file);

  const testata = crea("header", "", "testata tinta-" + scheda.sezione.file); // testata colorata
  const titolo = crea("h1", scheda.titolo);          // il titolo
  titolo.tabIndex = -1;                              // permette ad app.js di spostarci la lettura
  const stella = crea("button", preferita ? "Nei preferiti" : "Aggiungi ai preferiti", "pulsante"); // il pulsante
  stella.type = "button";                            // un pulsante semplice
  stella.setAttribute("aria-pressed", String(preferita)); // segnala se è già tra i preferiti
  stella.addEventListener("click", alClicPreferiti); // cosa fare al clic: lo decide app.js
  testata.append(titolo, crea("p", scheda.definizione), stella); // titolo, definizione e pulsante
  pagina.append(testata);                            // aggiunge la testata

  if (scheda.statoVerifica.startsWith("Bozza")) {    // se nessun medico l'ha ancora controllata
    pagina.append(crea("p", "Bozza: non ancora controllata da un medico. Non usarla per decidere.", "bozza")); // lo dice subito
  }

  if (scheda.ricorda) pagina.append(creaRicorda(scheda.ricorda)); // da ricordare (studio.js)
  if (scheda.capitoli) pagina.append(creaCapitoli(scheda.capitoli)); // i capitoli di una malattia
  if (scheda.regole) scheda.regole.forEach((r) => pagina.append(creaRegola(r))); // regole con domande
  if (scheda.equivalenze) pagina.append(creaConvertitore(scheda.equivalenze)); // convertitore di dosi
  if (scheda.insulina) pagina.append(creaCalcoloInsulina(scheda.insulina)); // schema di insulina
  if (scheda.dosePediatrica) pagina.append(creaDosePediatrica(scheda.dosePediatrica)); // dose per peso
  if (scheda.albero) pagina.append(creaAlbero(scheda.albero)); // domande guidate
  if (scheda.modulo) {                               // modulo ufficiale su un altro sito
    const link = crea("a", scheda.modulo.testo, "pulsante"); // il pulsante
    link.href = scheda.modulo.url;                   // l'indirizzo
    link.target = "_blank";                          // si apre in una nuova scheda del browser
    link.rel = "noopener";                           // misura di sicurezza
    pagina.append(creaBlocco(crea("h2", "Modulo da compilare"), link)); // titolo e pulsante
  }
  if (scheda.punteggio) pagina.append(creaPunteggio(scheda.punteggio)); // punteggio
  if (scheda.calcolo) pagina.append(creaCalcolo(scheda.calcolo)); // calcolo con numeri da scrivere (calcoli.js)
  if (scheda.clearance) pagina.append(creaClearance(scheda.clearance)); // funzione renale
  if (scheda.laccio) pagina.append(creaLaccio(scheda.laccio)); // pressione e tempo del laccio
  if (scheda.esami) pagina.append(creaEsami(scheda.esami)); // esami del sangue
  if (scheda.referto) pagina.append(creaReferto(scheda.referto, scheda.nomeReferto || scheda.titolo.toLowerCase())); // esame obiettivo da copiare
  if (scheda.ao && scheda.tipi) {                    // la classificazione AO/OTA sta più in basso: un pulsante ci porta
    const vai = crea("button", "Vedi la classificazione AO/OTA", "pulsante chiaro sul-fondo vai-ao");
    vai.type = "button";                             // un pulsante semplice
    vai.addEventListener("click", () => pagina.querySelector("#ao").scrollIntoView({ behavior: "smooth" })); // scorre fino al riquadro
    pagina.append(vai);                              // in alto
  }
  if (scheda.disegni && scheda.sezione.file === "test-clinici") { // test clinici: i disegni mostrano come si fa
    pagina.append(creaBlocco(crea("h2", "Come si fa"), ...creaDisegni(scheda.disegni, "test", COLORI_TEST.filter(([classe]) => classe !== "dentro" || scheda.disegni.some((d) => d.croce))))); // prima dei passi scritti; la croce è nella legenda solo se c'è nel disegno
  } else if (scheda.disegni) pagina.append(creaBlocco(crea("h2", "Disegni"), ...creaDisegni(scheda.disegni, "accessi", COLORI_ACCESSI))); // incisione e sezione
  if (scheda.tipi && !scheda.flusso) pagina.append(creaTipi(scheda.tipi)); // tipi di frattura: subito, se non c'è un percorso
  if (scheda.tipi && scheda.flusso) {                // se c'è un percorso i disegni stanno sotto...
    const vai = crea("button", "Vedi i tipi di frattura", "pulsante chiaro"); // ...e un pulsante ci porta
    vai.type = "button";                             // un pulsante semplice
    vai.addEventListener("click", () => pagina.querySelector("#tipi").scrollIntoView({ behavior: "smooth" })); // scorre fino ai disegni
    pagina.append(vai);                              // in alto
  }
  if (scheda.flusso) pagina.append(creaBlocco(creaFlusso(scheda.flusso, ["emergenze", "percorsi", "ortogeriatria", "chirurgia"].includes(scheda.sezione.file)))); // percorso con i passaggi
  if (scheda.tipi && scheda.flusso) pagina.append(creaTipi(scheda.tipi)); // i disegni, dopo il percorso
  const limitiFrattura = creaLimitiScheda(scheda);   // "Si può accettare?", se la frattura ha dei limiti (calcoli.js)
  if (limitiFrattura) pagina.append(limitiFrattura); // lo mostra dopo il percorso
  if (scheda.manovre) scheda.manovre.forEach((m) => pagina.append(creaManovra(m))); // manovre di riduzione
  if (scheda.immagini) scheda.immagini.forEach((dati) => pagina.append(creaBlocco(creaFigura(dati)))); // figure
  if (scheda.tabelle) scheda.tabelle.forEach((t) => pagina.append(creaBlocco(crea("h2", t.titolo), creaTabellaDati(t)))); // tabelle di anatomia

  if (scheda.criteri.length > 0) {                   // criteri, esecuzione o misure
    pagina.append(creaBlocco(crea("h2", scheda.sezione.file === "test-clinici" ? "Passo per passo" : scheda.titoloCriteri), creaCriteri(scheda.criteri))); // titolo ed elenco
  }
  if (scheda.accuratezza) {                          // sensibilità e specificità
    pagina.append(creaBlocco(crea("h2", "Sensibilità e specificità"), creaTabella(scheda.accuratezza))); // titolo e tabella
  }

  if (scheda.ao) pagina.append(creaAo(scheda.ao));   // classificazione AO/OTA, con i suoi disegni

  const coppia = crea("div", "", "coppia");          // interpretazione e limiti, affiancati se c'è spazio
  if (scheda.interpretazione.length > 0) {           // interpretazione
    coppia.append(creaBlocco(crea("h2", "Interpretazione"), creaElenco(scheda.interpretazione))); // titolo ed elenco
  }
  if (scheda.limiti.length > 0) {                    // limiti
    coppia.append(creaBlocco(crea("h2", "Limiti"), creaElenco(scheda.limiti))); // titolo ed elenco
  }
  if (coppia.children.length > 0) pagina.append(coppia); // solo se contiene qualcosa
  if (["fratture", "anatomia-distretti", "anatomia"].includes(scheda.sezione.file)) { // schede con figure: il quiz sulle figure
    const invito = creaInvitoQuiz(scheda);           // il pulsante (studio.js)
    if (invito) pagina.append(invito);               // solo se ci sono domande
  } else if (scheda.domande) pagina.append(creaFineStudio(scheda)); // malattie: quiz, "studiata" e schede collegate

  const legate = scheda.sezione.file === "fratture"  // le schede da leggere insieme a questa
    ? trovaSchede(scheda.collegate).concat(testPer(scheda.id)) // da una frattura: percorso di PS, quando operare, riduzione, test clinici...
    : scheda.sezione.file === "test-clinici" ? trovaSchede(scheda.collegate) // da un test: le malattie e le fratture che cerca
    : schede.filter((s) => s.sezione.file === "fratture" && ["percorsi", "indicazioni", "riduzioni", "classificazioni"].includes(scheda.sezione.file) && s.collegate.includes(scheda.id)); // e al contrario
  if (legate.length > 0) {                           // solo se ce ne sono
    pagina.append(creaBlocco(crea("h2", scheda.sezione.file === "fratture" ? "Collegate" : scheda.sezione.file === "test-clinici" ? "A che cosa serve" : "Studia la frattura"), creaElencoRapido(legate))); // titolo ed elenco
  }

  if (scheda.daVerificare.length > 0) {              // ciò che non è certo
    const riquadro = crea("section", "", "da-verificare"); // il riquadro giallo
    riquadro.append(crea("h2", "DA VERIFICARE"), creaElenco(scheda.daVerificare)); // titolo ed elenco
    pagina.append(riquadro);                         // lo aggiunge
  }

  const nota = crea("footer", "", "nota-scheda");    // la parte finale; l'avvertenza è in fondo a ogni pagina
  nota.append(crea("h2", "Fonti"), creaFonti(scheda.fonti)); // le fonti
  nota.append(crea("p", "Data di verifica: " + dataItaliana(scheda.dataVerifica) + ". " + scheda.statoVerifica)); // data e stato
  pagina.append(nota);                               // la aggiunge in fondo
  return pagina;                                     // restituisce la scheda
}

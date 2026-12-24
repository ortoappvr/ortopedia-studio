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

  const quadro = crea("div", "", "quadro");          // riquadro su cui posare i numeri
  const immagine = crea("img");                      // l'immagine
  immagine.src = "immagini/" + dati.file;            // dove si trova il file
  immagine.alt = dati.descrizione;                   // descrizione per chi non può vedere l'immagine
  immagine.loading = "lazy";                         // la carica solo quando serve
  quadro.append(immagine);                           // la mette nel riquadro

  const nomi = crea("ol");                           // elenco numerato dei nomi
  dati.punti.forEach((p, i) => {                     // per ogni punto ("i" parte da 0)
    const punto = crea("span", String(i + 1), "punto"); // crea il numero: i + 1, così si parte da 1
    punto.style.left = p.x + "%";                    // distanza dal bordo sinistro, in percentuale
    punto.style.top = p.y + "%";                     // distanza dal bordo superiore, in percentuale
    punto.setAttribute("aria-hidden", "true");       // i lettori di schermo usano l'elenco, non i numeri
    quadro.append(punto);                            // lo posa sull'immagine
    nomi.append(crea("li", p.nome));                 // aggiunge il nome all'elenco
  });

  const casella = crea("input");                     // casella da spuntare
  casella.type = "checkbox";                         // tipo: casella
  casella.checked = true;                            // all'inizio è spuntata
  casella.addEventListener("change", () => {         // quando cambia:
    quadro.classList.toggle("senza-numeri", !casella.checked); // nasconde o mostra i numeri
  });
  const etichetta = crea("label", "", "mostra-numeri"); // etichetta cliccabile
  etichetta.append(casella, " Mostra i numeri");     // casella e testo insieme

  const credito = crea("p", dati.credito + " ", "credito"); // autore e licenza
  const link = crea("a", "Pagina dell'immagine");    // collegamento alla pagina di origine
  link.href = dati.url;                              // il suo indirizzo
  link.target = "_blank";                            // si apre in una nuova scheda
  link.rel = "noopener noreferrer";                  // misura di sicurezza per i siti esterni
  credito.append(link);                              // lo aggiunge al credito

  const legenda = crea("div", "", "legenda");        // colonna accanto all'immagine
  legenda.append(etichetta, nomi, crea("p", dati.nota), credito); // casella, nomi, nota e credito
  const corpo = crea("div", "", "figura-corpo");     // affianca immagine e legenda
  corpo.append(quadro, legenda);                     // le mette insieme
  figura.append(corpo);                              // completa la figura
  return figura;                                     // la restituisce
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


// ===== 3. SCHEDA COMPLETA =====

// Mette insieme tutte le parti. Quelle facoltative compaiono solo se ci sono i dati.
function creaScheda(scheda, preferita, alClicPreferiti) {
  const pagina = document.createDocumentFragment();  // contenitore provvisorio, non visibile

  const indietro = crea("a", "Torna all'elenco", "indietro"); // collegamento per gli schermi piccoli
  indietro.href = "#";                               // riporta all'elenco
  pagina.append(indietro);                           // lo aggiunge

  const testa = crea("div", "", "titolo-scheda");    // titolo e pulsante dei preferiti
  const titolo = crea("h1", scheda.titolo);          // il titolo
  titolo.tabIndex = -1;                              // permette ad app.js di spostarci la lettura
  const stella = crea("button", preferita ? "Nei preferiti" : "Aggiungi ai preferiti", "pulsante"); // il pulsante
  stella.type = "button";                            // un pulsante semplice
  stella.setAttribute("aria-pressed", String(preferita)); // segnala se è già tra i preferiti
  stella.addEventListener("click", alClicPreferiti); // cosa fare al clic: lo decide app.js
  testa.append(titolo, stella);                      // li mette insieme
  pagina.append(testa, crea("p", scheda.categoria + ", " + scheda.distretto.toLowerCase(), "tipo")); // più tipo e distretto

  pagina.append(crea("p", scheda.definizione, "definizione")); // la definizione

  if (scheda.flusso) pagina.append(creaFlusso(scheda.flusso)); // percorso di emergenza
  if (scheda.regole) scheda.regole.forEach((r) => pagina.append(creaRegola(r))); // regole con domande
  if (scheda.equivalenze) pagina.append(creaConvertitore(scheda.equivalenze)); // convertitore di dosi
  if (scheda.immagini) scheda.immagini.forEach((dati) => pagina.append(creaFigura(dati))); // figure

  if (scheda.criteri.length > 0) {                   // criteri, esecuzione o misure
    pagina.append(crea("h2", scheda.titoloCriteri), creaCriteri(scheda.criteri)); // titolo ed elenco
  }
  if (scheda.interpretazione.length > 0) {           // interpretazione
    pagina.append(crea("h2", "Interpretazione"), creaElenco(scheda.interpretazione)); // titolo ed elenco
  }
  if (scheda.accuratezza) {                          // sensibilità e specificità
    pagina.append(crea("h2", "Sensibilità e specificità"), creaTabella(scheda.accuratezza)); // titolo e tabella
  }
  if (scheda.limiti.length > 0) {                    // limiti
    pagina.append(crea("h2", "Limiti"), creaElenco(scheda.limiti)); // titolo ed elenco
  }
  if (scheda.daVerificare.length > 0) {              // ciò che non è certo
    const riquadro = crea("div", "", "da-verificare"); // il riquadro color iodio
    riquadro.append(crea("h2", "DA VERIFICARE"), creaElenco(scheda.daVerificare)); // titolo ed elenco
    pagina.append(riquadro);                         // lo aggiunge
  }

  const fonti = creaFonti(scheda.fonti);             // le fonti
  fonti.className = "fonti";                         // classe per l'aspetto
  pagina.append(crea("h2", "Fonti"), fonti);         // titolo ed elenco

  const nota = crea("div", "", "nota-scheda");       // la nota finale
  nota.append(crea("p", "Data di verifica: " + dataItaliana(scheda.dataVerifica) + ". " + scheda.statoVerifica)); // data e stato
  nota.append(crea("p", "Contenuto di studio: non sostituisce la decisione clinica.")); // avvertenza
  pagina.append(nota);                               // la aggiunge in fondo
  return pagina;                                     // restituisce la scheda
}

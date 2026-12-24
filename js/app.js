// ===== 1. DATI DI PARTENZA =====

// "const" crea un nome fisso. Questo è l'elenco dei distretti, dall'alto in basso come sul corpo.
// "Generale" raccoglie ciò che vale per più distretti, come le fratture esposte.
const DISTRETTI = ["Colonna", "Spalla", "Gomito", "Polso e mano", "Bacino", "Anca", "Ginocchio", "Caviglia e piede", "Generale"];

// "let" crea un nome il cui valore può cambiare. Qui metteremo le schede lette dal file JSON.
let schede = [];

// Il distretto scelto dall'utente. "Tutti" significa nessun filtro.
let distrettoScelto = "Tutti";

// Prendiamo dalla pagina gli elementi che ci servono, cercandoli per "id".
const campoRicerca = document.getElementById("ricerca");             // il campo di ricerca
const elencoDistretti = document.getElementById("elenco-distretti"); // l'elenco dei distretti
const elencoSchede = document.getElementById("elenco-schede");       // il contenitore delle schede
const conteggio = document.getElementById("conteggio");              // la scritta "3 schede"


// ===== 2. PICCOLI AIUTANTI =====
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

// Rende confrontabili due testi: minuscolo e senza accenti ("Età" diventa "eta").
function semplifica(testo) {
  return testo
    .toLowerCase()                     // tutto in minuscolo
    .normalize("NFD")                  // separa le lettere dai loro accenti
    .replace(/[\u0300-\u036f]/g, "");  // cancella gli accenti
}

// Trasforma la data 2026-12-24 in 24/12/2026.
function dataItaliana(data) {
  return data.split("-").reverse().join("/"); // divide ai trattini, inverte, riunisce con le barre
}


// ===== 3. RICERCA E FILTRO =====

// Dice se una scheda contiene tutte le parole cercate.
function corrisponde(scheda, ricerca) {
  const testo = semplifica([               // unisce in un solo testo i campi in cui cercare
    scheda.titolo,                         // il titolo
    scheda.categoria,                      // classificazione, test clinico...
    scheda.distretto,                      // il distretto
    scheda.definizione,                    // la definizione
    ...scheda.paroleChiave,                // i sinonimi ("..." apre la lista e ne prende ogni voce)
    ...scheda.criteri.map((c) => c.testo), // il testo di ogni criterio
    ...(scheda.immagini || []).flatMap((m) => m.punti.map((p) => p.nome)) // i nomi delle strutture nelle figure, se ci sono
  ].join(" "));                            // separa i pezzi con uno spazio
  const parole = semplifica(ricerca).split(/\s+/).filter(Boolean); // divide la ricerca in parole, scartando i vuoti
  return parole.every((parola) => testo.includes(parola));         // vero solo se ci sono tutte
}


// ===== 4. DISEGNO DEI DISTRETTI =====

// Riempie l'elenco dei distretti.
function mostraDistretti() {
  elencoDistretti.replaceChildren();              // svuota l'elenco
  ["Tutti", ...DISTRETTI].forEach((nome) => {     // ripete per "Tutti" e per ogni distretto
    const quante = nome === "Tutti"               // conta le schede:
      ? schede.length                             // se è "Tutti", il totale
      : schede.filter((s) => s.distretto === nome).length; // altrimenti solo quelle del distretto
    const pulsante = crea("button");              // crea il pulsante
    pulsante.type = "button";                     // un pulsante semplice, che non invia moduli
    pulsante.append(crea("span", nome), crea("span", String(quante))); // ci mette nome e numero
    pulsante.setAttribute("aria-pressed", String(nome === distrettoScelto)); // segnala se è quello scelto
    pulsante.addEventListener("click", () => {    // cosa fare quando si clicca:
      distrettoScelto = nome;                     // ricorda la scelta
      elencoDistretti.querySelectorAll("button").forEach((b) => { // per ogni pulsante...
        b.setAttribute("aria-pressed", String(b === pulsante));   // ...evidenzia solo quello cliccato
      });
      mostraSchede();                             // ridisegna le schede
    });
    const riga = crea("li");                      // crea la riga dell'elenco
    riga.append(pulsante);                        // ci mette il pulsante
    elencoDistretti.append(riga);                 // aggiunge la riga alla pagina
  });
}


// ===== 5. DISEGNO DI UNA SCHEDA =====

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

// Crea una scheda completa.
function creaScheda(scheda) {
  const dettagli = crea("details", "", "scheda");    // "details" si apre e si chiude da solo
  const riassunto = crea("summary");                 // la parte sempre visibile
  riassunto.append(crea("h2", scheda.titolo));       // il titolo
  riassunto.append(crea("span", scheda.categoria + ", " + scheda.distretto.toLowerCase(), "tipo")); // tipo e distretto
  const corpo = crea("div", "", "contenuto");        // la parte che si apre

  corpo.append(crea("h3", "Definizione"), crea("p", scheda.definizione)); // la definizione

  if (scheda.immagini) {                             // solo se la scheda ha immagini
    scheda.immagini.forEach((dati) => corpo.append(creaFigura(dati))); // aggiunge ogni figura
  }

  const criteri = crea("dl", "", "criteri");         // "dl" è un elenco di nomi e descrizioni
  scheda.criteri.forEach((c) => {                    // per ogni criterio
    criteri.append(crea("dt", c.nome), crea("dd", c.testo)); // aggiunge nome e descrizione
  });
  corpo.append(crea("h3", scheda.titoloCriteri), criteri); // titolo ("Criteri" o "Esecuzione") ed elenco

  corpo.append(crea("h3", "Interpretazione"), creaElenco(scheda.interpretazione)); // l'interpretazione

  if (scheda.accuratezza) {                          // solo se ci sono sensibilità e specificità
    corpo.append(crea("h3", "Sensibilità e specificità"), creaTabella(scheda.accuratezza)); // la tabella
  }

  corpo.append(crea("h3", "Limiti"), creaElenco(scheda.limiti)); // i limiti

  if (scheda.daVerificare.length > 0) {              // solo se c'è qualcosa da verificare
    const riquadro = crea("div", "", "da-verificare"); // il riquadro color iodio
    riquadro.append(crea("h3", "DA VERIFICARE"), creaElenco(scheda.daVerificare)); // titolo ed elenco
    corpo.append(riquadro);                          // lo aggiunge alla scheda
  }

  corpo.append(crea("h3", "Fonti"), creaFonti(scheda.fonti)); // le fonti

  const nota = crea("div", "", "nota-scheda");       // la nota finale
  nota.append(crea("p", "Data di verifica: " + dataItaliana(scheda.dataVerifica) + ". " + scheda.statoVerifica)); // data e stato
  nota.append(crea("p", "Contenuto di studio: non sostituisce la decisione clinica.")); // avvertenza
  corpo.append(nota);                                // la aggiunge in fondo

  dettagli.append(riassunto, corpo);                 // unisce parte visibile e parte apribile
  return dettagli;                                   // restituisce la scheda
}


// ===== 6. DISEGNO DELL'ELENCO =====

// Mostra le schede che rispettano distretto e ricerca.
function mostraSchede() {
  const ricerca = campoRicerca.value.trim();         // il testo scritto, senza spazi ai lati
  const trovate = schede.filter((s) =>               // tiene solo le schede che...
    (distrettoScelto === "Tutti" || s.distretto === distrettoScelto) // ...sono del distretto scelto ("||" = oppure)
    && corrisponde(s, ricerca)                       // ...e contengono le parole ("&&" = e)
  );
  elencoSchede.replaceChildren(...trovate.map(creaScheda)); // sostituisce le schede nella pagina

  if (trovate.length === 0) {                        // se non ha trovato nulla, spiega cosa fare
    conteggio.textContent = ricerca                  // se c'era una ricerca:
      ? "Nessuna scheda trovata. Prova con meno parole o scegli «Tutti» tra i distretti."
      : "Non ci sono ancora schede per questo distretto."; // altrimenti il distretto è vuoto
  } else {                                           // altrimenti scrive quante sono
    conteggio.textContent = trovate.length === 1 ? "1 scheda" : trovate.length + " schede"; // singolare o plurale
  }
  if (trovate.length === 1) {                        // se ce n'è una sola
    elencoSchede.firstElementChild.open = true;      // la apre subito
  }
}


// ===== 7. AVVIO =====

// Legge il file dei contenuti e avvia la pagina. "async" = può aspettare una risposta.
async function avvia() {
  try {                                              // prova a fare quanto segue
    const risposta = await fetch("dati/schede.json"); // chiede il file e aspetta ("await")
    if (!risposta.ok) throw new Error("File non trovato"); // se il file manca, segnala l'errore
    schede = await risposta.json();                  // trasforma il testo JSON in dati utilizzabili
    mostraDistretti();                               // disegna i distretti
    mostraSchede();                                  // disegna le schede
    campoRicerca.addEventListener("input", mostraSchede); // a ogni lettera scritta, aggiorna le schede
  } catch (errore) {                                 // se qualcosa va storto
    conteggio.textContent = location.protocol === "file:" // se la pagina è stata aperta con un doppio clic:
      ? "Le schede non si caricano aprendo il file con un doppio clic. Apri la pagina con Live Server da VS Code."
      : "Impossibile leggere le schede. Controlla che dati/schede.json esista e non contenga errori di scrittura.";
    console.error(errore);                           // scrive i dettagli tecnici nella console del browser (tasto F12)
  }
}

avvia(); // fa partire tutto

// STRUMENTI.JS: le parti interattive (percorsi, regole con domande, convertitore).

// ===== 1. PERCORSO DI EMERGENZA =====

// Crea l'elenco numerato dei passaggi.
function creaFlusso(passi) {
  const elenco = crea("ol", "", "flusso");           // elenco ordinato
  passi.forEach((p) => {                             // per ogni passaggio
    const li = crea("li", "", p.urgente ? "passo urgente" : "passo"); // rosso se urgente
    li.append(crea("h2", p.titolo));                 // il titolo
    if (p.punti) li.append(creaElenco(p.punti));     // le cose da fare o valutare
    const rami = crea("div", "", "rami");            // contenitore delle alternative
    (p.rami || []).forEach((r) => {                  // le alternative, se ci sono
      const ramo = crea("div", "", "ramo");          // un riquadro per ognuna
      ramo.append(crea("strong", r.se), r.allora);   // condizione e azione
      rami.append(ramo);                             // la aggiunge alle altre
    });
    if (rami.children.length > 0) li.append(rami);   // le mette nel passaggio, se ce ne sono
    elenco.append(li);                               // aggiunge il passaggio
  });
  return elenco;                                     // restituisce il percorso
}


// ===== 2. REGOLA CON DOMANDE SÌ / NO =====

let numeroGruppi = 0; // serve a dare un nome diverso a ogni domanda

// Crea una domanda con i pulsanti Sì e No.
function creaDomanda(testo, alCambio) {
  const nome = "domanda-" + (numeroGruppi += 1);     // nome unico: collega tra loro Sì e No
  const gruppo = crea("div", "", "domanda");         // contenitore
  gruppo.setAttribute("role", "radiogroup");         // spiega ai lettori di schermo che è una scelta
  const etichetta = crea("span", testo);             // il testo della domanda
  etichetta.id = nome;                               // serve per collegarla al gruppo
  gruppo.setAttribute("aria-labelledby", nome);      // la collega
  const risposte = crea("div", "", "risposte");      // contenitore dei pulsanti
  ["Sì", "No"].forEach((r) => {                      // per ogni risposta
    const label = crea("label");                     // il pulsante
    const input = crea("input");                     // il cerchietto
    input.type = "radio";                            // scelta singola
    input.name = nome;                               // stesso nome: se ne può scegliere uno solo
    input.value = r;                                 // il valore
    input.addEventListener("change", () => alCambio(r)); // avvisa quando viene scelto
    label.append(input, r);                          // cerchietto e testo
    risposte.append(label);                          // aggiunge il pulsante
  });
  gruppo.append(etichetta, risposte);                // unisce domanda e risposte
  return gruppo;                                     // restituisce la domanda
}

// Decide l'esito in base alle risposte date finora.
function valutaRegola(regola, risposte) {
  const date = (tipo) => regola.domande                // risposte alle domande di un certo tipo
    .map((d, i) => (d.tipo === tipo ? risposte[i] : null)) // prende solo quel tipo
    .filter((r) => r !== null);                        // scarta le altre
  const esclusioni = date("esclusione");               // "la regola si può usare?"
  const necessarie = date("necessaria");               // condizioni senza cui la regola non parte
  const criteri = date("criterio");                    // i criteri veri e propri
  if (esclusioni.includes("Sì")) return ["stop", regola.seEscluso]; // regola non applicabile
  if (esclusioni.includes(undefined)) return ["", "Rispondi alle domande: l'esito compare qui."]; // manca la risposta più importante
  if (necessarie.includes("No")) return ["no", regola.seNo]; // la condizione di partenza non c'è
  if (necessarie.includes(undefined)) return ["", "Rispondi alle domande: l'esito compare qui."]; // risposta mancante
  if (criteri.includes("Sì")) return ["si", regola.seSi]; // basta un criterio presente
  if (criteri.includes(undefined)) return ["", "Completa tutte le domande: finora nessun criterio presente."]; // non ancora finito
  return ["no", regola.seNo];                          // tutte le risposte sono "No"
}

// Crea il riquadro completo di una regola.
function creaRegola(regola) {
  const riquadro = crea("section", "", "blocco strumento"); // il riquadro
  function disegna() {                                // disegna (o ridisegna) tutto
    const risposte = regola.domande.map(() => undefined); // all'inizio nessuna risposta
    const esito = crea("div", "", "esito");           // spazio per il risultato
    esito.setAttribute("aria-live", "polite");        // i lettori di schermo lo leggono quando cambia
    const aggiorna = () => {                          // ricalcola il risultato
      const [stato, testo] = valutaRegola(regola, risposte); // stato e testo
      esito.dataset.stato = stato;                    // lo stato sceglie il colore
      esito.textContent = testo;                      // scrive il testo
    };
    const domande = regola.domande.map((d, i) =>      // crea ogni domanda
      creaDomanda(d.testo, (r) => { risposte[i] = r; aggiorna(); })); // e registra la risposta
    const azzera = crea("button", "Azzera", "pulsante"); // pulsante per ricominciare
    azzera.type = "button";                           // un pulsante semplice
    azzera.addEventListener("click", () => {          // al clic:
      disegna();                                      // ridisegna da capo
      riquadro.querySelector("input").focus();        // e torna alla prima domanda
    });
    riquadro.replaceChildren(crea("h2", regola.titolo), ...domande, esito, azzera); // compone il riquadro
    aggiorna();                                       // mostra il messaggio iniziale
  }
  disegna();                                          // primo disegno
  return riquadro;                                    // restituisce il riquadro
}


// ===== 3. CONVERTITORE DI DOSI EQUIVALENTI =====

// Legge un numero scritto con la virgola o con il punto. Restituisce NaN se non è valido.
function leggiNumero(testo) {
  if (/^[1-9]\d{0,2}[.,]\d{3}$/.test(testo.trim())) return NaN; // "1.000" è ambiguo (mille o uno?): lo rifiuta
  const pulito = testo.trim().replace(",", ".");      // toglie gli spazi e usa il punto
  return /^\d+(\.\d+)?$/.test(pulito) ? Number(pulito) : NaN; // accetta solo cifre e un separatore
}

// Converte una dose da un farmaco a un altro con una proporzione.
function converti(dose, mgPartenza, mgArrivo) {
  return dose * mgArrivo / mgPartenza;                // per esempio 10 × 4 / 5 = 8
}

// Crea il riquadro del convertitore.
function creaConvertitore(dati) {
  const riquadro = crea("section", "", "blocco strumento"); // il riquadro
  const campi = crea("div", "", "campi");            // contenitore dei campi

  const menu = crea("select");                       // menu a tendina dei farmaci
  dati.farmaci.forEach((f, i) => {                   // per ogni farmaco
    const voce = crea("option", f.nome);             // una voce
    voce.value = String(i);                          // il suo numero d'ordine
    menu.append(voce);                               // la aggiunge
  });
  const etichettaMenu = crea("label", "Farmaco");    // etichetta del menu
  etichettaMenu.append(menu);                        // la collega

  const dose = crea("input");                        // campo della dose
  dose.type = "text";                                // testo: così accetta anche la virgola
  dose.inputMode = "decimal";                        // sul telefono apre la tastiera numerica
  dose.autocomplete = "off";                         // nessun suggerimento
  const etichettaDose = crea("label", "Dose in mg"); // etichetta della dose
  etichettaDose.append(dose);                        // la collega
  campi.append(etichettaMenu, etichettaDose);        // mette i due campi insieme

  const risultato = crea("div");                     // spazio per il risultato
  risultato.setAttribute("aria-live", "polite");     // letto quando cambia

  // Mostra un messaggio al posto della tabella.
  function messaggio(testo, stato) {
    const avviso = crea("div", testo, "esito");      // il riquadro del messaggio
    avviso.dataset.stato = stato;                    // lo stato sceglie il colore
    risultato.replaceChildren(avviso);               // sostituisce il contenuto
  }

  // Ricalcola a ogni modifica.
  function calcola() {
    if (dose.value.trim() === "") return messaggio("Scrivi una dose per vedere le equivalenze.", ""); // campo vuoto
    const mg = leggiNumero(dose.value);              // legge il numero
    if (Number.isNaN(mg)) return messaggio("Scrivi solo un numero, senza punti per le migliaia: per esempio 5, 7,5 o 1000.", "stop"); // non è un numero
    if (mg <= 0 || mg > dati.massimo) {              // blocco di sicurezza sui valori impossibili
      return messaggio("Valore fuori intervallo: ricontrolla la dose. Sono ammessi valori sopra 0 e fino a " + dati.massimo + " mg.", "stop");
    }
    const partenza = dati.farmaci[Number(menu.value)]; // il farmaco scelto
    const tabella = crea("table");                   // la tabella dei risultati
    dati.farmaci.filter((f) => f !== partenza).forEach((f) => { // per ogni altro farmaco
      const valore = converti(mg, partenza.mg, f.mg); // calcola la dose
      const riga = crea("tr");                       // una riga
      const nome = crea("th", f.nome);               // il nome
      nome.scope = "row";                            // intestazione della riga
      riga.append(nome, crea("td", "circa " + valore.toLocaleString("it-IT", { maximumFractionDigits: 2 }) + " mg")); // nome e dose
      tabella.append(riga);                          // la aggiunge
    });
    risultato.replaceChildren(tabella);              // mostra la tabella
  }

  menu.addEventListener("change", calcola);          // ricalcola se cambia il farmaco
  dose.addEventListener("input", calcola);           // ricalcola mentre scrivi
  riquadro.append(crea("h2", dati.titolo), campi, risultato); // compone il riquadro
  calcola();                                         // messaggio iniziale
  return riquadro;                                   // restituisce il riquadro
}

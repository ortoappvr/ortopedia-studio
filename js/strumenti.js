// STRUMENTI.JS: le parti interattive (percorsi, domande guidate, punteggi, calcoli).

// ===== 1. PERCORSO DI EMERGENZA =====

// Crea l'elenco dei passaggi. Con "spuntabili" ogni passaggio ha la casella "Fatto".
function creaFlusso(passi, spuntabili) {
  const elenco = crea("ol", "", "flusso");           // elenco ordinato
  passi.forEach((p) => {                             // per ogni passaggio
    const li = crea("li", "", p.urgente ? "passo urgente" : "passo"); // rosso se urgente
    li.append(crea("h2", p.titolo));                 // il titolo
    if (p.punti) li.append(p.spunte ? creaSpunte(p.punti) : creaElenco(p.punti)); // le cose da fare, con una casella per ognuna se serve
    const rami = crea("div", "", "rami");            // contenitore delle alternative
    (p.rami || []).forEach((r) => {                  // le alternative, se ci sono
      const ramo = crea("div", "", "ramo");          // un riquadro per ognuna
      ramo.append(crea("strong", r.se), r.allora);   // condizione e azione
      rami.append(ramo);                             // la aggiunge alle altre
    });
    if (rami.children.length > 0) li.append(rami);   // le mette nel passaggio, se ce ne sono
    if (p.schede) li.append(creaCollegamenti(p.schede)); // collegamenti ad altre schede (vedi app.js)
    if (p.titolo.startsWith("Chi chiamare")) li.append(creaChiamate((p.punti || []).join(" "))); // numeri di telefono (vedi app.js)
    if (spuntabili && !p.spunte) {                   // casella "Fatto", se i punti non hanno già la loro
      const label = crea("label", "", "fatto");      // l'etichetta
      const casella = crea("input");                 // la casella
      casella.type = "checkbox";                     // si può spuntare
      casella.addEventListener("change", () => li.classList.toggle("completato", casella.checked)); // attenua il passaggio
      label.append(casella, "Fatto");                // casella e testo
      li.append(label);                              // la aggiunge
    }
    elenco.append(li);                               // aggiunge il passaggio
  });
  return elenco;                                     // restituisce il percorso
}

// Crea un elenco con una casella per ogni punto. Le spunte non vengono salvate.
function creaSpunte(punti) {
  const elenco = crea("ul", "", "spunte");           // l'elenco
  punti.forEach((testo) => {                         // per ogni punto
    const li = crea("li");                           // la riga
    const label = crea("label");                     // l'etichetta: si può toccare anche il testo
    const casella = crea("input");                   // la casella
    casella.type = "checkbox";                       // si può spuntare
    label.append(casella, crea("span", testo));      // casella e testo
    li.append(label);                                // la mette nella riga
    elenco.append(li);                               // aggiunge la riga
  });
  return elenco;                                     // restituisce l'elenco
}


// ===== 2. REGOLA CON DOMANDE SÌ / NO =====

let numeroGruppi = 0; // serve a dare un nome diverso a ogni domanda

// Crea una domanda con i suoi pulsanti. Se non indichi le opzioni, sono Sì e No.
function creaDomanda(testo, alCambio, opzioni = ["Sì", "No"]) {
  const nome = "domanda-" + (numeroGruppi += 1);     // nome unico: collega tra loro Sì e No
  const gruppo = crea("div", "", "domanda");         // contenitore
  gruppo.setAttribute("role", "radiogroup");         // spiega ai lettori di schermo che è una scelta
  const etichetta = crea("span", testo);             // il testo della domanda
  etichetta.id = nome;                               // serve per collegarla al gruppo
  gruppo.setAttribute("aria-labelledby", nome);      // la collega
  const risposte = crea("div", "", "risposte");      // contenitore dei pulsanti
  opzioni.forEach((r) => {                           // per ogni risposta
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


// ===== 4. PARTI IN COMUNE AI CALCOLI SUL PESO =====

// Scrive un numero all'italiana: 11.2 diventa "11,2".
const scriviNumero = (n) => n.toLocaleString("it-IT", { maximumFractionDigits: 1 });

// Crea un campo per scrivere il peso.
function creaCampoPeso() {
  const campo = crea("input");                       // il campo
  campo.type = "text";                               // testo: così accetta anche la virgola
  campo.inputMode = "decimal";                       // sul telefono apre la tastiera numerica
  campo.autocomplete = "off";                        // nessun suggerimento
  return campo;                                      // lo restituisce
}

// Crea un'etichetta con dentro il suo campo.
function creaEtichetta(testo, campo) {
  const etichetta = crea("label", testo);            // il testo
  etichetta.append(campo);                           // il campo
  return etichetta;                                  // la restituisce
}

// Controlla il peso. Restituisce [peso, errore]: uno dei due è vuoto.
function controllaPeso(testo, minimo, massimo) {
  if (testo.trim() === "") return [null, ""];        // campo ancora vuoto
  const peso = leggiNumero(testo);                   // legge il numero
  if (Number.isNaN(peso)) return [null, "Scrivi il peso in kg con un solo numero: per esempio 70 oppure 12,5."]; // non è un numero
  if (peso < minimo || peso > massimo) {             // blocco di sicurezza
    return [null, "Peso fuori intervallo: ricontrolla. Il calcolo accetta da " + minimo + " a " + massimo + " kg."];
  }
  return [peso, ""];                                 // tutto bene
}

// Crea un riquadro di messaggio. Lo stato sceglie il colore.
function creaEsito(testo, stato) {
  const esito = crea("div", testo, "esito");         // il riquadro
  esito.dataset.stato = stato;                       // lo stato
  return esito;                                      // lo restituisce
}

// Crea una tabella: prima riga di intestazioni, poi le righe.
function creaTabellaDosi(intestazioni, righe) {
  const contenitore = crea("div", "", "tabella");    // se non ci sta, scorre di lato
  const tabella = crea("table", "", "dosi");         // la tabella
  const testa = crea("tr");                          // la riga delle intestazioni
  intestazioni.forEach((t) => {                      // per ogni intestazione
    const th = crea("th", t);                        // la cella
    th.scope = "col";                                // vale per la colonna
    testa.append(th);                                // la aggiunge
  });
  tabella.append(testa);                             // prima riga
  righe.forEach((celle) => {                         // per ogni riga
    const riga = crea("tr");                         // la riga
    celle.forEach((testo, i) => {                    // per ogni cella
      const cella = crea(i === 0 ? "th" : "td", testo); // la prima è un'intestazione
      if (i === 0) cella.scope = "row";              // vale per la riga
      riga.append(cella);                            // la aggiunge
    });
    tabella.append(riga);                            // aggiunge la riga
  });
  contenitore.append(tabella);                       // la mette nel contenitore
  return contenitore;                                // lo restituisce
}


// ===== 5. SCHEMA DI INSULINA =====

// Calcola lo schema. "fattore" sono le unità per kg al giorno.
// Ogni dose è arrotondata all'unità intera più vicina: la penna non dà frazioni.
function calcolaInsulina(peso, fattore, dati) {
  const totale = peso * fattore;                     // unità al giorno
  const basale = Math.round(totale * dati.quotaBasale); // la parte lenta
  const rapida = totale * (1 - dati.quotaBasale);    // la parte rapida, da dividere
  const pasti = dati.pasti.map((p) => Math.round(rapida * p.quota)); // una dose per pasto
  return { totale, basale, pasti };                  // restituisce tutto
}

// Crea il riquadro con peso, domande e schema.
function creaCalcoloInsulina(dati) {
  const riquadro = crea("section", "", "blocco strumento"); // il riquadro
  function disegna() {                               // disegna (o ridisegna) tutto
    const risposte = {};                             // le risposte date, per nome
    const peso = creaCampoPeso();                    // il campo del peso
    const campi = crea("div", "", "campi");          // contenitore del campo
    campi.append(creaEtichetta("Peso in kg", peso)); // etichetta e campo
    const risultato = crea("div");                   // spazio per il risultato
    risultato.setAttribute("aria-live", "polite");   // i lettori di schermo lo leggono quando cambia
    const mostra = (...elementi) => risultato.replaceChildren(...elementi); // sostituisce il risultato

    // Ricalcola a ogni modifica.
    function calcola() {
      if (risposte.esclusione === "Sì") return mostra(creaEsito(dati.seEsclusione, "stop")); // caso non adatto
      if (risposte.giaInsulina === "Sì") return mostra(creaEsito(dati.seGiaInsulina, "stop")); // si parte dalla dose di casa
      const [kg, errore] = controllaPeso(peso.value, dati.pesoMinimo, dati.pesoMassimo); // controlla il peso
      if (errore) return mostra(creaEsito(errore, "stop")); // peso sbagliato
      if (kg === null || dati.domande.some((d) => !risposte[d.nome])) { // manca qualcosa
        return mostra(creaEsito("Scrivi il peso e rispondi a tutte le domande: lo schema compare qui.", ""));
      }
      const fattori = risposte.prudenza === "Sì" ? dati.fattoriPrudenti : [dati.fattore]; // dose ridotta o normale
      const mangia = risposte.mangia === "Sì";       // può ricevere l'insulina dei pasti?
      const schemi = fattori.map((f) => calcolaInsulina(kg, f, dati)); // uno schema per fattore
      const intestazioni = ["Quando", "Insulina", ...fattori.map((f) => (fattori.length > 1 ? "Con " + scriviNumero(f) + " UI/kg" : "Dose"))];
      const righe = [["Ore " + dati.oraBasale, dati.nomeBasale, ...schemi.map((s) => s.basale + " UI")]]; // la basale
      dati.pasti.forEach((p, i) => righe.push(["Ore " + p.ora + ", " + p.pasto, dati.nomeRapida, // una riga per pasto
        ...schemi.map((s) => (mangia ? s.pasti[i] + " UI" : "Non dare"))])); // la dose, o il blocco se non mangia
      const conto = fattori.map((f, i) => scriviNumero(kg) + " kg × " + scriviNumero(f) + " = " + scriviNumero(schemi[i].totale) + " UI al giorno"); // il calcolo, per ricontrollarlo
      const avvisi = [                               // cosa ricordare
        ...(fattori.length > 1 ? [dati.notaPrudenza] : []), // perché due colonne
        ...(mangia ? [] : [dati.notaDigiuno]),       // perché niente insulina ai pasti
        ...dati.note,                                // note sempre valide
      ];
      return mostra(creaEsito(conto.join("; "), "no"), creaTabellaDosi(intestazioni, righe), creaElenco(avvisi)); // mostra tutto
    }

    const domande = dati.domande.map((d) =>          // crea le domande
      creaDomanda(d.testo, (r) => { risposte[d.nome] = r; calcola(); })); // e registra le risposte
    peso.addEventListener("input", calcola);         // ricalcola mentre scrivi
    const azzera = crea("button", "Azzera", "pulsante"); // per un altro paziente
    azzera.type = "button";                          // un pulsante semplice
    azzera.addEventListener("click", () => {         // al clic:
      disegna();                                     // ricomincia da capo
      riquadro.querySelector("input").focus();       // e torna al peso
    });
    riquadro.replaceChildren(crea("h2", dati.titolo), campi, ...domande, risultato, azzera); // compone il riquadro
    calcola();                                       // messaggio iniziale
  }
  disegna();                                         // primo disegno
  return riquadro;                                   // restituisce il riquadro
}


// ===== 6. DOSE PEDIATRICA PER PESO =====

// Calcola la dose in mg. Non supera mai il massimo.
function calcolaDosePediatrica(peso, farmaco) {
  const teorica = peso * farmaco.mgKg;               // peso per mg/kg
  return { teorica, dose: Math.round(Math.min(teorica, farmaco.massimo)), ridotta: teorica > farmaco.massimo }; // applica il tetto
}

// Crea il riquadro con farmaco, peso, domande e dose.
function creaDosePediatrica(dati) {
  const riquadro = crea("section", "", "blocco strumento"); // il riquadro
  function disegna() {                               // disegna (o ridisegna) tutto
    const risposte = dati.domande.map(() => undefined); // nessuna risposta all'inizio
    const menu = crea("select");                     // il menu dei farmaci
    menu.append(...dati.farmaci.map((f, i) => {      // una voce per farmaco
      const voce = crea("option", f.nome + ", " + f.mgKg + " mg/kg"); // nome e dose
      voce.value = String(i);                        // il suo numero d'ordine
      return voce;                                   // la restituisce
    }));
    const peso = creaCampoPeso();                    // il campo del peso
    const campi = crea("div", "", "campi");          // contenitore
    campi.append(creaEtichetta("Farmaco", menu), creaEtichetta("Peso in kg", peso)); // i due campi
    const risultato = crea("div");                   // spazio per il risultato
    risultato.setAttribute("aria-live", "polite");   // i lettori di schermo lo leggono quando cambia
    const mostra = (...elementi) => risultato.replaceChildren(...elementi); // sostituisce il risultato

    // Ricalcola a ogni modifica.
    function calcola() {
      const blocco = dati.domande.findIndex((d, i) => risposte[i] === "Sì"); // c'è una controindicazione?
      if (blocco >= 0) return mostra(creaEsito(dati.domande[blocco].seSi, "stop")); // si ferma
      const [kg, errore] = controllaPeso(peso.value, dati.pesoMinimo, dati.pesoMassimo); // controlla il peso
      if (errore) return mostra(creaEsito(errore, "stop")); // peso sbagliato
      if (kg === null || risposte.includes(undefined)) { // manca qualcosa
        return mostra(creaEsito("Scegli il farmaco, scrivi il peso e rispondi alle domande: la dose compare qui.", ""));
      }
      const f = dati.farmaci[Number(menu.value)];    // il farmaco scelto
      const { teorica, dose, ridotta } = calcolaDosePediatrica(kg, f); // il calcolo
      const righe = [                                // la tabella
        ["Dose singola", dose.toLocaleString("it-IT") + " mg in vena"], // la dose
        ["Calcolo", scriviNumero(kg) + " kg × " + f.mgKg + " mg/kg = " + scriviNumero(teorica) + " mg"], // per ricontrollarlo
        ["Dose massima", f.massimo.toLocaleString("it-IT") + " mg" + (ridotta ? ": applicata, il calcolo la supera" : "")], // il tetto
        ["Quando", f.quando],                        // prima dell'incisione
        ["Ripetizione", f.ripetizione],              // se l'intervento è lungo
      ];
      if (f.mgMl) righe.push(["Diluizione", "Almeno " + Math.ceil(dose / f.mgMl) + " mL (massimo " + f.mgMl + " mg/mL)"]); // volume minimo
      if (f.mgMinuto) righe.push(["Infusione", "In almeno " + Math.max(f.minutiMinimi, Math.ceil(dose / f.mgMinuto)) + " minuti. Mai in bolo."]); // durata minima
      return mostra(creaTabellaDosi([f.nome, "Profilassi chirurgica"], righe)); // mostra la tabella
    }

    const domande = dati.domande.map((d, i) =>       // crea le domande
      creaDomanda(d.testo, (r) => { risposte[i] = r; calcola(); })); // e registra le risposte
    menu.addEventListener("change", () => {          // se cambi farmaco
      const scelto = menu.value;                     // ricorda quale
      const kg = peso.value;                         // e il peso
      disegna();                                     // ricomincia: l'allergia va richiesta di nuovo
      riquadro.querySelector("select").value = scelto; // rimette il farmaco
      riquadro.querySelector("input").value = kg;    // e il peso
      riquadro.querySelector("select").focus();      // resta sul menu
    });
    peso.addEventListener("input", calcola);         // ricalcola mentre scrivi
    const azzera = crea("button", "Azzera", "pulsante"); // per un altro paziente
    azzera.type = "button";                          // un pulsante semplice
    azzera.addEventListener("click", () => {         // al clic:
      disegna();                                     // ricomincia da capo
      riquadro.querySelector("select").focus();      // e torna al farmaco
    });
    riquadro.replaceChildren(crea("h2", dati.titolo), campi, ...domande, risultato, azzera); // compone il riquadro
    calcola();                                       // messaggio iniziale
  }
  disegna();                                         // primo disegno
  return riquadro;                                   // restituisce il riquadro
}


// ===== 7. DOMANDE GUIDATE, UNA ALLA VOLTA =====
// I dati sono un "albero": ogni nodo ha una domanda, ogni risposta porta
// a un altro nodo ("vai") oppure a un risultato ("esito").

// Crea il riquadro del risultato.
function creaRisultato(esito) {
  const parti = [creaEsito(esito.titolo, esito.stato)]; // il titolo colorato
  if (esito.azioni) {                                // cosa fare, in ordine
    const elenco = crea("ol", "", "azioni");         // elenco numerato
    esito.azioni.forEach((a) => elenco.append(crea("li", a))); // un punto per azione
    parti.push(elenco);                              // lo aggiunge
  }
  parti.push(creaChiamate([esito.titolo, ...(esito.azioni || [])].join(" "))); // i numeri da chiamare
  if (esito.schede) parti.push(creaCollegamenti(esito.schede)); // le schede da aprire
  return parti;                                      // restituisce le parti
}

// Crea il riquadro con le domande guidate.
function creaAlbero(dati) {
  const riquadro = crea("section", "", "blocco strumento albero"); // il riquadro
  let strada = [];                                   // le risposte date: [nodo, risposta]

  // Mostra il nodo o il risultato in cui ci troviamo.
  function mostra(spostaLettura) {
    let nodo = dati.nodi[dati.inizio];               // si parte dal primo nodo
    let esito = null;                                // ancora nessun risultato
    const fatte = crea("ol", "", "strada");          // riepilogo delle risposte
    strada.forEach(([domanda, opzione]) => {         // per ogni risposta data
      const riga = crea("li", domanda + " ");        // la domanda
      riga.append(crea("strong", opzione.testo));    // la risposta
      fatte.append(riga);                            // la aggiunge
      if (opzione.esito) esito = dati.esiti[opzione.esito]; // è un risultato
      else nodo = dati.nodi[opzione.vai];            // oppure il nodo successivo
    });

    const parti = [];                                // gli elementi da mostrare
    if (strada.length > 0) parti.push(fatte);        // prima il riepilogo
    if (esito) {                                     // se siamo arrivati in fondo
      parti.push(...creaRisultato(esito));           // il risultato
    } else {                                         // altrimenti la domanda
      parti.push(crea("h2", nodo.domanda));          // il testo
      if (nodo.elenco) parti.push(creaElenco(nodo.elenco)); // le voci da controllare
      const scelte = crea("div", "", "scelte");      // i pulsanti grandi
      nodo.opzioni.forEach((o) => {                  // per ogni risposta possibile
        const pulsante = crea("button", o.testo, "scelta"); // il pulsante
        pulsante.type = "button";                    // un pulsante semplice
        pulsante.addEventListener("click", () => {   // al clic:
          strada.push([nodo.domanda, o]);            // ricorda la risposta
          mostra(true);                              // e va avanti
        });
        scelte.append(pulsante);                     // lo aggiunge
      });
      parti.push(scelte);                            // i pulsanti
    }

    if (strada.length > 0) {                         // se hai già risposto a qualcosa
      const comandi = crea("div", "", "comandi");    // i comandi in fondo
      const indietro = crea("button", "Torna indietro", "pulsante chiaro"); // corregge l'ultima risposta
      indietro.type = "button";
      indietro.addEventListener("click", () => { strada.pop(); mostra(true); }); // toglie l'ultima
      const daCapo = crea("button", "Ricomincia", "pulsante chiaro"); // riparte
      daCapo.type = "button";
      daCapo.addEventListener("click", () => { strada = []; mostra(true); }); // le toglie tutte
      comandi.append(indietro, daCapo);              // li mette insieme
      parti.push(comandi);                           // li aggiunge
    }
    riquadro.replaceChildren(...parti);              // sostituisce il contenuto
    if (spostaLettura) {                             // dopo un clic
      const punto = riquadro.querySelector("h2, .esito"); // la nuova domanda o il risultato
      punto.tabIndex = -1;                           // permette di spostarci la lettura
      punto.focus({ preventScroll: true });          // i lettori di schermo la leggono
      const alto = riquadro.getBoundingClientRect().top; // dove si trova il riquadro
      if (alto < 0) window.scrollBy(0, alto - 16);   // se è uscito dallo schermo, torna su
    }
  }
  mostra(false);                                     // prima domanda
  return riquadro;                                   // restituisce il riquadro
}


// ===== 8. PUNTEGGI =====

// Somma i punti e sceglie il risultato. "scelte" contiene l'opzione scelta per ogni voce.
function calcolaPunteggio(dati, scelte) {
  const totale = scelte.reduce((somma, o) => somma + o.punti, 0); // la somma
  const rosso = dati.rosso && scelte.some((o) => o.punti === 3); // una voce da sola vale 3 punti?
  const fascia = dati.esiti.find((e) => totale <= e.fino); // la prima fascia che contiene il totale
  const usaRosso = rosso && totale < dati.rosso.finoA; // con totale basso conta la voce rossa
  return { totale, esito: usaRosso ? dati.rosso : fascia }; // totale e risultato
}

// Crea il riquadro di un punteggio.
function creaPunteggio(dati) {
  const riquadro = crea("section", "", "blocco strumento"); // il riquadro
  function disegna() {                               // disegna (o ridisegna) tutto
    const scelte = dati.voci.map(() => null);        // nessuna risposta all'inizio
    const errori = dati.voci.map(() => "");          // numeri scritti male, se ce ne sono
    let escluso;                                     // risposta alla domanda iniziale, se c'è
    const risultato = crea("div");                   // spazio per il risultato
    risultato.setAttribute("aria-live", "polite");   // letto quando cambia
    let testoCopia = "";                             // il testo da copiare
    const copia = creaCopia(() => testoCopia);       // il pulsante per copiare (calcoli.js)
    const mostra = (...elementi) => risultato.replaceChildren(...elementi); // sostituisce il risultato

    // Ricalcola a ogni risposta.
    function calcola() {
      copia.hidden = true;                           // niente da copiare finché non c'è il totale
      if (escluso === "Sì") return mostra(creaEsito(dati.esclusione.seSi, "stop")); // punteggio non adatto
      const errore = errori.find((e) => e);          // il primo numero sbagliato
      if (errore) return mostra(creaEsito(errore, "")); // lo dice, senza calcolare
      const mancano = scelte.filter((s) => s === null).length + (dati.esclusione && !escluso ? 1 : 0); // risposte che mancano
      if (mancano > 0) return mostra(creaEsito(mancano === 1 ? "Manca 1 risposta." : "Mancano " + mancano + " risposte.", "")); // lo dice
      const { totale, esito } = calcolaPunteggio(dati, scelte); // il calcolo
      const dettagli = dati.voci.map((v, i) => v.nome.replace(/\?$/, "") + ": " + (scelte[i].testo || scriviNumero(scelte[i].punti))); // ogni risposta su una riga
      testoCopia = [dati.nome + " " + scriviNumero(totale) + ": " + esito.titolo, ...dettagli].join("\n"); // totale e risposte
      copia.hidden = false;                          // ora si può copiare
      return mostra(...creaRisultato({ ...esito, titolo: dati.nome + " " + scriviNumero(totale) + ": " + esito.titolo })); // totale e cosa fare
    }

    // Una voce che chiede un numero da scrivere, per esempio i kg di forza.
    function creaNumero(v, i) {
      const campo = creaCampoPeso();                 // un campo numerico, accetta la virgola
      campo.addEventListener("input", () => {        // mentre scrivi
        const vuoto = campo.value.trim() === "";     // non c'è ancora niente?
        const n = leggiNumero(campo.value);          // il numero scritto
        const valido = !vuoto && n >= v.numero.minimo && n <= v.numero.massimo; // nell'intervallo giusto?
        const punti = v.numero.perUnita ? Math.min(v.numero.tetto, Math.round(n * v.numero.perUnita)) : n; // trasforma in punti, se serve
        errori[i] = vuoto || valido ? "" : v.numero.errore; // messaggio di errore
        scelte[i] = valido ? { punti } : null;       // ricorda i punti
        calcola();                                   // e ricalcola
      });
      const campi = crea("div", "", "campi");        // contenitore
      campi.append(creaEtichetta(v.nome, campo));    // etichetta e campo
      return campi;                                  // lo restituisce
    }

    const domande = dati.voci.flatMap((v, i) => {    // crea le voci
      const titolo = v.gruppo ? [crea("h3", v.gruppo, "gruppo-voci")] : []; // titolo del gruppo, se comincia qui
      if (v.numero) return [...titolo, creaNumero(v, i)]; // un numero da scrivere
      const opzioni = v.opzioni || [{ testo: "Sì", punti: v.punti }, { testo: "No", punti: 0 }]; // Sì e No, se non indicato
      return [...titolo, creaDomanda(v.nome, (r) => { // la domanda
        scelte[i] = opzioni.find((o) => o.testo === r); // ricorda l'opzione scelta
        calcola();                                   // e ricalcola
      }, opzioni.map((o) => o.testo))];
    });
    if (dati.esclusione) domande.unshift(creaDomanda(dati.esclusione.testo, (r) => { escluso = r; calcola(); })); // la domanda iniziale
    const azzera = crea("button", "Azzera", "pulsante"); // per un altro paziente
    azzera.type = "button";                          // un pulsante semplice
    azzera.addEventListener("click", () => { disegna(); riquadro.querySelector("input").focus(); }); // ricomincia
    const comandi = crea("div", "", "comandi");      // i pulsanti
    comandi.append(azzera, copia);                   // insieme
    riquadro.replaceChildren(crea("h2", dati.titolo), ...domande, risultato, comandi); // compone il riquadro
    calcola();                                       // messaggio iniziale
  }
  disegna();                                         // primo disegno
  return riquadro;                                   // restituisce il riquadro
}


// ===== 9. ESAMI DEL SANGUE =====

// Trova la fascia di un valore già espresso in mmol/L.
const trovaFascia = (esame, valore) => esame.fasce.find((f) => f.sotto === undefined || valore < f.sotto);

// Crea il riquadro che interpreta un esame.
function creaEsami(dati) {
  const riquadro = crea("section", "", "blocco strumento"); // il riquadro
  const opzione = (testo, valore) => {               // crea una voce di menu
    const voce = crea("option", testo);              // il testo
    voce.value = valore;                             // il valore
    return voce;
  };
  const menuEsame = crea("select");                  // menu degli esami
  menuEsame.append(opzione("Scegli l'esame", ""), ...dati.esami.map((e, i) => opzione(e.nome, String(i)))); // le voci
  const menuUnita = crea("select");                  // menu delle unità di misura
  const valore = creaCampoPeso();                    // campo del valore
  const albumina = creaCampoPeso();                  // campo dell'albumina, solo per il calcio
  const etichettaAlbumina = creaEtichetta("Albumina in g/dL (vuoto se il calcio è già corretto)", albumina); // la sua etichetta
  const campi = crea("div", "", "campi");            // contenitore
  campi.append(creaEtichetta("Esame", menuEsame), creaEtichetta("Valore", valore), creaEtichetta("Unità scritta sul referto", menuUnita), etichettaAlbumina); // i campi
  const risultato = crea("div");                     // spazio per il risultato
  risultato.setAttribute("aria-live", "polite");     // letto quando cambia
  const mostra = (...elementi) => risultato.replaceChildren(...elementi); // sostituisce il risultato

  // Riempie il menu delle unità quando cambia l'esame.
  function cambiaEsame() {
    const esame = dati.esami[menuEsame.value];       // l'esame scelto
    const unita = esame ? esame.unita : [];          // le sue unità
    menuUnita.replaceChildren(...(unita.length === 1 ? [] : [opzione("Scegli l'unità", "")]), ...unita.map((u, i) => opzione(u.nome, String(i)))); // nessuna scelta automatica se sono due
    etichettaAlbumina.hidden = !(esame && esame.albumina); // l'albumina serve solo per il calcio
    valore.value = "";                               // valore da riscrivere
    albumina.value = "";                             // anche l'albumina
    calcola();                                       // aggiorna
  }

  // Ricalcola a ogni modifica.
  function calcola() {
    const esame = dati.esami[menuEsame.value];       // l'esame scelto
    const unita = esame && menuUnita.value !== "" ? esame.unita[Number(menuUnita.value)] : null; // l'unità scelta
    if (!esame || !unita || valore.value.trim() === "") return mostra(creaEsito("Scegli l'esame, scrivi il valore e scegli l'unità del referto.", "")); // manca qualcosa
    const letto = leggiNumero(valore.value);         // legge il numero
    if (Number.isNaN(letto)) return mostra(creaEsito("Scrivi solo un numero, per esempio 3,2.", "stop")); // non è un numero
    let mmol = letto / unita.perMmol;                // lo porta in mmol/L
    let nota = "";                                   // spiegazione della correzione
    if (mmol < esame.minimo || mmol > esame.massimo) return mostra(creaEsito("Valore impossibile con questa unità: ricontrolla il numero e l'unità sul referto.", "stop")); // blocco di sicurezza
    if (esame.albumina && albumina.value.trim() !== "") { // calcio da correggere
      const alb = leggiNumero(albumina.value);       // legge l'albumina
      if (Number.isNaN(alb) || alb < 1 || alb > 6) return mostra(creaEsito("Albumina fuori intervallo: scrivila in g/dL, per esempio 3,2.", "stop")); // blocco di sicurezza
      mmol += 0.2 * (4 - alb);                       // 0,2 mmol/L per ogni g/dL sotto 4
      nota = "Calcio corretto per l'albumina: " + mmol.toLocaleString("it-IT", { maximumFractionDigits: 2 }) + " mmol/L. "; // lo scrive
    }
    const fascia = trovaFascia(esame, Math.round(mmol * 100) / 100); // trova la fascia
    return mostra(...creaRisultato({ ...fascia, titolo: nota + fascia.titolo })); // la mostra
  }

  menuEsame.addEventListener("change", cambiaEsame); // cambia esame
  [menuUnita, valore, albumina].forEach((c) => c.addEventListener("input", calcola)); // ricalcola
  riquadro.append(crea("h2", dati.titolo), campi, risultato); // compone il riquadro
  cambiaEsame();                                     // stato iniziale
  return riquadro;                                   // restituisce il riquadro
}


// ===== 10. ESAME OBIETTIVO DA COPIARE IN CARTELLA =====
// Le voci che si ripetono in tutte le lesioni di un arto o della colonna.
// Ogni voce ha un nome e le risposte possibili: la prima è quella normale.
const ESAME_BASE = {
  superiore: [
    ["Lato", ["destro", "sinistro"]],
    ["Cute", ["integra", "escoriata", "ferita che può comunicare con la frattura", "tesa o a rischio"]],
    ["Polso radiale", ["presente", "ridotto rispetto all'altro lato", "assente"]],
    ["Riempimento capillare delle dita", ["sotto 2 secondi", "rallentato"]],
    ["Nervo radiale: estende polso e pollice, sente il dorso del primo spazio", ["integro", "deficit di forza", "deficit di sensibilità", "deficit completo"]],
    ["Nervo mediano: oppone il pollice, sente il polpastrello dell'indice", ["integro", "deficit di forza", "deficit di sensibilità", "deficit completo"]],
    ["Interosseo anteriore: fa il segno OK", ["integro", "deficit"]],
    ["Nervo ulnare: allarga e incrocia le dita, sente il mignolo", ["integro", "deficit di forza", "deficit di sensibilità", "deficit completo"]],
    ["Compartimenti", ["morbidi", "tesi", "dolore allo stiramento passivo delle dita"]],
  ],
  inferiore: [
    ["Lato", ["destro", "sinistro"]],
    ["Cute", ["integra", "escoriata", "ferita che può comunicare con la frattura", "tesa o a rischio", "flittene"]],
    ["Polso pedidio", ["presente", "ridotto rispetto all'altro lato", "assente"]],
    ["Polso tibiale posteriore", ["presente", "ridotto rispetto all'altro lato", "assente"]],
    ["Riempimento capillare delle dita", ["sotto 2 secondi", "rallentato"]],
    ["Peroneo profondo: solleva l'alluce, sente il primo spazio", ["integro", "deficit di forza", "deficit di sensibilità", "deficit completo"]],
    ["Peroneo superficiale: porta il piede in fuori, sente il dorso", ["integro", "deficit di forza", "deficit di sensibilità", "deficit completo"]],
    ["Nervo tibiale: spinge il piede in basso, sente la pianta", ["integro", "deficit di forza", "deficit di sensibilità", "deficit completo"]],
    ["Compartimenti", ["morbidi", "tesi", "dolore allo stiramento passivo delle dita"]],
  ],
  colonna: [
    ["Dolore alla pressione delle spinose", ["assente", "presente"]],
    ["Gradino o spazio tra le spinose", ["assente", "presente"]],
    ["Forza degli arti superiori", ["5/5 e simmetrica", "ridotta a destra", "ridotta a sinistra", "ridotta da entrambi i lati"]],
    ["Forza degli arti inferiori", ["5/5 e simmetrica", "ridotta a destra", "ridotta a sinistra", "ridotta da entrambi i lati"]],
    ["Sensibilità", ["conservata", "livello sensitivo", "ridotta in un territorio"]],
    ["Riflessi", ["normali e simmetrici", "ridotti", "aumentati"]],
    ["Sensibilità perineale", ["conservata", "ridotta", "assente"]],
    ["Tono dello sfintere anale", ["conservato", "ridotto", "assente"]],
    ["Minzione", ["regolare", "ritenzione", "incontinenza"]],
  ],
};

// Compone il testo del referto con le sole voci compilate.
function scriviReferto(titolo, voci, scelte) {
  const frasi = voci.map(([nome], i) => (scelte[i] ? nome.split(":")[0] + ": " + scelte[i] + "." : "")); // "Polso radiale: presente."
  const compilate = frasi.filter(Boolean);           // scarta le voci vuote
  return compilate.length > 0 ? "Esame obiettivo, " + titolo + ". " + compilate.join(" ") : ""; // testo finale
}

// Crea il riquadro con le voci da compilare e il testo da copiare.
function creaReferto(dati, titolo) {
  const riquadro = crea("section", "", "blocco strumento"); // il riquadro
  const voci = [...ESAME_BASE[dati.base], ...(dati.voci || [])]; // voci comuni più quelle della lesione
  function disegna() {                               // disegna (o ridisegna) tutto
    const scelte = voci.map(() => "");               // nessuna risposta all'inizio: niente è dato per normale
    const mancanti = crea("p", "", "introduzione");  // quante voci mancano
    mancanti.setAttribute("role", "status");         // letto quando cambia
    const testo = crea("textarea");                  // il testo del referto, che si può correggere
    testo.rows = 6;                                  // altezza
    const etichetta = creaEtichetta("Testo per la cartella: rileggilo e correggilo prima di usarlo", testo); // la sua etichetta
    etichetta.className = "testo-referto";           // per lo stile
    const aggiorna = () => {                         // a ogni risposta
      testo.value = scriviReferto(titolo, voci, scelte); // riscrive il testo
      const n = scelte.filter((s) => !s).length;     // voci ancora vuote
      mancanti.textContent = n === 0 ? "Esame completo." : n === 1 ? "Manca 1 voce: non comparirà nel testo." : "Mancano " + n + " voci: non compariranno nel testo."; // lo dice
    };
    const domande = voci.map(([nome, opzioni], i) => creaDomanda(nome, (r) => { scelte[i] = r; aggiorna(); }, opzioni)); // una domanda per voce
    const copia = crea("button", "Copia il testo", "pulsante"); // il pulsante per copiare
    copia.type = "button";                           // un pulsante semplice
    copia.addEventListener("click", async () => {    // al clic:
      try {                                          // prova a copiare
        await navigator.clipboard.writeText(testo.value); // negli appunti
        copia.textContent = "Copiato";               // conferma
      } catch (errore) {                             // se il browser non lo permette
        testo.select();                              // seleziona il testo
        copia.textContent = "Premi Ctrl + C";        // e spiega come copiare
      }
      setTimeout(() => { copia.textContent = "Copia il testo"; }, 2500); // dopo poco torna come prima
    });
    const azzera = crea("button", "Azzera", "pulsante chiaro"); // per un altro paziente
    azzera.type = "button";                          // un pulsante semplice
    azzera.addEventListener("click", () => { disegna(); riquadro.querySelector("input").focus(); }); // ricomincia
    const comandi = crea("div", "", "comandi");      // i pulsanti
    comandi.append(copia, azzera);                   // insieme
    const dettagli = crea("details");                // parte che si apre e si chiude
    dettagli.open = Boolean(dati.aperto);            // di norma chiusa, per non allungare la scheda
    dettagli.append(crea("summary", "Esame obiettivo da compilare"), ...domande, mancanti, etichetta, comandi); // compone
    riquadro.replaceChildren(dettagli);              // la mostra
    aggiorna();                                      // testo iniziale
  }
  disegna();                                         // primo disegno
  dati = { ...dati, aperto: true };                  // dopo "Azzera" resta aperta
  return riquadro;                                   // restituisce il riquadro
}


// ===== 11. MANOVRE DI RIDUZIONE =====

// I colori dei disegni: classe usata nello stile e nome da mostrare.
const COLORI_MANOVRE = [["tu", "Tu"], ["aiuto", "Aiuto"], ["movimento", "Movimento"]];
const COLORI_TEST = [["tu", "Le tue mani"], ["movimento", "Tu spingi o muovi"], ["paziente", "Il paziente muove"], ["dove", "Dove guardare o premere"], ["dentro", "Spingi lontano da chi guarda"]];
const COLORI_ACCESSI = [["taglio", "Incisione e strada"], ["nervo", "Nervo"], ["arteria", "Arteria"], ["vena", "Vena"]];

// Crea i disegni schematici, con il significato dei colori. "cartella" è dentro "immagini".
function creaDisegni(disegni, cartella = "manovre", legenda = COLORI_MANOVRE) {
  const griglia = crea("div", "", cartella === "accessi" ? "disegni ampi" : "disegni"); // uno accanto all'altro, se c'è spazio
  disegni.forEach((d, i) => {                        // per ogni disegno
    const figura = crea("figure");                   // disegno e didascalia
    const immagine = crea("img");                    // il disegno
    immagine.src = "immagini/" + cartella + "/" + d.file; // dove si trova
    immagine.alt = d.descrizione;                    // descrizione per chi non può vederlo
    immagine.width = 480;                            // misure originali: evitano salti...
    immagine.height = 360;                           // ...mentre la pagina si carica
    immagine.loading = "lazy";                       // lo carica solo quando serve
    const ingrandisci = crea("a");                   // un clic apre il disegno a tutta pagina
    ingrandisci.href = immagine.src;                 // lo stesso file
    ingrandisci.target = "_blank";                   // in una nuova scheda del browser
    ingrandisci.rel = "noopener";                    // misura di sicurezza
    ingrandisci.append(immagine);                    // il disegno è il collegamento
    figura.append(ingrandisci, crea("figcaption", (disegni.length > 1 ? i + 1 + ". " : "") + d.didascalia)); // numero se sono più di uno
    griglia.append(figura);                          // lo aggiunge
  });
  const colori = crea("p", "", "colori");            // la legenda
  legenda.forEach(([classe, nome]) => {              // per ogni colore
    colori.append(crea("span", nome, classe));       // pallino e nome
  });
  colori.append(" Disegni schematici, non in proporzione. Clicca per ingrandire."); // avvertenza
  return [griglia, colori];                          // restituisce disegni e legenda
}

// Crea i disegni dei tipi di frattura, divisi in gruppi. Il rosso è la rima di frattura.
function creaTipi(gruppi) {
  const blocco = creaBlocco(crea("h2", "Tipi di frattura")); // il riquadro con il titolo
  blocco.id = "tipi";                                // il nome serve al pulsante in alto
  gruppi.forEach((gruppo) => {                       // per ogni gruppo, per esempio "Garden"
    const griglia = crea("div", "", "disegni piccoli"); // disegni uno accanto all'altro
    gruppo.disegni.forEach((d) => {                  // per ogni tipo
      const figura = crea("figure");                 // disegno e didascalia
      const immagine = crea("img");                  // il disegno
      immagine.src = "immagini/fratture/" + d.file;  // dove si trova
      immagine.alt = "";                             // la didascalia dice già tutto
      immagine.width = 360;                          // misure originali: evitano salti...
      immagine.height = 360;                         // ...mentre la pagina si carica
      immagine.loading = "lazy";                     // lo carica solo quando serve
      const testo = crea("figcaption");              // la didascalia
      testo.append(crea("strong", d.nome));          // il nome in grassetto
      if (d.testo) testo.append(crea("span", d.testo)); // sotto, la spiegazione
      const ingrandisci = crea("a");                 // un clic apre il disegno a tutta pagina
      ingrandisci.href = immagine.src;               // lo stesso file
      ingrandisci.target = "_blank";                 // in una nuova scheda del browser
      ingrandisci.rel = "noopener";                  // misura di sicurezza
      ingrandisci.setAttribute("aria-label", "Ingrandisci: " + d.nome); // per chi usa la voce
      ingrandisci.append(immagine);                  // il disegno è il collegamento
      figura.append(ingrandisci, testo);             // compone
      griglia.append(figura);                        // lo aggiunge
    });
    blocco.append(crea("h3", gruppo.titolo), griglia); // titolo del gruppo e disegni
  });
  const colori = crea("p", "", "colori");            // la legenda
  colori.append(crea("span", "Frattura o legamento rotto", "rottura"), crea("span", "Legamento", "legamento"), " Disegni schematici, non in proporzione. Clicca per ingrandire."); // colori e avvertenza
  blocco.append(colori);                             // in fondo
  return blocco;                                     // restituisce il riquadro
}

// Crea il riquadro di una manovra: quando usarla, posizione, passi e attenzioni.
function creaManovra(m) {
  const riquadro = crea("section", "", "blocco manovra"); // il riquadro
  riquadro.append(crea("h2", m.nome));               // il nome
  if (m.quando) riquadro.append(crea("p", m.quando, "introduzione")); // quando sceglierla
  if (m.posizione) riquadro.append(creaCriteri(m.posizione.map(([nome, testo]) => ({ nome, testo })))); // chi sta dove
  if (m.disegni) riquadro.append(...creaDisegni(m.disegni)); // i disegni, prima dei passi
  const passi = crea("ol", "", "azioni");            // i passi numerati
  m.passi.forEach((p) => passi.append(crea("li", p))); // uno per riga
  riquadro.append(passi);                            // li aggiunge
  if (m.attenzione) riquadro.append(creaEsito(m.attenzione, "stop")); // il riquadro giallo
  return riquadro;                                   // restituisce il riquadro
}


// ===== 12. FUNZIONE RENALE =====

// Formula di Cockcroft-Gault: clearance della creatinina in mL al minuto.
function calcolaClearance(eta, peso, creatinina, donna) {
  return ((140 - eta) * peso) / (72 * creatinina) * (donna ? 0.85 : 1); // nella donna si riduce del 15%
}

// Crea il riquadro che calcola la clearance.
function creaClearance(dati) {
  const riquadro = crea("section", "", "blocco strumento"); // il riquadro
  function disegna() {                               // disegna (o ridisegna) tutto
    let sesso;                                       // nessuna risposta all'inizio
    const eta = creaCampoPeso();                     // tre campi numerici uguali
    const peso = creaCampoPeso();
    const creatinina = creaCampoPeso();
    const campi = crea("div", "", "campi");          // contenitore
    campi.append(creaEtichetta("Età in anni", eta), creaEtichetta("Peso in kg", peso), creaEtichetta("Creatinina in mg/dL", creatinina)); // i campi
    const risultato = crea("div");                   // spazio per il risultato
    risultato.setAttribute("aria-live", "polite");   // letto quando cambia
    const mostra = (...elementi) => risultato.replaceChildren(...elementi); // sostituisce il risultato

    // Ricalcola a ogni modifica.
    function calcola() {
      const limiti = [                               // campo, minimo, massimo e messaggio se è sbagliato
        [eta, 18, 110, "Età fuori intervallo: il calcolo vale da 18 a 110 anni."],
        [peso, 30, 200, "Peso fuori intervallo: ricontrolla. Il calcolo accetta da 30 a 200 kg."],
        [creatinina, 0.2, 15, "Creatinina fuori intervallo: serve in mg/dL, per esempio 1,2. Se il referto è in µmol/L, dividi per 88,4."],
      ];
      for (const [campo, minimo, massimo, errore] of limiti) { // controlla i campi già scritti
        const n = leggiNumero(campo.value);          // legge il numero
        if (campo.value.trim() !== "" && !(n >= minimo && n <= massimo)) return mostra(creaEsito(errore, "stop")); // blocco di sicurezza
      }
      if (!sesso || limiti.some(([campo]) => campo.value.trim() === "")) { // manca qualcosa
        return mostra(creaEsito("Completa tutti i campi: il risultato compare qui.", "")); // lo dice
      }
      const valore = calcolaClearance(leggiNumero(eta.value), leggiNumero(peso.value), leggiNumero(creatinina.value), sesso === "Donna"); // il calcolo
      const testo = "Clearance circa " + Math.floor(valore) + " mL/min: "; // arrotonda per difetto, per prudenza
      if (valore < 30) return mostra(...creaRisultato({ stato: "si", titolo: testo + "molto ridotta", azioni: ["Eparina e anticoagulanti orali: la dose va cambiata, o il farmaco evitato. Controlla la scheda tecnica.", "Nella frattura di femore aspetta di più dopo l'ultimo anticoagulante orale.", "Se è un valore nuovo, chiama l'internista."], schede: ["anticoagulanti-femore"] })); // sotto 30
      if (valore < 60) return mostra(...creaRisultato({ stato: "stop", titolo: testo + "ridotta", azioni: ["Controlla la dose di ogni farmaco eliminato dal rene.", "Evita i FANS. Fallo bere, o dai liquidi."] })); // da 30 a 59
      return mostra(...creaRisultato({ stato: "no", titolo: testo + "non ridotta in modo importante", azioni: ["Di solito non servono correzioni della dose. Controlla la scheda tecnica."] })); // 60 o più
    }

    [eta, peso, creatinina].forEach((campo) => campo.addEventListener("input", calcola)); // quando scrivi
    const domanda = creaDomanda("Sesso", (r) => { sesso = r; calcola(); }, ["Donna", "Uomo"]); // il sesso
    const azzera = crea("button", "Azzera", "pulsante"); // per un altro paziente
    azzera.type = "button";                          // un pulsante semplice
    azzera.addEventListener("click", () => { disegna(); riquadro.querySelector("input").focus(); }); // ricomincia
    riquadro.replaceChildren(crea("h2", dati.titolo), campi, domanda, risultato, azzera); // compone il riquadro
    calcola();                                       // messaggio iniziale
  }
  disegna();                                         // primo disegno
  return riquadro;                                   // restituisce il riquadro
}


// ===== 13. LACCIO PNEUMATICO =====

// Quanti mmHg aggiungere alla pressione sistolica: minimo e massimo (standard inglese BOAST, 2021).
const MARGINI_LACCIO = { bambino: [50, 100], Braccio: [50, 100], Gamba: [70, 130] };

// Somma dei minuti a un'ora scritta come "09:30" e restituisce l'ora nello stesso modo.
function sommaMinuti(ora, minuti) {
  const [h, m] = ora.split(":").map(Number);         // ore e minuti
  const totale = (h * 60 + m + minuti) % 1440;       // dopo mezzanotte ricomincia da zero
  return String(Math.floor(totale / 60)).padStart(2, "0") + ":" + String(totale % 60).padStart(2, "0"); // sempre due cifre
}

// Crea il riquadro che calcola la pressione e il tempo del laccio.
function creaLaccio(dati) {
  const riquadro = crea("section", "", "blocco strumento"); // il riquadro
  function disegna() {                               // disegna (o ridisegna) tutto
    let eta, arto;                                   // nessuna risposta all'inizio
    const sistolica = creaCampoPeso();               // la pressione del paziente
    const ora = crea("input");                       // l'ora in cui lo gonfi
    ora.type = "time";                               // il browser mostra un orologio
    const campi = crea("div", "", "campi");          // contenitore
    campi.append(creaEtichetta("Pressione sistolica, in mmHg", sistolica), creaEtichetta("Ora in cui lo gonfi (facoltativa)", ora)); // i campi
    const pressione = crea("div");                   // spazio per la pressione
    const tempo = crea("div");                       // spazio per il tempo
    pressione.setAttribute("aria-live", "polite");   // letti quando cambiano
    tempo.setAttribute("aria-live", "polite");

    // Ricalcola a ogni modifica.
    function calcola() {
      const n = leggiNumero(sistolica.value);        // legge la pressione
      if (sistolica.value.trim() !== "" && !(n >= 60 && n <= 220)) { // valore improbabile
        pressione.replaceChildren(creaEsito("Pressione fuori intervallo: il calcolo accetta da 60 a 220 mmHg. Ricontrolla.", "stop")); // blocco di sicurezza
      } else if (!eta || !arto || sistolica.value.trim() === "") { // manca qualcosa
        pressione.replaceChildren(creaEsito("Rispondi e scrivi la pressione: il risultato compare qui.", "")); // lo dice
      } else {                                       // c'è tutto
        const [minimo, massimo] = MARGINI_LACCIO[eta === "Sotto i 16 anni" ? "bambino" : arto]; // il margine giusto
        pressione.replaceChildren(...creaRisultato({ stato: "no", titolo: "Gonfia tra " + Math.round(n + minimo) + " e " + Math.round(n + massimo) + " mmHg", azioni: ["Parti dal valore più basso che ferma il sangue.", "Se la pressione del paziente cambia molto, ricalcola."] })); // il risultato
      }
      tempo.replaceChildren(...(ora.value === "" ? [] : creaRisultato({ stato: "stop", titolo: "Sgonfia entro le " + sommaMinuti(ora.value, 120), azioni: ["Sono 120 minuti. Oltre, decidi se il beneficio vale il rischio.", "Dopo le " + sommaMinuti(ora.value, 150) + " (150 minuti) è raramente giustificato.", "Imposta un allarme: questa pagina non suona."] }))); // gli orari
    }

    sistolica.addEventListener("input", calcola);    // quando scrivi
    ora.addEventListener("input", calcola);          // quando cambi l'ora
    const domande = [                                // le due domande
      creaDomanda("Quanti anni ha?", (r) => { eta = r; calcola(); }, ["Sotto i 16 anni", "16 anni o più"]),
      creaDomanda("Dove lo metti?", (r) => { arto = r; calcola(); }, ["Braccio", "Gamba"]),
    ];
    const azzera = crea("button", "Azzera", "pulsante"); // per un altro paziente
    azzera.type = "button";                          // un pulsante semplice
    azzera.addEventListener("click", () => { disegna(); riquadro.querySelector("input").focus(); }); // ricomincia
    riquadro.replaceChildren(crea("h2", dati.titolo), ...domande, campi, pressione, tempo, azzera); // compone il riquadro
    calcola();                                       // messaggio iniziale
  }
  disegna();                                         // primo disegno
  return riquadro;                                   // restituisce il riquadro
}

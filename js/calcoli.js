// CALCOLI CLINICI: i calcolatori in cui scrivi dei numeri e ottieni un risultato.
// I testi, i limiti e le fonti stanno nelle schede (dati/calcolatori.json).
// Qui ci sono solo il modulo da compilare e le formule.
// Usa le parti comuni di strumenti.js: creaDomanda, creaEsito, creaRisultato, leggiNumero...


// ===== 1. PARTI IN COMUNE =====

// Arrotonda verso il basso, per prudenza.
const perDifetto = (n, passo) => Math.floor(n / passo + 1e-9) * passo; // 178 con passo 10 diventa 170

// Scrive un numero all'italiana. "cifre" sono i decimali al massimo.
const italiano = (n, cifre = 1) => n.toLocaleString("it-IT", { maximumFractionDigits: cifre });

// Scrive una data: "ven 1 gen 2027".
const scriviGiorno = (d) => d.toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

// Scrive una data con l'ora: "ven 1 gen, ore 08:00".
const scriviMomento = (d) => d.toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" }) + ", ore " + d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });

// Unisce la data "2026-12-30" e l'ora "08:00" in un solo momento.
function creaMomento(giorno, ora = "00:00") {
  const [anno, mese, g] = giorno.split("-").map(Number); // le tre parti della data
  const [h, m] = ora.split(":").map(Number);         // le due parti dell'ora
  return new Date(anno, mese - 1, g, h, m);          // i mesi partono da zero
}

const piuOre = (d, ore) => new Date(d.getTime() + ore * 3600000); // aggiunge delle ore
const piuGiorni = (d, giorni) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + giorni); // aggiunge dei giorni

// Crea il pulsante che copia un testo negli appunti. "leggi" restituisce il testo.
function creaCopia(leggi) {
  const copia = crea("button", "Copia il risultato", "pulsante chiaro"); // il pulsante
  copia.type = "button";                             // un pulsante semplice
  copia.addEventListener("click", async () => {      // al clic:
    try {                                            // prova a copiare
      await navigator.clipboard.writeText(leggi());  // negli appunti
      copia.textContent = "Copiato";                 // conferma
    } catch (errore) {                               // se il browser non lo permette
      copia.textContent = "Il browser non permette di copiare"; // lo dice
    }
    setTimeout(() => { copia.textContent = "Copia il risultato"; }, 2500); // dopo poco torna come prima
  });
  return copia;                                      // lo restituisce
}


// ===== 2. LE FORMULE =====
// Ogni formula riceve i valori scritti (v), i dati della scheda (dati) e la voce scelta nel menu (voce).
// Restituisce il risultato: stato (colore), titolo, tabella facoltativa, azioni e schede da aprire.

// Trova il limite che vale per questo paziente. Può dipendere da un'altra risposta (età, dito...).
function trovaLimiti(campo, v) {
  if (campo.perAnni) {                               // il limite scende con gli anni di crescita che restano
    const anni = v[campo.perAnni.campo];             // gli anni che restano
    if (anni === undefined) return undefined;        // non ancora scritti
    const limite = campo.perAnni.massimo - campo.perAnni.passo * Math.max(0, campo.perAnni.da - anni); // toglie qualcosa per ogni anno in meno
    return [Math.max(0, limite)];                    // mai sotto zero
  }
  if (campo.per) {                                   // il limite dipende da una risposta
    const risposta = v[campo.per];                   // la risposta
    return risposta === undefined ? undefined : campo.limiti[risposta]; // il suo limite
  }
  if (campo.fasce) {                                 // il limite dipende da un altro numero, di solito l'età
    const numero = v[campo.fasceCampo || "eta"];     // il numero scritto
    return numero === undefined ? undefined : campo.fasce.find((f) => f.sotto === undefined || numero < f.sotto).limiti; // la prima fascia che lo contiene
  }
  return campo.limiti;                               // un limite fisso
}

// Giudica una misura: "dentro", "discussa" (le fonti non sono d'accordo) oppure "fuori".
function giudica(valore, limiti, stretto) {
  const oltre = (limite) => (stretto ? valore >= limite : valore > limite); // "stretto": anche il limite esatto è fuori
  if (!oltre(limiti[0])) return "dentro";            // sotto il limite più prudente
  return limiti.length > 1 && !oltre(limiti[1]) ? "discussa" : "fuori"; // tra i due limiti, oppure oltre
}

const segno = (unita) => (unita === "gradi" ? "°" : unita === "%" ? "%" : " " + unita); // nella tabella "12 gradi" diventa "12°", per stare sul telefono

const CALCOLI = {

  // Confronta le misure di una frattura con i limiti accettabili.
  limiti(v, dati, voce) {
    const righe = [];                                // le righe della tabella
    const giudizi = [];                              // un giudizio per misura
    let mancano = 0;                                 // misure non ancora scritte
    voce.campi.forEach((campo) => {                  // per ogni campo della frattura
      if (campo.fuori) {                             // una domanda: una risposta porta fuori dai limiti
        if (v[campo.id] === undefined) return void (mancano += 1); // non ha risposto
        const giudizio = campo.fuori.includes(v[campo.id]) ? "fuori" : "dentro"; // il giudizio
        giudizi.push(giudizio);                      // lo ricorda
        return void righe.push([campo.breve || campo.nome, v[campo.id] + ": " + giudizio, campo.opzioni.find((o) => !campo.fuori.includes(o))]); // la riga: risposta e risposta giusta
      }
      if (!campo.limiti && !campo.fasce && !campo.perAnni) { // età, dito: servono solo a scegliere il limite
        if (v[campo.id] === undefined) mancano += 1;
        return;
      }
      if (v[campo.id] === undefined) return void (mancano += 1); // misura da scrivere
      const limiti = trovaLimiti(campo, v);          // il limite giusto
      if (limiti === undefined) return;              // manca la risposta che lo decide: già contata
      if (limiti === null) return void righe.push([campo.breve || campo.nome, italiano(v[campo.id]) + segno(campo.unita), "non indicato: decidi tu"]); // le fonti non lo dicono
      const giudizio = giudica(v[campo.id], limiti, campo.stretto); // il giudizio
      giudizi.push(giudizio);                        // lo ricorda
      righe.push([campo.breve || campo.nome, italiano(v[campo.id]) + segno(campo.unita) + ": " + giudizio, (campo.stretto ? "meno di " : "fino a ") + limiti.map((l) => italiano(l)).join(" o ") + segno(campo.unita)]); // la riga
    });
    if (righe.length === 0) return null;             // ancora niente da dire
    const tabella = { testa: ["Misura", "La tua", "Limite"], righe }; // la tabella
    const attesa = mancano === 0 ? "" : mancano === 1 ? " Manca 1 dato." : " Mancano " + mancano + " dati."; // quanto manca
    if (giudizi.includes("fuori")) return { stato: "si", titolo: "Fuori dai limiti." + attesa, tabella, azioni: voce.seFuori, schede: voce.schede }; // basta una misura fuori
    if (giudizi.includes("discussa")) return { stato: "stop", titolo: "Zona discussa: le fonti non sono d'accordo." + attesa, tabella, azioni: ["Contano età, mano dominante, lavoro e richieste del paziente.", "Decidi con lo strutturato di turno."], schede: voce.schede }; // tra i due limiti
    if (mancano > 0) return { stato: "", titolo: "Finora dentro i limiti." + attesa, tabella }; // non ancora completo
    return { stato: "no", titolo: "Dentro i limiti accettabili.", tabella, azioni: voce.seDentro, schede: voce.schede }; // tutto a posto
  },

  // Legge una misura fatta su una radiografia, o un rapporto tra due misure.
  misura(v, dati, voce) {
    const valore = voce.rapporto ? v.sopra / v.sotto : v.valore; // un rapporto, oppure il numero scritto
    const fascia = voce.fasce.find((f) => f.sotto === undefined || valore < f.sotto - 1e-9); // la prima fascia che lo contiene
    const scritto = italiano(valore, voce.rapporto ? 2 : 1) + (voce.unita ? " " + voce.unita : ""); // il valore con l'unità
    return { stato: fascia.stato, titolo: voce.nome + " " + scritto + ": " + fascia.titolo, azioni: fascia.azioni, schede: voce.schede }; // il risultato
  },

  // Dose massima di anestetico locale.
  anestetico(v, dati, voce) {
    const calcolata = v.peso * voce.mgKg;            // milligrammi per chilo
    const massima = perDifetto(Math.min(calcolata, voce.massimo), 1); // mai oltre il tetto
    const concentrazione = voce.concentrazioni.find((c) => c.testo === v.concentrazione); // quella scelta
    const ml = perDifetto(massima / concentrazione.mgMl, 0.5); // millilitri, per difetto
    return {
      stato: "stop",
      titolo: "Al massimo " + italiano(ml) + " mL (" + italiano(massima) + " mg) in tutto",
      tabella: { testa: ["Calcolo", "Valore"], righe: [
        ["Dose per chilo", italiano(voce.mgKg) + " mg/kg"],
        ["Tetto della dose", italiano(voce.massimo) + " mg"],
        ["Chi decide qui", calcolata > voce.massimo ? "il tetto" : "il peso"],
        ["Nella fiala", italiano(concentrazione.mgMl) + " mg per ogni mL"],
      ] },
      azioni: dati.azioni,
    };
  },

  // Paracetamolo in vena secondo il peso.
  paracetamolo(v, dati) {
    const fascia = dati.fasce.find((f) => f.finoA === undefined || v.peso <= f.finoA); // la fascia di peso
    const rischio = fascia.conRischio && v.rischio === "Sì"; // il fegato è a rischio?
    const mg = fascia.dose || fascia.mgKg * v.peso;  // dose fissa, oppure per chilo
    const giorno = Math.min(rischio ? fascia.conRischio : fascia.tettoGiorno, fascia.mgKgGiorno ? fascia.mgKgGiorno * v.peso : Infinity); // il massimo nelle 24 ore
    return {
      stato: "stop",
      titolo: italiano(perDifetto(mg / 10, 0.1)) + " mL per dose (" + italiano(perDifetto(mg, 1)) + " mg)",
      tabella: { testa: ["", "Quanto"], righe: [
        ["Una dose", italiano(perDifetto(mg, 1)) + " mg"],
        ["Volume, soluzione da 10 mg/mL", italiano(perDifetto(mg / 10, 0.1)) + " mL"],
        ["Tra una dose e l'altra", "almeno 4 ore"],
        ["Massimo in 24 ore", italiano(perDifetto(giorno, 1)) + " mg"],
      ] },
      azioni: [...(fascia.avviso ? [fascia.avviso] : []), ...dati.azioni],
    };
  },

  // Da quando si può operare, dopo l'ultima dose di anticoagulante.
  attesa(v, dati, voce) {
    if (voce.inr) {                                  // warfarin: conta l'INR, non l'ora
      const fascia = voce.inr.find((f) => f.sotto === undefined || v.inr < f.sotto); // la fascia dell'INR
      return { ...fascia, titolo: "INR " + italiano(v.inr, 2) + ": " + fascia.titolo }; // il risultato
    }
    const ore = voce.rene && v.clearance < 30 ? voce.oreRene : voce.ore; // con il rene malato si aspetta di più
    const ultima = creaMomento(v.giorno, v.ora);     // l'ultima dose
    const adesso = new Date();                       // questo momento
    if (ultima > adesso) return { stato: "stop", titolo: "L'ultima dose risulta nel futuro: ricontrolla data e ora." }; // errore di battitura
    const inizio = piuOre(ultima, ore.intervento);   // quando si può operare
    const spinale = piuOre(ultima, ore.spinale);     // quando si può fare la spinale
    const mancano = Math.ceil((inizio - adesso) / 3600000); // ore ancora da aspettare
    const quando = (d) => (d <= adesso ? "già possibile (da " + scriviMomento(d) + ")" : scriviMomento(d)); // passato o futuro
    return {
      stato: mancano > 0 ? "stop" : "no",
      titolo: mancano > 0 ? "Intervento da " + scriviMomento(inizio) : "Il tempo di attesa è passato",
      tabella: { testa: ["", "Da quando"], righe: [
        ["Ultima dose", scriviMomento(ultima)],
        ["Intervento (" + ore.intervento + " ore)", quando(inizio)],
        ["Spinale (" + ore.spinale + " ore)", quando(spinale)],
        ...(mancano > 0 ? [["Mancano", mancano === 1 ? "1 ora" : mancano + " ore"]] : []),
      ] },
      azioni: [...voce.azioni, ...dati.azioni],
      schede: ["anticoagulanti-femore"],
    };
  },

  // Quando fermare un anticoagulante prima di un intervento programmato.
  sospensione(v, dati, voce) {
    if (voce.testi) return voce.testi[v.sede];       // antiaggreganti: una risposta già scritta per ogni sede
    if (v.sede === "Mano o polso") return dati.mano; // qui di regola non si sospende
    let giorni = voce.fissi;                         // warfarin e simili: giorni fissi
    let testo = String(voce.fissi);                  // come scriverli
    if (voce.giorni) {                               // gli altri dipendono dal rene
      const posto = voce.giorni.findIndex((f) => v.clearance >= f.da); // la fascia della clearance
      const fascia = voce.giorni[posto];             // i giorni di quella fascia
      if (!fascia || !fascia.giorni) return { stato: "si", titolo: "Rene ridotto: non c'è un numero sicuro di giorni", azioni: ["Chiedi all'ematologo o all'anestesista.", "Due giorni non bastano: il farmaco si elimina lentamente."], schede: ["clearance-creatinina"] }; // le fonti non bastano
      giorni = fascia.giorni;                        // i giorni
      testo = String(giorni);                        // come scriverli
      if (v.spinale === "Sì" && voce.spinale[posto] > giorni) { // per la spinale la regola è più severa
        giorni = voce.spinale[posto];                // si usa quella
        testo = String(giorni);                      // e si scrive
      }
    }
    const intervento = creaMomento(v.giorno, v.ora || "08:00"); // giorno e ora dell'intervento: se manca l'ora, le 8
    const ultima = new Date(intervento);             // si parte da lì
    ultima.setDate(ultima.getDate() - giorni);       // e si torna indietro: 2 giorni sono 48 ore
    const tardi = ultima < new Date();               // quel momento è già passato?
    return {
      stato: "stop",
      titolo: (tardi ? "L'ultima dose andava presa entro " : "Ultima dose entro ") + scriviMomento(ultima),
      tabella: { testa: ["", "Quando"], righe: [
        ["Quanto prima", giorni * 24 + " ore (" + testo + " giorni)"],
        ["Ultima dose", "entro " + scriviMomento(ultima)],
        ["Intervento", scriviMomento(intervento) + (v.ora ? "" : " (ora presunta)")],
      ] },
      azioni: [
        ...(tardi ? ["Ha preso altre dosi dopo? Senti l'anestesista: forse va spostato l'intervento."] : []),
        ...(voce.avk ? ["INR nelle 24 ore prima. Obiettivo: " + (v.sede === "Colonna" ? "1,2 o meno." : "1,5 o meno.")] : []),
        dati.ponte,
        "Scrivi al paziente giorno e ora dell'ultima dose, non il numero di giorni.",
      ],
      schede: ["tev-chi", "clearance-creatinina"],
    };
  },

  // Liquidi di mantenimento.
  liquidi(v, dati) {
    if (v.chi === "Bambino") {                       // formula di Holliday-Segar
      const kg = v.pesoBambino;                      // il peso
      const calcolati = Math.min(kg, 10) * 100 + Math.max(0, Math.min(kg, 20) - 10) * 50 + Math.max(0, kg - 20) * 20; // 100 mL per i primi 10 kg, 50 per i secondi, 20 per gli altri
      const tetto = v.sesso === "Maschio" ? 2500 : 2000; // il massimo nelle 24 ore
      const totale = Math.min(calcolati, tetto);     // mai oltre
      return {
        stato: "stop",
        titolo: "Circa " + italiano(perDifetto(totale / 24, 1)) + " mL all'ora (" + italiano(totale, 0) + " mL al giorno)",
        tabella: { testa: ["", "Quanto"], righe: [["Mantenimento", italiano(totale, 0) + " mL in 24 ore"], ["Se serve ridurre: 50-80%", italiano(totale * 0.5, 0) + "-" + italiano(totale * 0.8, 0) + " mL in 24 ore"]] },
        azioni: dati.azioniBambino,
        schede: ["iponatriemia"],
      };
    }
    const fragile = v.fragile === "Sì";              // anziano fragile, cuore o rene malato
    const [basso, alto] = fragile ? [20, 25] : [25, 30]; // mL per chilo al giorno
    const min = v.pesoAdulto * basso;                // il minimo
    const max = v.pesoAdulto * alto;                 // il massimo
    return {
      stato: "stop",
      titolo: "Da " + italiano(min, 0) + " a " + italiano(max, 0) + " mL al giorno",
      tabella: { testa: ["Nelle 24 ore", "Quanto"], righe: [
        ["Acqua", italiano(min, 0) + "-" + italiano(max, 0) + " mL"],
        ["Velocità", italiano(perDifetto(min / 24, 1)) + "-" + italiano(perDifetto(max / 24, 1)) + " mL all'ora"],
        ["Potassio, sodio e cloro", "circa " + italiano(v.pesoAdulto, 0) + " mmol di ciascuno"],
        ["Glucosio", "50-100 g"],
      ] },
      azioni: dati.azioniAdulto,
      schede: ["iponatriemia", "iperkaliemia"],
    };
  },

  // Perdita di sangue calcolata dall'emoglobina (formula di Gross).
  perdite(v, dati) {
    if (v.dopo >= v.prima) return { stato: "stop", titolo: "La seconda emoglobina deve essere più bassa della prima." }; // numeri scambiati
    const mlKg = dati.volume[v.chi];                 // sangue per ogni chilo
    const volume = v.peso * mlKg;                    // tutto il sangue
    const persa = volume * (v.prima - v.dopo) / ((v.prima + v.dopo) / 2); // la perdita
    const quota = persa / volume * 100;              // in percentuale
    const classe = quota <= 15 ? "I" : quota <= 30 ? "II" : quota <= 40 ? "III" : "IV"; // classe di emorragia
    return {
      stato: quota > 30 ? "si" : quota > 15 ? "stop" : "no",
      titolo: "Circa " + italiano(perDifetto(persa, 50), 0) + " mL",
      tabella: { testa: ["", "Valore"], righe: [
        ["Volume di sangue stimato", italiano(volume, 0) + " mL (" + mlKg + " mL/kg)"],
        ["Quota persa", italiano(quota, 0) + "%"],
        ["Se persa in fretta", "emorragia di classe " + classe],
      ] },
      azioni: dati.azioni,
      schede: ["shock-emorragico", "tranexamico"],
    };
  },

  // Somma degli oppioidi del giorno, in milligrammi di morfina per bocca.
  oppioidi(v, dati) {
    const usati = dati.campi.filter((c) => c.fattore && v[c.id] > 0); // solo quelli che prende
    if (usati.length === 0) return null;             // nessuno scritto
    const righe = usati.map((c) => [c.breve, italiano(v[c.id]) + " " + c.unita, italiano(v[c.id] * c.fattore) + " mg"]); // una riga per farmaco
    const totale = usati.reduce((somma, c) => somma + v[c.id] * c.fattore, 0); // la somma
    const cerotto = usati.some((c) => c.cerotto);    // c'è un cerotto?
    righe.push(["Totale", "", italiano(totale, 0) + " mg"]); // il totale
    return {
      stato: "stop",
      titolo: "Equivale a circa " + italiano(totale, 0) + " mg al giorno di morfina per bocca",
      tabella: { testa: ["Farmaco", "Al giorno", "Come morfina"], righe },
      azioni: [
        "Se cambi oppioide parti più basso: circa il 30% in meno, cioè " + italiano(perDifetto(totale * 0.7, 1)) + " mg al giorno di morfina per bocca, o " + italiano(perDifetto(totale * 0.7 * 0.66, 1)) + " mg di ossicodone.",
        ...(cerotto ? ["Cerotto: dopo averlo tolto l'effetto dura ancora molte ore. Non sommare subito il nuovo farmaco."] : []),
        ...dati.azioni,
      ],
      schede: ["dolore-anziano", "clearance-creatinina"],
    };
  },

  // Calendario dei controlli a partire da un giorno.
  calendario(v, dati) {
    const inizio = creaMomento(v.giorno);            // il giorno dell'intervento o del trauma
    const oggi = new Date();                         // oggi
    const passati = Math.round((new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate()) - inizio) / 86400000); // giorni passati
    const righe = dati.tappe.map(([nome, giorni, mesi]) => [nome, scriviGiorno(mesi ? new Date(inizio.getFullYear(), inizio.getMonth() + mesi, inizio.getDate()) : piuGiorni(inizio, giorni))]); // una riga per tappa
    if (v.eparina !== undefined) righe.unshift(["Ultimo giorno di eparina (" + v.eparina + " giorni)", scriviGiorno(piuGiorni(inizio, v.eparina))]); // la fine della profilassi
    return {
      stato: "no",
      titolo: passati < 0 ? "Mancano " + -passati + " giorni" : passati === 0 ? "È oggi: giorno 0" : "Oggi è il giorno " + passati + " (" + Math.floor(passati / 7) + " settimane e " + passati % 7 + " giorni)",
      tabella: { testa: ["Tappa", "Data"], righe },
      azioni: dati.azioni,
    };
  },
};


// ===== 3. IL MODULO DA COMPILARE =====

// Crea il riquadro di un calcolo. "voci" serve a mostrarne solo alcune (per esempio una sola frattura).
function creaCalcolo(dati, voci = dati.voci, titolo = dati.titolo) {
  const riquadro = crea("section", "", "blocco strumento calcolo"); // il riquadro
  function disegna(scelta) {                         // disegna (o ridisegna) tutto
    const v = {};                                    // i valori scritti
    const errori = {};                               // gli errori, uno per campo
    let campi = [];                                  // i campi mostrati, ognuno con il suo elemento
    let ultimo = "";                                 // il testo da copiare
    const zona = crea("div");                        // spazio per i campi
    const come = crea("p", "", "come");              // come si misura
    const risultato = crea("div");                   // spazio per il risultato
    risultato.setAttribute("aria-live", "polite");   // letto quando cambia
    const copia = creaCopia(() => ultimo);           // il pulsante per copiare
    let voce = scelta || (voci && voci.length === 1 ? voci[0] : null); // la voce del menu, se è una sola è già scelta

    // Dice se un campo va mostrato: alcuni dipendono da un'altra risposta.
    const visibile = (c) => !c.se || (c.se.valori ? c.se.valori.includes(v[c.se.campo]) : v[c.se.campo] >= c.se.da);

    // Ricalcola a ogni modifica.
    function calcola() {
      copia.hidden = true;                           // niente da copiare finché non c'è un risultato
      campi.forEach((c) => { c.elemento.hidden = !visibile(c); }); // mostra solo i campi che servono
      if (voci && !voce) return risultato.replaceChildren(creaEsito(dati.invito, "")); // prima si sceglie dal menu
      const attivi = campi.filter(visibile);         // i campi che contano
      const errore = attivi.map((c) => errori[c.id]).find(Boolean); // il primo errore
      if (errore) return risultato.replaceChildren(creaEsito(errore, "stop")); // lo dice, senza calcolare
      const validi = {};                             // solo i valori dei campi mostrati
      attivi.forEach((c) => { if (v[c.id] !== undefined) validi[c.id] = v[c.id]; }); // li copia
      const mancano = attivi.filter((c) => !c.facoltativo && validi[c.id] === undefined).length; // campi ancora vuoti
      if (mancano > 0 && dati.tipo !== "limiti") return risultato.replaceChildren(creaEsito(mancano === 1 ? "Manca 1 dato." : "Mancano " + mancano + " dati.", "")); // lo dice
      const esito = CALCOLI[dati.tipo](validi, dati, voce); // il calcolo
      if (!esito) return risultato.replaceChildren(creaEsito(dati.vuoto || "Scrivi le misure: il risultato compare qui.", "")); // ancora niente
      const [testo, ...resto] = creaRisultato(esito); // titolo colorato, azioni e schede
      const parti = [testo];                         // si parte dal titolo
      if (esito.tabella) {                           // poi la tabella
        const tabella = creaTabellaDosi(esito.tabella.testa, esito.tabella.righe); // la crea
        tabella.querySelectorAll("td").forEach((td) => { const g = td.textContent.match(/: (dentro|discussa|fuori)$/); if (g) td.dataset.giudizio = g[1]; }); // colora i giudizi
        parti.push(tabella);                         // la aggiunge
      }
      risultato.replaceChildren(...parti, ...resto); // mostra tutto
      ultimo = [titolo + (voce ? " - " + voce.nome : ""), esito.titolo, ...(esito.tabella ? esito.tabella.righe.map((r) => r.filter(Boolean).join(": ")) : [])].join("\n"); // il testo da copiare
      copia.hidden = false;                          // ora si può copiare
    }

    // Crea un campo del modulo secondo il suo tipo.
    function creaCampo(c) {
      if (c.opzioni) return creaDomanda(c.nome, (r) => { v[c.id] = r; calcola(); }, c.opzioni); // una domanda con i pulsanti
      const campo = c.data || c.ora ? crea("input") : creaCampoPeso(); // data, ora o numero
      if (c.data) campo.type = "date";               // il calendario del browser
      if (c.ora) campo.type = "time";                // l'orologio del browser
      campo.addEventListener("input", () => {        // mentre scrivi
        const testo = campo.value.trim();            // il testo
        delete v[c.id];                              // dimentica il valore di prima
        errori[c.id] = "";                           // e il suo errore
        if (testo !== "" && (c.data || c.ora)) {     // una data o un'ora
          const anno = c.data ? Number(testo.slice(0, 4)) : 2026; // l'anno, per scoprire errori di battitura
          if (anno < 2000 || anno > 2100) errori[c.id] = "Ricontrolla l'anno."; // anno impossibile
          else v[c.id] = testo;                      // va bene
        } else if (testo !== "") {                   // un numero
          const n = leggiNumero(testo);              // lo legge
          if (n >= c.minimo && n <= c.massimo) v[c.id] = n; // va bene
          else errori[c.id] = (c.breve || c.nome) + ": scrivi un numero da " + italiano(c.minimo, 2) + " a " + italiano(c.massimo, 2) + "."; // fuori intervallo
        }
        calcola();                                   // ricalcola
      });
      return creaEtichetta(c.nome + (c.unita ? ", in " + c.unita : "") + (c.facoltativo && !c.fattore ? " (facoltativo)" : ""), campo); // etichetta e campo
    }

    // Disegna i campi: quelli da scrivere stanno affiancati, le domande una sotto l'altra.
    function disegnaCampi() {
      Object.keys(v).forEach((k) => delete v[k]);    // riparte da zero
      Object.keys(errori).forEach((k) => delete errori[k]); // anche gli errori
      const elenco = [...(voce ? voce.campi || [] : []), ...(voci && !voce ? [] : dati.campi || [])]; // campi della voce e campi comuni
      campi = elenco.map((c) => ({ ...c, elemento: creaCampo(c) })); // li crea
      const blocchi = [];                            // i gruppi di campi
      campi.forEach((c) => {                         // uno alla volta
        if (c.opzioni) return blocchi.push(c.elemento); // le domande vanno da sole
        const precedente = blocchi[blocchi.length - 1]; // il gruppo prima
        if (precedente && precedente.className === "campi") return precedente.append(c.elemento); // si aggiunge a quello
        const gruppo = crea("div", "", "campi");     // oppure ne apre uno nuovo
        gruppo.append(c.elemento);
        return blocchi.push(gruppo);
      });
      zona.replaceChildren(...blocchi);              // li mostra
      come.textContent = voce && voce.come ? "Come si misura: " + voce.come : ""; // la spiegazione
      come.hidden = !come.textContent;               // solo se c'è
      calcola();                                     // messaggio iniziale
    }

    const parti = [crea("h2", titolo)];              // il titolo
    if (voci && voci.length > 1) {                   // serve un menu
      const menu = crea("select");                   // il menu
      menu.append(crea("option", "Scegli"));         // la prima voce
      menu.firstChild.value = "";                    // non vale come scelta
      [...new Set(voci.map((x) => x.gruppo || ""))].forEach((g) => { // per ogni gruppo
        const contenitore = g ? crea("optgroup") : menu; // un gruppo con il suo nome
        if (g) { contenitore.label = g; menu.append(contenitore); } // lo aggiunge
        voci.forEach((x, i) => {                     // le sue voci
          if ((x.gruppo || "") !== g) return;        // di un altro gruppo
          const opzione = crea("option", x.nome);    // il nome
          opzione.value = String(i);                 // la posizione
          contenitore.append(opzione);               // la aggiunge
        });
      });
      if (voce) menu.value = String(voci.indexOf(voce)); // dopo "Azzera" resta la stessa voce
      menu.addEventListener("change", () => { voce = menu.value === "" ? null : voci[Number(menu.value)]; disegnaCampi(); }); // cambia voce
      const riga = crea("div", "", "campi");         // contenitore
      riga.append(creaEtichetta(dati.etichetta, menu)); // etichetta e menu
      parti.push(riga);
    }
    const azzera = crea("button", "Azzera", "pulsante"); // per un altro paziente
    azzera.type = "button";                          // un pulsante semplice
    azzera.addEventListener("click", () => { disegna(voce); riquadro.querySelector("input, select").focus(); }); // ricomincia, con la stessa voce
    const comandi = crea("div", "", "comandi");      // i pulsanti
    comandi.append(azzera, copia);                   // insieme
    riquadro.replaceChildren(...parti, come, zona, risultato, comandi); // compone il riquadro
    disegnaCampi();                                  // i campi
  }
  disegna(null);                                     // primo disegno
  return riquadro;                                   // restituisce il riquadro
}

// Se la scheda parla di una frattura che ha dei limiti di accettabilità, prepara il calcolo già pronto.
function creaLimitiScheda(scheda) {
  const strumento = schede.find((s) => s.id === "fratture-accettabili"); // la scheda con tutti i limiti
  if (!strumento || scheda.id === strumento.id) return null; // non c'è, o è proprio lei
  const voci = strumento.calcolo.voci.filter((x) => x.schede.includes(scheda.id)) // le fratture di questa scheda
    .map((x) => ({ ...x, schede: x.schede.filter((id) => id !== scheda.id) })); // senza il collegamento a sé stessa
  return voci.length > 0 ? creaCalcolo(strumento.calcolo, voci, "Si può accettare?") : null; // il calcolo, solo se serve
}

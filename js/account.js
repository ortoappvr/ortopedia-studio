// ACCOUNT.JS: la pagina per entrare e la pagina "Account".
// Per parlare con il database usa le funzioni di accesso.js.


// Crea un campo per email o password.
function creaCampoAccesso(tipo, suggerimento) {
  const campo = crea("input");                                 // il campo
  campo.type = tipo;                                           // "email" oppure "password" (che nasconde il testo)
  campo.autocomplete = suggerimento;                           // aiuta il gestore di password
  campo.required = true;                                       // obbligatorio
  return campo;
}

// Crea un modulo: campi, pulsante e messaggio. "azione" si esegue premendo il pulsante o Invio.
function creaModulo(parti, testoPulsante, azione) {
  const modulo = crea("form", "", "modulo-accesso");           // il modulo
  const pulsante = crea("button", testoPulsante, "pulsante");  // il pulsante
  const messaggio = crea("p", "", "messaggio");                // qui compaiono errori e conferme
  messaggio.setAttribute("role", "status");                    // letto quando cambia
  modulo.append(...parti, pulsante, messaggio);                // compone il modulo
  modulo.addEventListener("submit", async (evento) => {        // quando lo invii
    evento.preventDefault();                                   // non ricarica la pagina
    pulsante.disabled = true;                                  // evita il doppio clic
    messaggio.classList.remove("sbagliato");                   // toglie il rosso
    messaggio.textContent = "Un momento…";                     // avvisa che sta lavorando
    try {
      messaggio.textContent = (await azione()) || "";          // esegue e mostra la conferma
    } catch (errore) {                                         // se non riesce
      messaggio.classList.add("sbagliato");                    // in rosso
      messaggio.textContent = errore.message;                  // la spiegazione
    }
    pulsante.disabled = false;                                 // si può riprovare
  });
  return modulo;
}


// ===== 1. LA PAGINA PER ENTRARE =====

// "avviso" è una frase da mostrare sopra il modulo, se serve. "dopo" si esegue quando sei dentro.
function paginaAccesso(avviso, dopo) {
  const email = creaCampoAccesso("email", "username");         // l'email
  const password = creaCampoAccesso("password", "current-password"); // la password
  const ricorda = crea("input");                               // la casella "Resta collegato"
  ricorda.type = "checkbox";
  const etichetta = crea("label", "", "ricorda");              // la sua etichetta
  etichetta.append(ricorda, crea("span", "Resta collegato. Non sceglierlo sui computer usati da più persone."));

  const modulo = creaModulo([creaEtichetta("Email", email), creaEtichetta("Password", password), etichetta], "Entra", async () => {
    await entra(email.value.trim().toLowerCase(), password.value, ricorda.checked); // controlla email e password
    password.value = "";                                       // non lascia la password nella pagina
    await dopo();                                              // carica il sito
  });

  const blocco = crea("section", "", "blocco");                // il riquadro bianco
  if (avviso) blocco.append(crea("p", avviso, "messaggio sbagliato")); // l'avviso, se c'è
  blocco.append(modulo, crea("p", "Non hai un account, o hai dimenticato la password? Chiedi all'amministratore del sito.", "introduzione"));
  return [creaTestata("Ortopedia Studio", "Accesso riservato ai colleghi autorizzati.", "anatomia"), blocco];
}


// ===== 2. LA PAGINA "ACCOUNT" =====

function paginaAccount(membro, uscita, aggiorna) {
  const amministratore = membro.ruolo === "amministratore";    // puoi modificare le schede?

  // Chi sei, e il pulsante per uscire.
  const chi = crea("section", "", "blocco");
  const pulsanteEsci = crea("button", "Esci", "pulsante");
  pulsanteEsci.type = "button";
  pulsanteEsci.addEventListener("click", uscita);              // al clic, esce
  chi.append(crea("h2", membro.nome), crea("p", leggiSessione().email + ", " + membro.ruolo + "."), pulsanteEsci);

  // Cambiare la password.
  const attuale = creaCampoAccesso("password", "current-password"); // quella di adesso
  const nuova = creaCampoAccesso("password", "new-password");       // quella nuova
  const ripeti = creaCampoAccesso("password", "new-password");      // di nuovo, contro gli errori di battitura
  nuova.minLength = 12;                                        // almeno 12 caratteri
  const cambio = crea("section", "", "blocco");
  cambio.append(crea("h2", "Cambia la password"), creaModulo([
    creaEtichetta("Password attuale", attuale), creaEtichetta("Password nuova, almeno 12 caratteri", nuova), creaEtichetta("Ripeti la password nuova", ripeti),
  ], "Cambia la password", async () => {
    if (nuova.value !== ripeti.value) throw new Error("Le due password nuove non sono uguali."); // controllo semplice
    await cambiaPassword(attuale.value, nuova.value);          // la cambia
    [attuale, nuova, ripeti].forEach((c) => { c.value = ""; }); // svuota i campi
    return "Password cambiata.";
  }));

  const testata = creaTestata("Account", "Il tuo accesso al sito.", "preferiti");
  return [creaPercorso([]), testata, chi, ...(amministratore ? [creaCaricamento(aggiorna)] : []), cambio]; // il caricamento solo agli amministratori
}


// ===== 3. CARICARE LE SCHEDE (solo amministratori) =====

// Legge i file scelti e controlla che siano giusti. Se c'è un errore si ferma, prima di toccare il database.
async function preparaRighe(file) {
  const righe = [];                                            // le righe da mandare
  const visti = new Set();                                     // i codici già incontrati
  for (const f of file) {                                      // un file alla volta
    const sezione = f.name.replace(/\.json$/i, "");            // "accessi.json" diventa "accessi"
    if (!SEZIONI.some((s) => s.file === sezione)) throw new Error("File non riconosciuto: " + f.name + ". Scegli solo i file .json della cartella dati.");
    let elenco;                                                // le schede del file
    try { elenco = JSON.parse(await f.text()); } catch (errore) { throw new Error("Errore di scrittura in " + f.name + "."); }
    if (!Array.isArray(elenco) || elenco.length === 0) throw new Error("Nessuna scheda in " + f.name + ".");
    elenco.forEach((s, ordine) => {                            // una scheda alla volta
      const manca = ["id", "titolo", "categoria", "distretto"].find((campo) => !s[campo]); // i campi obbligatori
      if (manca) throw new Error("In " + f.name + ", scheda " + (s.id || ordine + 1) + ": manca «" + manca + "».");
      if (visti.has(s.id)) throw new Error("Il codice «" + s.id + "» compare due volte.");
      visti.add(s.id);                                         // lo ricorda
      righe.push({ id: s.id, titolo: s.titolo, categoria: s.categoria, distretto: s.distretto, sezione, ordine,
        data_verifica: s.dataVerifica || null, aggiornata_il: new Date().toISOString(), contenuto: s }); // la riga del database
    });
  }
  return righe;
}

// Il riquadro per caricare le schede.
function creaCaricamento(aggiorna) {
  const scelta = crea("input");                                // il campo per scegliere i file
  scelta.type = "file";
  scelta.multiple = true;                                      // anche più di uno
  scelta.accept = ".json";                                     // solo file .json
  scelta.required = true;
  const tolte = crea("div", "", "tolte");                      // qui compaiono le schede da eliminare, se ce ne sono

  const modulo = creaModulo([creaEtichetta("Scegli i file .json della cartella dati", scelta)], "Carica le schede", async () => {
    tolte.replaceChildren();                                   // svuota gli avvisi vecchi
    const righe = await preparaRighe([...scelta.files]);       // legge e controlla
    const messaggio = modulo.querySelector(".messaggio");      // per mostrare a che punto siamo
    for (let i = 0; i < righe.length; i += 40) {               // 40 schede alla volta
      messaggio.textContent = "Carico: " + i + " di " + righe.length + "…";
      await salvaSchede(righe.slice(i, i + 40));               // le salva
    }
    const codici = new Set(righe.map((r) => r.id));            // le schede nei file
    const inPiu = (await leggiCodici([...new Set(righe.map((r) => r.sezione))])).filter((s) => !codici.has(s.id)); // quelle nel database ma non più nei file
    if (inPiu.length > 0) mostraTolte(tolte, inPiu, aggiorna); // chiede che cosa farne
    await aggiorna();                                          // rilegge le schede nel sito
    return "Fatto: " + quante(righe.length) + " nel database.";
  });

  const blocco = crea("section", "", "blocco");
  blocco.append(crea("h2", "Carica le schede"), crea("p", "Aggiorna il database con i file della tua cartella. Le schede già presenti vengono sostituite."), modulo, tolte);
  return blocco;
}

// Elenca le schede che nei file non ci sono più e propone di eliminarle.
function mostraTolte(spazio, elenco, aggiorna) {
  const modulo = creaModulo([crea("p", "Nel database ci sono schede che nei file non trovo più:"), creaElenco(elenco.map((s) => s.titolo))],
    "Elimina " + quante(elenco.length), async () => {
      const eliminate = await eliminaSchede(elenco.map((s) => s.id)); // le elimina
      await aggiorna();                                        // rilegge le schede nel sito
      spazio.replaceChildren(crea("p", "Eliminate: " + quante(eliminate.length) + ".", "messaggio"));
    });
  spazio.replaceChildren(modulo);
}

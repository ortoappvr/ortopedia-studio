// ACCOUNT.JS: le pagine per entrare e per iscriversi, la pagina "Account" e la pagina "Colleghi".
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
  blocco.append(modulo,
    crea("p", "È la prima volta? Questa pagina è per chi è già iscritto: per iscriverti apri il link di invito che hai ricevuto.", "introduzione"),
    crea("p", "Hai dimenticato la password? Chiedine una nuova all'amministratore del sito.", "introduzione"));
  return [creaTestata("Ortopedia Studio", "Accesso riservato ai colleghi autorizzati.", "anatomia"), blocco];
}


// La pagina per iscriversi, aperta da un link di invito. "codice" è la parte segreta del link.
function paginaIscrizione(codice, dopo) {
  const nome = creaCampoAccesso("text", "name");               // nome e cognome
  const email = creaCampoAccesso("email", "username");         // l'email
  const password = creaCampoAccesso("password", "new-password"); // la password che sceglie
  password.minLength = 12;                                     // almeno 12 caratteri
  const mostra = crea("input");                                // la casella "Mostra la password"
  mostra.type = "checkbox";
  mostra.addEventListener("change", () => { password.type = mostra.checked ? "text" : "password"; }); // per controllarla
  const etichetta = crea("label", "", "ricorda");
  etichetta.append(mostra, crea("span", "Mostra la password"));

  const modulo = creaModulo([creaEtichetta("Nome e cognome", nome), creaEtichetta("Email", email), creaEtichetta("Scegli una password, almeno 12 caratteri", password), etichetta], "Crea il mio account", async () => {
    await iscriviti(codice, nome.value, email.value, password.value); // il server controlla l'invito e crea l'account
    await entra(email.value.trim().toLowerCase(), password.value, false); // entra subito
    password.value = "";                                       // non lascia la password nella pagina
    history.replaceState(null, "", location.pathname);         // toglie l'invito dall'indirizzo
    await dopo();                                              // carica il sito
  });

  const accedi = crea("p", "", "introduzione");                // per chi è già iscritto
  accedi.append(creaLink("Ho già un account", ""));
  const blocco = crea("section", "", "blocco");
  blocco.append(modulo, accedi);
  return [creaTestata("Crea il tuo account", "Hai un invito per Ortopedia Studio: serve un minuto.", "anatomia"), blocco];
}


// ===== 2. LA PAGINA "ACCOUNT" =====

function paginaAccount(membro, uscita, aggiorna) {
  const amministratore = membro.ruolo === "amministratore";    // puoi modificare le schede?

  // Chi sei, e il pulsante per uscire.
  const chi = crea("section", "", "blocco");
  const pulsanteEsci = crea("button", "Esci", "pulsante chiaro");
  pulsanteEsci.type = "button";
  pulsanteEsci.addEventListener("click", uscita);              // al clic, esce
  const pulsanti = crea("div", "", "comandi");                 // i pulsanti, affiancati
  if (amministratore) pulsanti.append(creaLink("Invita e gestisci i colleghi", "colleghi", "pulsante"));
  pulsanti.append(pulsanteEsci);
  chi.append(crea("h2", membro.nome), crea("p", leggiSessione().email + ", " + membro.ruolo + "."), pulsanti);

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


// ===== 4. LA PAGINA "COLLEGHI" (solo amministratori) =====

const INDIRIZZO_SITO = "https://ortoappvr.github.io/ortopedia-studio/"; // dove porta il link di invito
const GIORNI_INVITO = 7;                                       // per quanti giorni vale

// Crea un pulsante che esegue un'azione e, se non riesce, scrive il motivo in "messaggio".
function creaAzione(testo, classe, messaggio, azione) {
  const pulsante = crea("button", testo, "pulsante " + classe);
  pulsante.type = "button";
  pulsante.addEventListener("click", async () => {
    pulsante.disabled = true;                                  // evita il doppio clic
    messaggio.classList.remove("sbagliato");
    messaggio.textContent = "";
    try {
      await azione(pulsante);                                  // esegue
    } catch (errore) {                                         // se non riesce
      messaggio.classList.add("sbagliato");
      messaggio.textContent = errore.message;
    }
    pulsante.disabled = false;
  });
  return pulsante;
}

// Crea lo spazio per i messaggi.
function creaMessaggio() {
  const messaggio = crea("p", "", "messaggio");
  messaggio.setAttribute("role", "status");                    // letto quando cambia
  return messaggio;
}

// Copia un testo e lo dice sul pulsante.
async function copia(testo, pulsante) {
  await navigator.clipboard.writeText(testo);                  // negli appunti
  pulsante.textContent = "Copiato";
}

// La pagina: inviti in alto, elenco dei colleghi sotto.
function paginaColleghi() {
  const attivi = crea("div", "", "righe");                     // gli inviti ancora validi
  const elenco = crea("div", "", "righe");                     // i colleghi
  const errori = creaMessaggio();                              // problemi di lettura

  // Rilegge inviti e colleghi dal database.
  const aggiorna = async () => {
    try {
      const [inviti, colleghi] = await Promise.all([leggiInviti(), leggiColleghi()]);
      const validi = inviti.filter((i) => i.usati < i.posti && new Date(i.scade_il) > new Date()); // toglie scaduti e completi
      attivi.replaceChildren(...validi.map((i) => creaRigaInvito(i, aggiorna)));
      elenco.replaceChildren(...colleghi.map((c) => creaRigaCollega(c, aggiorna)));
    } catch (errore) {
      errori.classList.add("sbagliato");
      errori.textContent = errore.message;
    }
  };
  aggiorna();                                                  // la prima lettura

  // Il riquadro per creare un invito.
  const quanti = crea("input");                                // quante persone
  quanti.type = "number";
  quanti.min = 1; quanti.max = 50; quanti.value = 10; quanti.required = true;
  const pronto = crea("div", "", "righe");                     // qui compare il link
  const modulo = creaModulo([creaEtichetta("Quante persone vuoi invitare?", quanti)], "Crea il link di invito", async () => {
    const codice = await creaInvito(Number(quanti.value), GIORNI_INVITO); // lo crea
    const messaggio = "Ciao! Ti invito su Ortopedia Studio, il nostro strumento di studio e consultazione. Apri il link, scegli una password ed entra. Vale " + GIORNI_INVITO + " giorni, non inoltrarlo ad altri.\n" + INDIRIZZO_SITO + "#invito-" + codice;
    const testo = crea("p", messaggio, "invito");              // il messaggio pronto
    const avviso = creaMessaggio();
    const whatsapp = crea("a", "Manda su WhatsApp", "pulsante"); // apre WhatsApp con il messaggio già scritto
    whatsapp.href = "https://wa.me/?text=" + encodeURIComponent(messaggio);
    whatsapp.target = "_blank";
    whatsapp.rel = "noopener noreferrer";
    const pulsanti = crea("div", "", "comandi");
    pulsanti.append(whatsapp, creaAzione("Copia il messaggio", "chiaro", avviso, (p) => copia(messaggio, p)));
    pronto.replaceChildren(testo, pulsanti, avviso);
    await aggiorna();                                          // aggiorna l'elenco
    return "Invito pronto. Mandalo adesso: per sicurezza il link non si può rivedere dopo.";
  });
  const invita = crea("section", "", "blocco");
  invita.append(crea("h2", "Invita i colleghi"), crea("p", "Un solo link per tutto il gruppo: ognuno crea il suo account da solo."), modulo, pronto, attivi);

  const chi = crea("section", "", "blocco");
  chi.append(crea("h2", "Chi può entrare"), errori, elenco);
  return [creaPercorso([creaLink("Account", "account")]), creaTestata("Colleghi", "Invita, rimuovi, dai una password nuova.", "preferiti"), invita, chi];
}

// Una riga con un invito ancora valido.
function creaRigaInvito(invito, aggiorna) {
  const riga = crea("div", "", "riga");
  const avviso = creaMessaggio();
  const scadenza = new Date(invito.scade_il).toLocaleDateString("it-IT"); // per esempio 5/1/2027
  riga.append(crea("span", "Invito attivo: usato da " + invito.usati + " su " + invito.posti + ", scade il " + scadenza),
    creaAzione("Annulla", "chiaro", avviso, async () => { await annullaInvito(invito.id); await aggiorna(); }), avviso);
  return riga;
}

// Una riga con un collega. Rimuovere richiede due clic.
function creaRigaCollega(collega, aggiorna) {
  const riga = crea("div", "", "riga");
  const io = collega.id === leggiSessione().id;                // sono io?
  riga.append(crea("span", collega.nome + (io ? " (tu)" : "") + (collega.ruolo === "amministratore" ? ", amministratore" : "")));
  if (io) return riga;                                         // su te stesso non si può agire da qui

  const avviso = creaMessaggio();
  const pulsanti = crea("div", "", "comandi");
  pulsanti.append(
    creaAzione("Nuova password", "chiaro", avviso, async () => {
      const { password } = await agisciSuCollega("nuova-password", collega.id); // la crea il server
      avviso.textContent = "Password provvisoria: " + password + " (mandala a " + collega.nome + ", che potrà cambiarla in «Account»)";
    }),
    creaAzione("Rimuovi", "chiaro", avviso, async (pulsante) => {
      if (pulsante.textContent === "Rimuovi") {                // primo clic: chiede conferma
        pulsante.textContent = "Conferma: rimuovi";
        pulsante.classList.add("chiama");                      // in rosso
        return;
      }
      await agisciSuCollega("rimuovi", collega.id);            // secondo clic: lo rimuove
      await aggiorna();
    }),
  );
  riga.append(pulsanti, avviso);
  return riga;
}

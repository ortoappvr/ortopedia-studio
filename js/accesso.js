// ACCESSO.JS: parla con Supabase. Entra, esce, cambia la password, legge e scrive nel database.
// Indirizzo e chiave pubblica sono in configurazione.js. Qui non ci sono mai password.


// ===== 1. LA SESSIONE =====
// Dopo l'accesso Supabase dà un "gettone" che dimostra chi sei: dura poco e si rinnova da solo.
// La password invece non viene mai salvata.

const NOME_SESSIONE = "ortopedia-sessione";    // il nome con cui la conserviamo nel browser

// Legge la sessione: prima quella della scheda aperta, poi quella ricordata sul computer.
function leggiSessione() {
  try {                                                        // prova a leggere
    const testo = sessionStorage.getItem(NOME_SESSIONE) || localStorage.getItem(NOME_SESSIONE); // una delle due
    const sessione = testo ? JSON.parse(testo) : null;         // null = nessuna sessione
    return sessione && sessione.id ? sessione : null;          // senza il codice della persona non vale
  } catch (errore) {                                           // memoria non disponibile o rovinata
    return null;                                               // come se non ci fosse
  }
}

// Conserva la sessione. "ricorda" vero = resta anche dopo aver chiuso il browser.
function salvaSessione(risposta, ricorda) {
  const sessione = {                                           // solo quello che serve
    gettone: risposta.access_token,                            // dimostra chi sei
    rinnovo: risposta.refresh_token,                           // serve per averne uno nuovo
    scade: Date.now() + risposta.expires_in * 1000,            // quando scade, in millesimi di secondo
    id: risposta.user.id,                                      // il codice della persona
    email: risposta.user.email,                                // l'email dell'account
    ricorda,                                                   // la tua scelta
  };
  cancellaSessione();                                          // toglie quella vecchia
  (ricorda ? localStorage : sessionStorage).setItem(NOME_SESSIONE, JSON.stringify(sessione)); // salva nel posto giusto
  return sessione;                                             // la restituisce
}

// Dimentica la sessione.
function cancellaSessione() {
  try {                                                        // prova a cancellare
    sessionStorage.removeItem(NOME_SESSIONE);                  // dalla scheda aperta
    localStorage.removeItem(NOME_SESSIONE);                    // e dal computer
  } catch (errore) {                                           // se la memoria non è disponibile
    console.error(errore);                                     // lo scrive nella console (tasto F12)
  }
}


// ===== 2. LE RICHIESTE =====

// Traduce gli errori di Supabase in frasi comprensibili.
function spiegaErrore(stato, codice) {
  if (codice === "invalid_credentials") return "Email o password sbagliata.";
  if (codice === "email_not_confirmed") return "L'account non è ancora confermato. Chiedi all'amministratore.";
  if (codice === "user_banned") return "Questo account è stato sospeso. Chiedi all'amministratore.";
  if (codice === "weak_password") return "Password troppo debole: usane una più lunga.";
  if (codice === "same_password") return "La password nuova è uguale a quella vecchia.";
  if (stato === 429) return "Troppi tentativi. Aspetta qualche minuto e riprova.";
  if (stato === 403 || codice === "42501") return "Il tuo account non ha il permesso di farlo.";
  if (stato >= 500) return "Il database non risponde. Riprova tra poco.";
  return "Richiesta non riuscita (codice " + (codice || stato) + ").";
}

// Manda una richiesta a Supabase e restituisce la risposta.
async function chiedi(percorso, { metodo = "GET", corpo, gettone, preferenza } = {}) {
  if (!SUPABASE_CHIAVE.startsWith("sb_publishable_")) throw new Error("In configurazione.js manca la chiave pubblica, quella che inizia con sb_publishable_."); // mai altre chiavi
  const intestazioni = { apikey: SUPABASE_CHIAVE };            // dice a quale progetto parliamo
  if (gettone) intestazioni.Authorization = "Bearer " + gettone; // dice chi siamo
  if (corpo !== undefined) intestazioni["Content-Type"] = "application/json"; // stiamo mandando dati
  if (preferenza) intestazioni.Prefer = preferenza;            // come trattare i dati

  let risposta;                                                // la risposta del server
  try {                                                        // prova a collegarsi
    risposta = await fetch(SUPABASE_INDIRIZZO + percorso, {
      method: metodo,                                          // leggere, aggiungere, eliminare...
      headers: intestazioni,                                   // le informazioni qui sopra
      body: corpo === undefined ? undefined : JSON.stringify(corpo), // i dati, come testo
      cache: "no-store",                                       // il browser non ne tiene una copia
    });
  } catch (errore) {                                           // nessuna risposta
    const senzaRete = new Error("Non riesco a collegarmi. Controlla internet. Se funziona, il progetto Supabase potrebbe essere in pausa.");
    senzaRete.senzaRete = true;                                // lo segna, per non farti uscire
    throw senzaRete;
  }

  const testo = await risposta.text();                         // legge la risposta
  let dati = null;                                             // la risposta trasformata in dati
  try { dati = testo ? JSON.parse(testo) : null; } catch (errore) { dati = null; } // se non è JSON, la ignora
  if (!risposta.ok) {                                          // qualcosa non va
    const codice = dati && (dati.error_code || dati.code);     // il codice dell'errore
    const problema = new Error((dati && dati.errore) || spiegaErrore(risposta.status, codice)); // la spiegazione
    problema.stato = risposta.status;                          // il numero dell'errore
    throw problema;
  }
  return dati;                                                 // tutto bene
}

// Restituisce una sessione valida, rinnovandola se sta per scadere. null = bisogna entrare.
async function sessioneValida() {
  const valida = (s) => s && s.scade - Date.now() > 60000;     // vale ancora per almeno un minuto?
  const rinnova = async () => {                                // chiede un gettone nuovo
    const attuale = leggiSessione();                           // rilegge: un'altra scheda può averla già rinnovata
    if (!attuale || valida(attuale)) return attuale;           // niente da fare
    try {
      const risposta = await chiedi("/auth/v1/token?grant_type=refresh_token", { metodo: "POST", corpo: { refresh_token: attuale.rinnovo } });
      return salvaSessione(risposta, attuale.ricorda);         // salva quella nuova
    } catch (errore) {
      if (errore.senzaRete || errore.stato === 429 || errore.stato >= 500) throw errore; // problema passeggero: la sessione resta
      cancellaSessione();                                      // scaduta o annullata: bisogna rientrare
      return null;
    }
  };
  if (valida(leggiSessione())) return leggiSessione();         // il caso più comune
  return navigator.locks ? navigator.locks.request(NOME_SESSIONE, rinnova) : rinnova(); // una scheda del browser alla volta
}


// ===== 3. ENTRARE, USCIRE, CAMBIARE PASSWORD =====

// Entra con email e password.
async function entra(email, password, ricorda) {
  const risposta = await chiedi("/auth/v1/token?grant_type=password", { metodo: "POST", corpo: { email, password } });
  return salvaSessione(risposta, ricorda);                     // conserva la sessione
}

// Esce: annulla la sessione anche sul server.
async function esci() {
  const sessione = leggiSessione();                            // quella di adesso
  cancellaSessione();                                          // la dimentica subito
  if (!sessione) return;                                       // non c'era
  try {
    await chiedi("/auth/v1/logout?scope=local", { metodo: "POST", gettone: sessione.gettone }); // la annulla
  } catch (errore) {                                           // se il server non risponde
    console.error(errore);                                     // qui sei uscito comunque
  }
}

// Cambia la password. Prima controlla quella attuale, entrando di nuovo.
async function cambiaPassword(attuale, nuova) {
  const { email, ricorda } = leggiSessione();                  // chi sei
  const sessione = await entra(email, attuale, ricorda);       // se la password attuale è sbagliata, si ferma qui
  await chiedi("/auth/v1/user", { metodo: "PUT", gettone: sessione.gettone, corpo: { password: nuova } }); // salva la nuova
}


// ===== 4. IL DATABASE =====

// Fa una richiesta al database a nome di chi è entrato.
async function chiediDati(percorso, opzioni = {}) {
  const sessione = await sessioneValida();                     // chi sei
  if (!sessione) throw new Error("La sessione è scaduta. Ricarica la pagina ed entra di nuovo.");
  return chiedi("/rest/v1/" + percorso, { ...opzioni, gettone: sessione.gettone }); // le regole del database decidono che cosa ricevi
}

// Legge nome e ruolo di chi è entrato. null = l'account non è tra i membri.
async function leggiMembro() {
  const { id } = leggiSessione();                              // il tuo codice
  const righe = await chiediDati("membri?select=nome,ruolo&id=eq." + id); // solo la tua riga
  return righe[0] || null;
}

// Legge tutte le schede, nell'ordine giusto.
const leggiSchede = () => chiediDati("schede?select=sezione,contenuto&order=sezione,ordine");

// Aggiunge le schede nuove e aggiorna quelle che ci sono già.
const salvaSchede = (righe) => chiediDati("schede?on_conflict=id", { metodo: "POST", corpo: righe, preferenza: "resolution=merge-duplicates,return=minimal" });

// Legge i codici delle schede di alcune sezioni.
const leggiCodici = (sezioni) => chiediDati("schede?select=id,titolo&sezione=in.(" + sezioni.map(encodeURIComponent).join(",") + ")");

// Elimina alcune schede e restituisce quelle eliminate davvero.
const eliminaSchede = (codici) => chiediDati("schede?select=id&id=in.(" + codici.map(encodeURIComponent).join(",") + ")", { metodo: "DELETE", preferenza: "return=representation" });


// ===== 5. COLLEGHI E INVITI =====

// Chiama la funzione "colleghi" sul server (il suo codice è in funzioni/colleghi.ts).
const chiamaFunzione = (dati, gettone) => chiedi("/functions/v1/colleghi", { metodo: "POST", corpo: dati, gettone });

// Crea il proprio account con un invito.
const iscriviti = (codice, nome, email, password) => chiamaFunzione({ azione: "iscriviti", codice, nome, email, password });

// Le azioni sui colleghi, riservate agli amministratori: il server controlla chi sei.
async function agisciSuCollega(azione, id) {
  const sessione = await sessioneValida();                     // chi sei
  if (!sessione) throw new Error("La sessione è scaduta. Ricarica la pagina ed entra di nuovo.");
  return chiamaFunzione({ azione, id }, sessione.gettone);
}

// Crea un invito e restituisce il suo codice segreto. Nel database finisce solo l'impronta.
async function creaInvito(posti, giorni) {
  const caso = crypto.getRandomValues(new Uint8Array(16));     // 16 byte casuali: impossibile da indovinare
  const codice = [...caso].map((b) => b.toString(16).padStart(2, "0")).join(""); // scritti come testo
  const byte = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(codice)); // l'impronta
  const impronta = [...new Uint8Array(byte)].map((b) => b.toString(16).padStart(2, "0")).join("");
  await chiediDati("inviti", { metodo: "POST", corpo: { impronta, posti, scade_il: new Date(Date.now() + giorni * 86400000).toISOString() }, preferenza: "return=minimal" });
  return codice;
}

const leggiInviti = () => chiediDati("inviti?select=id,posti,usati,scade_il&order=creato_il.desc"); // tutti gli inviti
const annullaInvito = (id) => chiediDati("inviti?id=eq." + id, { metodo: "DELETE", preferenza: "return=minimal" }); // ne elimina uno
const leggiColleghi = () => chiediDati("membri?select=id,nome,ruolo&order=nome"); // tutti i membri

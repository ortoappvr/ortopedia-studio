// @ts-nocheck: dice a VS Code di non segnalare errori qui, perché non conosce Deno, il programma che esegue la funzione
// ORTOPEDIA STUDIO: funzione "colleghi"
// Gira sul server di Supabase, non nel browser. Crea gli account di chi ha un invito valido
// e permette all'amministratore di rimuovere un collega o dargli una password nuova.
//
// La chiave segreta NON è scritta qui: Supabase la dà alla funzione da solo.

const INDIRIZZO = Deno.env.get("SUPABASE_URL");                // l'indirizzo del progetto
const CHIAVI = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); // le chiavi segrete nuove
const SEGRETA = CHIAVI.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"); // quella nuova o, se manca, quella vecchia

const INTESTAZIONI = {                                         // permessi per chiamarla dal sito
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",                                 // la risposta non va conservata
};

// Un errore da mostrare a chi usa il sito.
class Rifiuto extends Error {}

// Prepara la risposta.
const rispondi = (stato, dati) => new Response(JSON.stringify(dati), { status: stato, headers: INTESTAZIONI });

// Parla con Supabase usando la chiave segreta.
async function supabase(percorso, metodo = "GET", corpo = undefined) {
  const risposta = await fetch(INDIRIZZO + percorso, {
    method: metodo,
    headers: { apikey: SEGRETA, Authorization: "Bearer " + SEGRETA, "Content-Type": "application/json" },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const testo = await risposta.text();                         // la risposta
  let dati = null;
  try { dati = testo ? JSON.parse(testo) : null; } catch { dati = null; } // se non è JSON, la ignora
  return { riuscita: risposta.ok, stato: risposta.status, dati };
}

// Calcola l'impronta di un codice: 64 caratteri da cui non si torna indietro.
async function impronta(codice) {
  const byte = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(codice));
  return [...new Uint8Array(byte)].map((b) => b.toString(16).padStart(2, "0")).join("");
}


// ===== 1. ISCRIVERSI CON UN INVITO =====

async function iscriviti({ codice, nome, email, password }) {
  if (![codice, nome, email, password].every((v) => typeof v === "string")) throw new Rifiuto("Compila tutti i campi.");
  nome = nome.trim();                                          // toglie gli spazi in più
  email = email.trim().toLowerCase();                          // sempre in minuscolo
  if (nome.length < 3 || nome.length > 80) throw new Rifiuto("Scrivi nome e cognome.");
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Rifiuto("L'email non è scritta bene.");
  if (password.length < 12) throw new Rifiuto("La password deve avere almeno 12 caratteri.");
  if (new TextEncoder().encode(password).length > 72) throw new Rifiuto("La password è troppo lunga.");

  const segno = await impronta(codice);                        // l'impronta dell'invito
  const posto = await supabase("/rest/v1/rpc/usa_invito", "POST", { codice: segno }); // occupa un posto
  if (!posto.riuscita) throw new Error("usa_invito " + posto.stato);
  if (posto.dati !== true) throw new Rifiuto("Questo invito non è più valido. Chiedine uno nuovo.");

  let utente = null;                                           // l'account creato
  try {
    const nuovo = await supabase("/auth/v1/admin/users", "POST", { email, password, email_confirm: true }); // crea l'account
    if (!nuovo.riuscita) {
      const motivo = nuovo.dati && (nuovo.dati.error_code || nuovo.dati.code);
      if (motivo === "email_exists") throw new Rifiuto("C'è già un account con questa email: torna alla pagina di accesso ed entra.");
      if (motivo === "weak_password") throw new Rifiuto("Password troppo facile: scegline un'altra.");
      throw new Error("crea account " + nuovo.stato + " " + motivo);
    }
    utente = nuovo.dati.id;
    const membro = await supabase("/rest/v1/membri", "POST", { id: utente, nome }); // lo autorizza, come semplice lettore
    if (!membro.riuscita) throw new Error("membro " + membro.stato);
  } catch (errore) {                                           // se qualcosa non riesce, rimette tutto com'era
    if (utente) await supabase("/auth/v1/admin/users/" + utente, "DELETE");
    await supabase("/rest/v1/rpc/rendi_invito", "POST", { codice: segno });
    throw errore;
  }
  return { fatto: true };
}


// ===== 2. LE AZIONI DELL'AMMINISTRATORE =====

// Controlla che chi chiama sia un amministratore. Restituisce il suo codice.
async function amministratore(richiesta) {
  const gettone = (richiesta.headers.get("Authorization") || "").replace(/^Bearer /, ""); // il gettone di chi chiama
  if (!gettone) throw new Rifiuto("Devi prima entrare nel sito.");
  const risposta = await fetch(INDIRIZZO + "/auth/v1/user", { headers: { apikey: SEGRETA, Authorization: "Bearer " + gettone } }); // di chi è?
  if (!risposta.ok) throw new Rifiuto("La sessione è scaduta. Ricarica la pagina ed entra di nuovo.");
  const { id } = await risposta.json();
  const righe = await supabase("/rest/v1/membri?select=ruolo&id=eq." + encodeURIComponent(id)); // il suo ruolo
  if (!righe.riuscita || !righe.dati[0] || righe.dati[0].ruolo !== "amministratore") throw new Rifiuto("Solo un amministratore può farlo.");
  return id;
}

// Controlla il codice del collega: deve essere un membro, e non chi chiama.
async function collega(id, io) {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) throw new Rifiuto("Collega non riconosciuto.");
  if (id === io) throw new Rifiuto("Non puoi farlo sul tuo account.");
  const righe = await supabase("/rest/v1/membri?select=id&id=eq." + id);
  if (!righe.riuscita || !righe.dati[0]) throw new Rifiuto("Collega non trovato.");
}

// Elimina l'account di un collega. Sparisce anche dai membri.
async function rimuovi({ id }, richiesta) {
  await collega(id, await amministratore(richiesta));
  const esito = await supabase("/auth/v1/admin/users/" + id, "DELETE");
  if (!esito.riuscita) throw new Error("elimina " + esito.stato);
  return { fatto: true };
}

// Dà a un collega una password provvisoria, casuale, e la restituisce una volta sola.
async function nuovaPassword({ id }, richiesta) {
  await collega(id, await amministratore(richiesta));
  const lettere = "abcdefghjkmnpqrstuvwxyz23456789";           // 31 segni, senza quelli che si confondono (i, l, o, 0, 1)
  let password = "";
  while (password.replace(/-/g, "").length < 16) {             // 16 segni
    const [caso] = crypto.getRandomValues(new Uint8Array(1));  // un numero casuale da 0 a 255
    if (caso >= 248) continue;                                 // scarta gli ultimi, così ogni segno ha la stessa probabilità
    if (password.length % 5 === 4) password += "-";            // un trattino ogni 4, per leggerla meglio
    password += lettere[caso % 31];
  }
  const esito = await supabase("/auth/v1/admin/users/" + id, "PUT", { password });
  if (!esito.riuscita) throw new Error("password " + esito.stato);
  return { password };
}


// ===== 3. L'INGRESSO =====

const AZIONI = { "iscriviti": iscriviti, "rimuovi": rimuovi, "nuova-password": nuovaPassword }; // che cosa sa fare

Deno.serve(async (richiesta) => {
  if (richiesta.method === "OPTIONS") return new Response(null, { status: 204, headers: INTESTAZIONI }); // il browser chiede il permesso
  try {
    if (richiesta.method !== "POST") throw new Rifiuto("Richiesta non valida.");
    const testo = await richiesta.text();                      // i dati ricevuti
    if (testo.length > 5000) throw new Rifiuto("Richiesta troppo lunga.");
    let dati;
    try { dati = JSON.parse(testo); } catch { throw new Rifiuto("Richiesta non valida."); }
    if (!dati || !Object.hasOwn(AZIONI, dati.azione)) throw new Rifiuto("Richiesta non valida.");
    return rispondi(200, await AZIONI[dati.azione](dati, richiesta)); // esegue l'azione
  } catch (errore) {
    if (errore instanceof Rifiuto) return rispondi(400, { errore: errore.message }); // spiega il motivo
    console.error(errore.message);                             // i dettagli restano nei registri di Supabase
    return rispondi(500, { errore: "Qualcosa non ha funzionato. Riprova tra poco." });
  }
});

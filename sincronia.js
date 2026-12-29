// Arceus per iPhone — sincronizzazione con il repository privato dei dati, tramite le API di GitHub.
// Ogni giro: legge il file remoto, lo unisce a quello del telefono (unisci in archivio.js), rimanda
// l'unione solo se è diversa. Il PC fa lo stesso (sincronia.py): a parità di data vince il remoto,
// così i due dispositivi arrivano sempre allo stesso file e poi si fermano.

const sincronia = (() => {
  const API = "https://api.github.com";
  const REPO = "isybey/arceus-dati";
  // I dati di prova stavano in un file loro (prova.json): non si mescolano mai con questi.
  const FILE = "arceus.json";
  const CHIAVE = "arceus-chiave-github";
  const DA_INVIARE = "arceus-da-inviare";
  const ULTIMA = "arceus-ultima-sincronia";

  let etag = null;
  let inCorso = null;
  let ancora = false;
  let timer = null;
  let problema = "";
  let avvisa = () => {};

  // Passaggio dai dati di prova a quelli veri: la copia di prova sul telefono non serve più.
  if (localStorage.getItem("arceus-dati:prova.json")) {
    for (const k of ["arceus-dati:prova.json", DA_INVIARE, ULTIMA]) localStorage.removeItem(k);
  }

  class Errore extends Error {}

  const chiave = () => localStorage.getItem(CHIAVE);
  const collegata = () => !!chiave();

  function codifica(dati) {
    const byte = new TextEncoder().encode(JSON.stringify(dati, null, 2) + "\n");
    let s = "";
    for (let i = 0; i < byte.length; i += 8192) s += String.fromCharCode(...byte.subarray(i, i + 8192));
    return btoa(s);
  }
  function decodifica(base64) {
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(base64.replace(/\s/g, "")), (c) => c.charCodeAt(0))));
  }

  // Stesso contenuto, a prescindere dall'ordine delle voci e delle chiavi.
  function impronta(dati) {
    const ordina = (v) => Array.isArray(v) ? v.map(ordina)
      : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordina(v[k])])) : v;
    const perId = (l) => ordina([...(l || [])].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)));
    return JSON.stringify([perId(dati.clienti), perId(dati.contenuti), perId(dati.persone), ordina(dati.eliminati || {})]);
  }

  async function chiedi(percorso, { token = chiave(), ...opzioni } = {}) {
    let r;
    try {
      r = await fetch(`${API}/repos/${REPO}${percorso}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
        ...opzioni,
        headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, ...opzioni.headers },
      });
    } catch {
      throw new Errore("Senza internet");
    }
    if (r.status === 401) throw new Errore("La chiave non è valida o è scaduta");
    if (r.status === 429 || (r.status === 403 && r.headers.get("x-ratelimit-remaining") === "0")) throw new Errore("GitHub chiede di aspettare un po'");
    if (r.status === 403) throw new Errore("La chiave non ha il permesso di scrivere (Contents: Read and write)");
    if (r.status >= 500) throw new Errore("GitHub non risponde");
    return r;
  }

  async function leggiRemoto(opzioni) {
    const r = await chiedi(`/contents/${FILE}`, opzioni);
    if (r.status === 304) return null;
    if (r.status === 404) throw new Errore("Nel repository non ci sono dati, o la chiave non lo vede");
    if (!r.ok) throw new Errore(`Risposta inattesa di GitHub (${r.status})`);
    const { content, encoding, sha } = await r.json();
    if (encoding !== "base64") throw new Errore("Il file dei dati è troppo grande");
    const dati = decodifica(content);
    if (!Array.isArray(dati.clienti) || !Array.isArray(dati.contenuti)) throw new Errore("Il file dei dati è rovinato");
    return { dati, sha, etag: r.headers.get("etag") };
  }

  async function giro() {
    for (let tentativo = 0; tentativo < 5; tentativo++) {
      const token = chiave();
      const fermo = !localStorage.getItem(DA_INVIARE);
      const remoto = await leggiRemoto(fermo && etag ? { headers: { "If-None-Match": etag } } : {});
      if (!remoto) return;
      // Se nel frattempo si è scollegato, non si riscrive niente.
      if (chiave() !== token) return;
      const partenza = impronta(archivio.locale());
      const uniti = archivio.unisci(remoto.dati, archivio.locale());
      etag = remoto.etag;
      if (impronta(uniti) !== impronta(remoto.dati)) {
        etag = null;
        const r = await chiedi(`/contents/${FILE}`, {
          method: "PUT",
          body: JSON.stringify({ message: "Arceus: modifiche dall'iPhone", content: codifica(uniti), sha: remoto.sha }),
        });
        // Un altro dispositivo ha salvato nel frattempo: si rilegge e si riunisce.
        if (r.status === 409 || r.status === 422) { await new Promise((ok) => setTimeout(ok, 300 + Math.random() * 700)); continue; }
        if (!r.ok) throw new Errore(`GitHub non ha accettato le modifiche (${r.status})`);
        if (chiave() !== token) return;
      }
      const ora = impronta(archivio.locale());
      if (impronta(uniti) !== ora) archivio.accogli(uniti);
      // Modifiche fatte mentre si inviava: restano da inviare, con un altro giro.
      if (ora === partenza) localStorage.removeItem(DA_INVIARE); else ancora = true;
      return;
    }
    throw new Errore("Troppe modifiche insieme: riprovo tra poco");
  }

  async function adesso() {
    if (!collegata()) return;
    if (inCorso) { ancora = true; return inCorso; }
    inCorso = (async () => {
      avvisa();
      try {
        do { ancora = false; await giro(); } while (ancora && collegata());
        if (collegata()) localStorage.setItem(ULTIMA, String(Date.now()));
        problema = "";
      } catch (e) {
        problema = e instanceof Errore ? e.message : "Sincronizzazione non riuscita";
        if (!(e instanceof Errore)) console.error(e);
      }
    })();
    try { await inCorso; } finally { inCorso = null; avvisa(); }
  }

  return {
    FILE, collegata, impronta, adesso,
    get inCorso() { return !!inCorso; },
    get problema() { return problema; },
    get daInviare() { return !!localStorage.getItem(DA_INVIARE); },
    get ultima() { return Number(localStorage.getItem(ULTIMA)) || 0; },
    suCambio(f) { avvisa = f; },
    // Dopo una modifica: si aspetta un attimo, così più tocchi di fila fanno un invio solo.
    modificato() {
      if (!collegata()) return;
      localStorage.setItem(DA_INVIARE, "1");
      clearTimeout(timer);
      timer = setTimeout(adesso, 1200);
      avvisa();
    },
    // Controlla tutto prima di salvare la chiave; il telefono parte dai dati del repository.
    async collega(testo) {
      const token = testo.trim();
      if (!token.startsWith("github_pat_")) throw new Errore("Serve una chiave «fine-grained»: comincia con github_pat_");
      const r = await chiedi("", { token });
      if (r.status === 404) throw new Errore("La chiave non vede il repository arceus-dati");
      if (!r.ok) throw new Errore(`Risposta inattesa di GitHub (${r.status})`);
      if ((await r.json()).private !== true) throw new Errore("Il repository dei dati è pubblico: deve essere privato");
      // Prova di scrittura che non cambia niente: un frammento che non entra in nessun file.
      const w = await chiedi("/git/blobs", { token, method: "POST", body: JSON.stringify({ content: "prova", encoding: "utf-8" }) });
      if (!w.ok) throw new Errore("La chiave non ha il permesso di scrivere (Contents: Read and write)");
      const remoto = await leggiRemoto({ token });
      localStorage.removeItem(DA_INVIARE);
      localStorage.setItem(CHIAVE, token);
      archivio.sostituisci(remoto.dati);
      localStorage.setItem(ULTIMA, String(Date.now()));
      etag = remoto.etag;
      problema = "";
      avvisa();
    },
    scollega() {
      clearTimeout(timer);
      archivio.dimentica();
      for (const k of [CHIAVE, DA_INVIARE, ULTIMA]) localStorage.removeItem(k);
      etag = null;
      problema = "";
      avvisa();
    },
  };
})();

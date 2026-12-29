// Arceus per iPhone — dove stanno i dati.
// Qui non c'è il server del PC: i dati stanno nella memoria del browser di questo telefono.
// app.js usa solo leggi(), versione() e scrivi(). Se il telefono è collegato (sincronia.js) i dati
// sono la copia di quelli del repository privato; se no, i dati finti di prova.

const archivio = (() => {
  const chiaveDati = () => (sincronia.collegata() ? `arceus-dati:${sincronia.FILE}` : "arceus-prova-dati");
  const CHIAVE_VERSIONE = "arceus-prova-versione";

  function dalTelefono() {
    const testo = localStorage.getItem(chiaveDati());
    return testo ? JSON.parse(testo) : null;
  }

  function sulTelefono(dati) {
    localStorage.setItem(chiaveDati(), JSON.stringify(dati));
    localStorage.setItem(CHIAVE_VERSIONE, `${Date.now()}-${Math.random()}`);
  }

  // Stesse regole di unisci() in server.py: per ogni voce vince il "modificato" più recente.
  function unisciLista(nuova, salvata, eliminati) {
    const perId = new Map();
    for (const c of [...nuova, ...salvata]) {
      if (c.id && (!perId.has(c.id) || (c.modificato || "") > (perId.get(c.id).modificato || ""))) perId.set(c.id, c);
    }
    return [...perId.values()].filter((c) => !(c.id in eliminati) || eliminati[c.id] < (c.modificato || ""));
  }

  function unisci(nuovo, salvato) {
    if (!salvato) return nuovo;
    const eliminati = { ...salvato.eliminati };
    for (const [id, ora] of Object.entries(nuovo.eliminati || {})) {
      if (ora > (eliminati[id] || "")) eliminati[id] = ora;
    }
    const limite = new Date(Date.now() - 90 * 86400000).toISOString();
    for (const id of Object.keys(eliminati)) if (eliminati[id] < limite) delete eliminati[id];
    const risultato = { ...nuovo, eliminati };
    for (const k of ["clienti", "contenuti", "persone"]) {
      risultato[k] = unisciLista(nuovo[k] || [], salvato[k] || [], eliminati);
    }
    return risultato;
  }

  return {
    unisci,
    async leggi() {
      let dati = dalTelefono();
      // Collegato ma ancora senza copia: arriva con la prima sincronizzazione.
      if (!dati && sincronia.collegata()) return archivio.locale();
      if (!dati) { dati = datiFinti(); sulTelefono(dati); }
      return dati;
    },
    async versione() { return localStorage.getItem(CHIAVE_VERSIONE); },
    async scrivi(dati) {
      const uniti = unisci(dati, dalTelefono());
      sulTelefono(uniti);
      sincronia.modificato();
      return uniti;
    },
    // Per sincronia.js.
    locale: () => dalTelefono() || { clienti: [], contenuti: [], persone: [], eliminati: {} },
    accogli(dati) { sulTelefono(unisci(dati, dalTelefono())); },
    sostituisci(dati) { sulTelefono(dati); },
    dimentica() { localStorage.removeItem(chiaveDati()); },
    ricomincia() { sulTelefono(datiFinti()); },
  };
})();

// Arceus per iPhone — dove stanno i dati.
// Qui non c'è il server del PC: i dati stanno nella memoria del browser di questo telefono.
// app.js usa solo leggi(), versione() e scrivi(): la futura sincronizzazione si aggiunge qui.

const archivio = (() => {
  const CHIAVE = "arceus-prova-dati";
  const CHIAVE_VERSIONE = "arceus-prova-versione";

  function dalTelefono() {
    const testo = localStorage.getItem(CHIAVE);
    return testo ? JSON.parse(testo) : null;
  }

  function sulTelefono(dati) {
    localStorage.setItem(CHIAVE, JSON.stringify(dati));
    localStorage.setItem(CHIAVE_VERSIONE, String(Date.now()));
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
      if (!dati) { dati = datiFinti(); sulTelefono(dati); }
      return dati;
    },
    async versione() { return localStorage.getItem(CHIAVE_VERSIONE); },
    async scrivi(dati) {
      const uniti = unisci(dati, dalTelefono());
      sulTelefono(uniti);
      return uniti;
    },
    ricomincia() { sulTelefono(datiFinti()); },
  };
})();

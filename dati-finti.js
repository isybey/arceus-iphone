// Dati inventati per la versione di prova: clienti, persone e post non esistono.
// Le date sono calcolate da oggi, così il calendario è sempre pieno.

function datiFinti() {
  const ora = new Date().toISOString();
  const giorno = (n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const clienti = [
    { id: "finto-caffe", nome: "Caffè Inventato", colore: "#E3896F" },
    { id: "finto-fiori", nome: "Fioraio di Prova", colore: "#86C99A" },
    { id: "finto-libri", nome: "Libreria Finta", colore: "#B79CE0" },
  ].map((c) => ({ ...c, modificato: ora }));

  // giorno, ora, cliente, titolo, formato, stato, piattaforme, caption, hashtag
  const righe = [
    [-13, "18:00", "caffe", "Il nuovo menù", "Carosello", "pubblicato", ["instagram", "facebook"]],
    [-9, "12:30", "fiori", "Bouquet della settimana", "Post", "pubblicato", ["instagram"]],
    [-6, "19:00", "libri", "Tre libri per l'inverno", "Reel", "pubblicato", ["instagram", "youtube"]],
    [-3, "17:30", "caffe", "Dietro il bancone", "Reel", "pubblicato", ["instagram"]],
    [-1, "10:00", "fiori", "Come curare le orchidee", "Carosello", "pronto", ["instagram", "facebook"], "Poca acqua, tanta luce e un po' di pazienza."],
    [0, "09:00", "libri", "Buongiorno con una citazione", "Story", "pubblicato", ["instagram"]],
    [0, "23:30", "caffe", "La cioccolata calda è tornata", "Reel", "programmato", ["instagram", "facebook"], "Densa, fondente e con tanta panna.\nVieni a provarla!", "#cioccolata #caffeinventato"],
    [0, "", "fiori", "Idee per la tavola", "Carosello", "lavorazione", ["instagram", "linkedin"], "", "", "Mancano le foto definitive."],
    [1, "18:30", "libri", "Gruppo di lettura", "Post", "pronto", ["facebook", "instagram"], "Ci vediamo giovedì sera, tra gli scaffali.", "#leggere"],
    [2, "12:00", "caffe", "Quiz sul caffè", "Story", "idea", ["instagram"]],
    [4, "17:00", "fiori", "Un minuto in negozio", "Reel", "lavorazione", ["instagram", "youtube"]],
    [6, "19:00", "libri", "Le novità in vetrina", "Carosello", "programmato", ["instagram"]],
    [6, "20:00", "caffe", "Aperitivo del sabato", "Post", "pronto", ["facebook"]],
    [9, "11:00", "fiori", "Piante che resistono a tutto", "Carosello", "idea", ["instagram"]],
    [13, "18:00", "libri", "Intervista al libraio", "Video", "idea", ["youtube", "linkedin"]],
    [18, "17:30", "caffe", "La ricetta del mese", "Reel", "idea", ["instagram"]],
  ];
  const contenuti = righe.map(([g, oraUscita, cl, titolo, formato, stato, piattaforme, caption = "", hashtag = "", note = ""], i) => ({
    id: `finto-${i + 1}`, titolo, cliente: `finto-${cl}`, data: giorno(g), ora: oraUscita, piattaforme, formato, stato,
    uscite: ["programmato", "pubblicato"].includes(stato) ? Object.fromEntries(piattaforme.map((p) => [p, stato])) : {},
    caption, hashtag, media: "", note, creato: ora, modificato: ora,
  }));
  const persone = [
    ["Anna", "Esempio", "@anna.esempio", "caffe"],
    ["Marco", "Prova", "@marco.prova", "caffe"],
    ["Lia", "Finta", "@lia.finta", "libri"],
  ].map(([nome, cognome, account, cl], i) => ({ id: `finta-persona-${i + 1}`, nome, cognome, account, cliente: `finto-${cl}`, modificato: ora }));
  return { clienti, contenuti, persone, eliminati: {} };
}

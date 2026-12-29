// Arceus per iPhone — solo quello che serve al telefono; il resto è app.js.

// Tema chiaro o scuro come quello dell'iPhone.
const temaScuro = window.matchMedia("(prefers-color-scheme: dark)");
function applicaTema() {
  document.documentElement.classList.toggle("scuro", temaScuro.matches);
  document.querySelector('meta[name="theme-color"]').content = temaScuro.matches ? "#17171A" : "#F3F3F5";
}
applicaTema();
temaScuro.addEventListener("change", applicaTema);

// Un tocco fuori dal menu lo chiude (iOS non sempre simula il clic del mouse).
document.addEventListener("touchstart", (e) => {
  if (!e.target.closest("#menu-contestuale")) chiudiMenu();
}, { passive: true });

// Strisciare di lato sul calendario cambia mese.
{
  let inizio = null;
  const griglia = $("griglia");
  griglia.addEventListener("touchstart", (e) => {
    inizio = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  griglia.addEventListener("touchend", (e) => {
    if (!inizio) return;
    const dx = e.changedTouches[0].clientX - inizio.x;
    const dy = e.changedTouches[0].clientY - inizio.y;
    inizio = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.8) cambiaMese(dx < 0 ? 1 : -1);
  });
}

$("ricomincia-prova").onclick = async () => {
  if (!confirm("Rimettere i dati finti di partenza? Le modifiche di prova vanno perse.")) return;
  archivio.ricomincia();
  stato.filtro = "tutti";
  await ricaricaDati();
  avviso("Dati finti ripristinati");
};

// Uso senza internet: solo su https o localhost.
if ("serviceWorker" in navigator && window.isSecureContext && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
navigator.storage?.persist?.().catch(() => {});

// ---------- Collegamento con il PC ----------

const formatoOra = new Intl.DateTimeFormat("it-IT", { hour: "2-digit", minute: "2-digit" });
const formatoGiornoOra = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function testoSincronia() {
  if (!sincronia.collegata()) return "Non collegato · dati finti";
  if (sincronia.inCorso) return "Sincronizzo…";
  if (sincronia.problema) return `${sincronia.problema}${sincronia.daInviare ? " · modifiche da inviare" : ""}`;
  if (sincronia.daInviare) return "Modifiche da inviare";
  if (!sincronia.ultima) return "In attesa dei dati…";
  const quando = new Date(sincronia.ultima);
  const oggi = iso(quando) === iso(new Date());
  return `✓ Sincronizzato ${oggi ? `alle ${formatoOra.format(quando)}` : formatoGiornoOra.format(quando)}`;
}

function disegnaCollegamento() {
  const si = sincronia.collegata();
  $("stato-sincronia").textContent = testoSincronia();
  $("apri-collegamento").textContent = si ? "Collegamento" : "Collega al PC";
  $("ricomincia-prova").hidden = si;
  $("collegamento-testo").textContent = si ? testoSincronia()
    : "Incolla la chiave che apre solo il repository arceus-dati. Resta su questo telefono e i dati finti di partenza vengono sostituiti da quelli del repository.";
  $("campo-chiave").hidden = $("collega-ora").hidden = si;
  $("sincronizza-ora").hidden = $("scollega").hidden = !si;
}

function erroreCollegamento(testo) {
  $("collegamento-errore").textContent = testo;
  $("collegamento-errore").hidden = !testo;
}

// Rilegge tutto anche a finestra aperta: serve solo quando cambia la fonte dei dati.
async function cambiaFonte() {
  stato.filtro = "tutti";
  await ricaricaDati();
}

sincronia.suCambio(() => {
  disegnaCollegamento();
  controllaVersione();
});
$("apri-collegamento").onclick = () => {
  erroreCollegamento("");
  disegnaCollegamento();
  $("collegamento").showModal();
};
$("chiudi-collegamento").onclick = () => $("collegamento").close();
$("collegamento").addEventListener("close", () => { $("modulo-collegamento").elements.chiave.value = ""; controllaVersione(); });
$("modulo-collegamento").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (sincronia.collegata() || $("collega-ora").disabled) return;
  erroreCollegamento("");
  $("collega-ora").disabled = true;
  try {
    await sincronia.collega($("modulo-collegamento").elements.chiave.value);
    await cambiaFonte();
    $("collegamento").close();
    avviso("Telefono collegato");
  } catch (errore) {
    erroreCollegamento(`${errore.message}.`);
  } finally {
    $("collega-ora").disabled = false;
  }
});
$("sincronizza-ora").onclick = () => sincronia.adesso();
$("scollega").onclick = async () => {
  if (!confirm(sincronia.daInviare
    ? "Ci sono modifiche non ancora inviate: scollegando si perdono. Scollegare lo stesso?"
    : "Togliere la chiave e la copia dei dati da questo telefono? Nel repository resta tutto.")) return;
  sincronia.scollega();
  await cambiaFonte();
  $("collegamento").close();
};

// Quando: all'apertura, tornando sull'app, quando torna la rete e ogni minuto mentre è aperta.
disegnaCollegamento();
sincronia.adesso();
document.addEventListener("visibilitychange", () => { if (!document.hidden || sincronia.daInviare) sincronia.adesso(); });
window.addEventListener("online", () => sincronia.adesso());
setInterval(() => { if (!document.hidden) sincronia.adesso(); }, 60_000);

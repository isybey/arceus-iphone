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

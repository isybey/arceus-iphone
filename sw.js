// Tiene una copia dell'app sul telefono, così si apre anche senza internet.
// Con la rete prende sempre i file nuovi; senza, usa la copia. I dati non passano da qui.
const COPIA = "arceus-iphone-3";
const FILE = ["./", "index.html", "style.css", "iphone.css", "dati-finti.js", "archivio.js", "sincronia.js", "tema.js", "app.js", "iphone.js",
  "manifest.webmanifest", "arceus.svg", "apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(COPIA).then((c) => c.addAll(FILE.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  // Solo le copie di Arceus: sullo stesso indirizzo potrebbero esserci altre app.
  e.waitUntil(caches.keys()
    .then((nomi) => Promise.all(nomi.filter((n) => n.startsWith("arceus-iphone-") && n !== COPIA).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const copia = await caches.open(COPIA);
    try {
      const r = await fetch(e.request, { cache: "no-cache", signal: AbortSignal.timeout(4000) });
      if (r.ok) await copia.put(e.request, r.clone());
      return r;
    } catch {
      return (await copia.match(e.request, { ignoreSearch: true })) || Response.error();
    }
  })());
});

// Arceus — calendario dei contenuti social. COPIA PER IPHONE: dati in archivio.js, non sul server del PC.
// I dati vivono su iCloud Drive (Arceus/arceus.json), condivisi tra Mac e iPhone.
// Ogni modifica salva subito: chi salva unisce i dati contenuto per contenuto
// (vince il "modificato" più recente, le eliminazioni restano in "eliminati")
// e restituisce il risultato, che la pagina adotta.
// Nelle app lettura e salvataggio passano dalla finestra (schema arceus:// e
// messaggi "arceus"); nel browser passano dal server locale (server.py).

const nativo = window.webkit?.messageHandlers?.arceus;

const PIATTAFORME = [
  { id: "instagram", nome: "Instagram" },
  { id: "facebook", nome: "Facebook" },
  { id: "linkedin", nome: "LinkedIn" },
  { id: "youtube", nome: "YouTube" },
];
const FORMATI = ["Post", "Carosello", "Reel", "Story", "Video", "Short", "Articolo"];
const STATI = [
  { id: "idea", nome: "Idea" },
  { id: "lavorazione", nome: "In lavorazione" },
  { id: "pronto", nome: "Pronto" },
  { id: "programmato", nome: "Programmato" },
  { id: "pubblicato", nome: "Pubblicato" },
];
// Tavolozza proposta per i clienti: toni tenui che reggono sia il pallino sia lo sfondo delle voci.
const COLORI_CLIENTI = ["#6F9CEB", "#E3896F", "#86C99A", "#B79CE0", "#E897B5", "#6CC3C1", "#E2B45F", "#9AA5B8"];
const GIORNI_SETTIMANA = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];
const VOCI_PER_GIORNO = 3;

const formatoMese = new Intl.DateTimeFormat("it-IT", { month: "long", year: "numeric" });
const formatoGiorno = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long" });
const formatoGiornoAnno = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

const stato = {
  dati: { clienti: [], contenuti: [] },
  mese: primoDelMese(new Date()),
  selezionato: iso(new Date()),
  filtro: "tutti",
  inModifica: null,
};

const $ = (id) => document.getElementById(id);

// ---------- Date ----------

function pad(n) { return String(n).padStart(2, "0"); }
function iso(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function daIso(s) { const [a, m, g] = s.split("-").map(Number); return new Date(a, m - 1, g); }
function primoDelMese(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function spostaGiorni(s, n) { const d = daIso(s); d.setDate(d.getDate() + n); return iso(d); }
function maiuscola(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// ---------- Utilità ----------

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function cliente(id) {
  return stato.dati.clienti.find((c) => c.id === id) || { id, nome: id || "Senza cliente", colore: "#A0A0A8" };
}

function nomePiattaforma(id) { return (PIATTAFORME.find((p) => p.id === id) || { nome: id }).nome; }
function nomeStato(id) { return (STATI.find((s) => s.id === id) || { nome: id }).nome; }

// ---------- Uscite per piattaforma ----------
// Ogni contenuto ha in "uscite" lo stato di ogni piattaforma: "programmato" o "pubblicato"
// (assente = da fare). Lo "stato" generale ne segue: Pubblicato solo se lo è ovunque.

const USCITE = [
  { id: "dafare", nome: "Da fare", segno: "" },
  { id: "programmato", nome: "Programmato", segno: "◷ " },
  { id: "pubblicato", nome: "Pubblicato", segno: "✓ " },
];

// Copia delle uscite; i contenuti di prima (senza "uscite") le ricavano dallo stato generale.
function usciteDi(c) {
  if (c.uscite) return { ...c.uscite };
  const tutte = ["programmato", "pubblicato"].includes(c.stato) ? c.stato : null;
  return tutte ? Object.fromEntries((c.piattaforme || []).map((p) => [p, tutte])) : {};
}

function contaUscite(piattaforme, uscite) {
  return {
    n: piattaforme.length,
    pub: piattaforme.filter((p) => uscite[p] === "pubblicato").length,
    prog: piattaforme.filter((p) => uscite[p] === "programmato").length,
  };
}

// Stato generale dalle uscite; se nessuna piattaforma è uscita resta la fase di preparazione.
function statoDaUscite(piattaforme, uscite, attuale) {
  const { n, pub, prog } = contaUscite(piattaforme, uscite);
  if (n && pub === n) return "pubblicato";
  if (pub + prog > 0) return "programmato";
  return ["programmato", "pubblicato"].includes(attuale) ? "pronto" : attuale;
}

// Uscite coerenti con uno stato scelto a mano: Programmato non tocca quelle già pubblicate.
function usciteDaStato(piattaforme, uscite, statoScelto) {
  if (statoScelto === "pubblicato") return Object.fromEntries(piattaforme.map((p) => [p, "pubblicato"]));
  if (statoScelto === "programmato") {
    return Object.fromEntries(piattaforme.map((p) => [p, uscite[p] === "pubblicato" ? "pubblicato" : "programmato"]));
  }
  return {};
}

function pubblicatoInParte(c) {
  const { n, pub } = contaUscite(c.piattaforme || [], usciteDi(c));
  return pub > 0 && pub < n;
}

// Etichetta dello stato: con più piattaforme dice quante sono già uscite.
function etichettaStato(c) {
  const { n, pub, prog } = contaUscite(c.piattaforme || [], usciteDi(c));
  if (n > 1 && pub > 0 && pub < n) return { classe: "pubblicato parziale", testo: `Pubblicato su ${pub} di ${n}` };
  if (n > 1 && prog > 0 && pub + prog < n) return { classe: "programmato parziale", testo: `Programmato su ${prog} di ${n}` };
  return { classe: c.stato, testo: nomeStato(c.stato) };
}

// ---------- Ritardi ----------

// Momento dell'uscita: l'ora indicata, oppure (senza ora) la fine della giornata.
function momentoUscita(c) {
  const d = daIso(c.data);
  if (c.ora) {
    const [h, m] = c.ora.split(":").map(Number);
    d.setHours(h, m, 0, 0);
  } else {
    d.setHours(23, 59, 59, 999);
  }
  return d;
}

function piattaformeDaFare(c) {
  const uscite = usciteDi(c);
  return (c.piattaforme || []).filter((p) => !uscite[p]);
}

// In ritardo: il momento è passato e qualche piattaforma è ancora da fare.
function inRitardo(c, ora = new Date()) {
  if (momentoUscita(c) > ora) return false;
  return (c.piattaforme || []).length ? piattaformeDaFare(c).length > 0 : c.stato !== "pubblicato";
}

function contenutiDel(giorno) {
  return stato.dati.contenuti
    .filter((c) => c.data === giorno && (stato.filtro === "tutti" || c.cliente === stato.filtro))
    .sort((a, b) => (a.ora || "99:99").localeCompare(b.ora || "99:99") || a.titolo.localeCompare(b.titolo));
}

function avviso(testo) {
  const el = $("avviso");
  el.textContent = testo;
  el.classList.add("visibile");
  clearTimeout(avviso.timer);
  avviso.timer = setTimeout(() => el.classList.remove("visibile"), 3200);
}

// ---------- Server ----------

async function carica() {
  try {
    stato.dati = await archivio.leggi();
  } catch {
    avviso("Non riesco a leggere i dati di Arceus.");
  }
  disegna();
}

// Chiamata dall'app quando il file è cambiato su un altro dispositivo.
async function ricaricaDati() {
  try {
    stato.dati = await archivio.leggi();
    disegna();
  } catch {}
}

// Nel browser (iPhone) nessuno avvisa la pagina quando il file cambia sul Mac: ogni pochi
// secondi, e ogni volta che si torna sulla pagina, si chiede la versione del file.
let versioneVista = null;
async function controllaVersione() {
  // Con una finestra aperta si aspetta: i dati non devono cambiare sotto a quello che stai scrivendo.
  if (nativo || document.hidden || document.querySelector("dialog[open]")) return;
  try {
    const versione = await archivio.versione();
    if (versioneVista !== null && versione !== versioneVista) await ricaricaDati();
    versioneVista = versione;
  } catch {}
}
if (!nativo) {
  setInterval(controllaVersione, 5000);
  document.addEventListener("visibilitychange", controllaVersione);
}

// Su Windows (windows/arceus_windows.py) la pagina è aperta in una finestra di Edge e i comandi
// dell'icona vicino all'orologio (apri un giorno, nuovo contenuto…) arrivano chiedendoli al server.
const suWindows = !nativo && new URLSearchParams(location.search).get("finestra") === "windows";

function eseguiComando(comando) {
  if (!comando) return;
  const giorno = comando.match(/^giorno:(\d{4}-\d{2}-\d{2})$/);
  if (giorno) seleziona(giorno[1]);
  else if (comando === "oggi") seleziona(iso(new Date()));
  else if (comando === "nuovo") { seleziona(iso(new Date())); apriEditor(); }
  else if (comando === "piano") apriPiano();
  else if (comando === "clienti") apriClienti();
}

async function chiediComando() {
  try {
    const r = await fetch("/api/comando");
    if (r.ok) eseguiComando((await r.json()).comando);
  } catch {}
}

// A finestra ridotta a icona Edge rallenta i timer: appena torna visibile si chiede subito.
function ascoltaWindows() {
  setInterval(chiediComando, 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) chiediComando(); });
  window.addEventListener("focus", chiediComando);
}

function adesso() { return new Date().toISOString(); }

async function salva() {
  try {
    let unito;
    if (nativo) {
      unito = JSON.parse(await nativo.postMessage({ azione: "salva", dati: JSON.stringify(stato.dati) }));
    } else {
      unito = await archivio.scrivi(stato.dati);
    }
    stato.dati = unito;
    disegna();
  } catch {
    avviso("Modifica NON salvata: riprova o riapri Arceus.");
  }
}

async function copiaNegliAppunti(testo) {
  if (nativo) return nativo.postMessage({ azione: "copia", testo });
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(testo);
  // Safari su http (la versione per iPhone servita dal Mac) non ha navigator.clipboard: si copia "a mano".
  const area = document.createElement("textarea");
  area.value = testo;
  area.setAttribute("readonly", "");
  area.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  document.body.appendChild(area);
  area.select();
  area.setSelectionRange(0, testo.length);
  document.execCommand("copy");
  area.remove();
}

function nuovoId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

// ---------- Disegno ----------

function disegna() {
  disegnaFiltri();
  disegnaCalendario();
  disegnaPannello();
}

function disegnaFiltri() {
  const voci = [{ id: "tutti", nome: "Tutti" }, ...stato.dati.clienti];
  $("filtri").innerHTML = voci.map((c) => `
    <button class="filtro ${stato.filtro === c.id ? "attivo" : ""}" data-filtro="${esc(c.id)}" role="tab"
            aria-selected="${stato.filtro === c.id}">
      ${c.colore ? `<span class="punto" style="--c:${esc(c.colore)}"></span>` : ""}${esc(c.nome)}
    </button>`).join("");
}

function disegnaCalendario() {
  const mese = stato.mese;
  $("mese-titolo").textContent = maiuscola(formatoMese.format(mese));

  const sfasamento = (mese.getDay() + 6) % 7; // lunedì = 0
  const giorniNelMese = new Date(mese.getFullYear(), mese.getMonth() + 1, 0).getDate();
  const settimane = Math.ceil((sfasamento + giorniNelMese) / 7);
  const oggi = iso(new Date());

  const celle = [];
  for (let i = 0; i < settimane * 7; i++) {
    const d = new Date(mese.getFullYear(), mese.getMonth(), 1 - sfasamento + i);
    const giorno = iso(d);
    const voci = contenutiDel(giorno);
    const classi = ["giorno"];
    if (d.getMonth() !== mese.getMonth()) classi.push("fuori");
    if (giorno === oggi) classi.push("oggi");
    if (giorno === stato.selezionato) classi.push("selezionato");

    celle.push(`
      <div class="${classi.join(" ")}" data-giorno="${giorno}" tabindex="-1" role="button"
           aria-label="${esc(formatoGiorno.format(d))}, ${voci.length} contenuti">
        <div class="giorno-testa">
          <span class="numero">${d.getDate()}</span>
          ${voci.length ? `<span class="conteggio">${voci.length}</span>` : ""}
        </div>
        <div class="voci">
          ${voci.slice(0, VOCI_PER_GIORNO).map((c) => `
            <div class="voce ${c.stato === "pubblicato" ? "pubblicato" : ""} ${inRitardo(c) ? "ritardo" : ""}" data-id="${esc(c.id)}" style="--c:${esc(cliente(c.cliente).colore)}"
                 title="${esc(cliente(c.cliente).nome)} · ${esc(c.titolo)}">
              ${inRitardo(c) ? `<span class="segno-ritardo" title="In ritardo">!</span>` : ""}${pubblicatoInParte(c) ? `<span class="parziale" title="Pubblicato solo su alcune piattaforme">◐</span>` : ""}${c.ora ? `<span class="ora">${esc(c.ora)}</span>` : ""}${esc(c.titolo)}
            </div>`).join("")}
        </div>
        ${voci.length > VOCI_PER_GIORNO ? `<div class="altre">+${voci.length - VOCI_PER_GIORNO} altri</div>` : ""}
      </div>`);
  }

  $("settimana-testa").innerHTML = GIORNI_SETTIMANA.map((g) => `<span>${g}</span>`).join("");
  const griglia = $("griglia");
  griglia.style.setProperty("--settimane", settimane);
  griglia.innerHTML = celle.join("");
}

function disegnaPannello() {
  const giorno = stato.selezionato;
  const d = daIso(giorno);
  const oggi = iso(new Date());
  const etichette = { [oggi]: "Oggi", [spostaGiorni(oggi, 1)]: "Domani", [spostaGiorni(oggi, -1)]: "Ieri" };
  const stessoAnno = d.getFullYear() === new Date().getFullYear();

  $("giorno-etichetta").textContent = etichette[giorno] || "";
  $("giorno-titolo").textContent = (stessoAnno ? formatoGiorno : formatoGiornoAnno).format(d);

  const voci = contenutiDel(giorno);
  const corpo = $("giorno-corpo");

  if (!voci.length) {
    $("giorno-riepilogo").textContent = "Nessun contenuto in programma";
    corpo.innerHTML = `
      <div class="vuoto">
        <img src="arceus.svg" alt="">
        <p>Niente da pubblicare${stato.filtro !== "tutti" ? ` per ${esc(cliente(stato.filtro).nome)}` : ""}.</p>
      </div>`;
    return;
  }

  // Raggruppa per cliente, nell'ordine in cui i clienti sono elencati.
  const ordine = stato.dati.clienti.map((c) => c.id);
  const gruppi = new Map();
  for (const c of voci) {
    if (!gruppi.has(c.cliente)) gruppi.set(c.cliente, []);
    gruppi.get(c.cliente).push(c);
  }
  const chiavi = [...gruppi.keys()].sort((a, b) => {
    const ia = ordine.indexOf(a), ib = ordine.indexOf(b);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
  });

  const pubblicati = voci.filter((c) => c.stato === "pubblicato").length;
  const parti = [`${voci.length} ${voci.length === 1 ? "contenuto" : "contenuti"}`];
  if (chiavi.length > 1) parti.push(`${chiavi.length} clienti`);
  if (pubblicati) parti.push(`${pubblicati} ${pubblicati === 1 ? "pubblicato" : "pubblicati"}`);
  const ritardi = voci.filter((c) => inRitardo(c)).length;
  if (ritardi) parti.push(`${ritardi} in ritardo`);
  $("giorno-riepilogo").textContent = parti.join(" · ");

  corpo.innerHTML = chiavi.map((id) => {
    const cl = cliente(id);
    const elenco = gruppi.get(id);
    return `
      <section class="gruppo">
        <div class="gruppo-testa">
          <span class="punto" style="--c:${esc(cl.colore)}"></span>${esc(cl.nome)}
          <span class="n">${elenco.length}</span>
        </div>
        ${elenco.map((c) => scheda(c, cl)).join("")}
      </section>`;
  }).join("");
}

function scheda(c, cl) {
  const linkSicuro = /^https?:\/\//i.test(c.media || "");
  const uscite = usciteDi(c);
  const etichetta = etichettaStato(c);
  return `
    <article class="scheda ${c.stato === "pubblicato" ? "pubblicato" : ""}" data-id="${esc(c.id)}" style="--c:${esc(cl.colore)}">
      <div class="scheda-ora ${c.ora ? "" : "vuota"}">${c.ora ? esc(c.ora) : "—"}</div>
      <div>
        <div class="scheda-titolo">${esc(c.titolo)}</div>
        <div class="meta">
          ${(c.piattaforme || []).map((p) => {
            const u = USCITE.find((x) => x.id === (uscite[p] || "dafare"));
            return `<button class="chip piatt piatt-${u.id}" data-azione="uscita" data-piattaforma="${esc(p)}"
                            title="${esc(nomePiattaforma(p))}: ${u.nome.toLowerCase()} — clic per cambiare">${u.segno}${esc(nomePiattaforma(p))}</button>`;
          }).join("")}
          ${c.formato ? `<span class="chip">${esc(c.formato)}</span>` : ""}
          <span class="chip stato ${etichetta.classe.split(" ").map((x) => `stato-${esc(x)}`).join(" ")}">${esc(etichetta.testo)}</span>
          ${inRitardo(c) ? `<span class="chip ritardo" title="Il momento dell'uscita è passato e qualche piattaforma è ancora da fare">In ritardo</span>` : ""}
        </div>
        ${c.caption ? `<p class="caption">${esc(c.caption)}</p>` : ""}
        ${c.hashtag ? `<p class="hashtag">${esc(c.hashtag)}</p>` : ""}
        ${c.note ? `<p class="nota">${esc(c.note)}</p>` : ""}
        <div class="azioni">
          ${c.caption || c.hashtag ? `<button class="mini" data-azione="copia">Copia testo</button>` : ""}
          ${linkSicuro ? `<a class="mini" href="${esc(c.media)}" target="_blank" rel="noopener">Apri media</a>` : ""}
          ${c.stato !== "pubblicato" ? `<button class="mini" data-azione="pubblicato">Segna pubblicato</button>` : ""}
        </div>
      </div>
    </article>`;
}

// ---------- Selezione ----------

function seleziona(giorno) {
  stato.selezionato = giorno;
  const d = daIso(giorno);
  if (d.getFullYear() !== stato.mese.getFullYear() || d.getMonth() !== stato.mese.getMonth()) {
    stato.mese = primoDelMese(d);
    disegnaCalendario();
  } else {
    // Stesso mese: sposta solo l'evidenziazione, così il doppio clic resta sulla stessa cella.
    for (const cella of $("griglia").querySelectorAll(".giorno")) {
      cella.classList.toggle("selezionato", cella.dataset.giorno === giorno);
    }
  }
  disegnaPannello();
}

function cambiaMese(delta) {
  stato.mese = new Date(stato.mese.getFullYear(), stato.mese.getMonth() + delta, 1);
  // Tiene il giorno selezionato dentro il mese visibile.
  const sel = daIso(stato.selezionato);
  const ultimo = new Date(stato.mese.getFullYear(), stato.mese.getMonth() + 1, 0).getDate();
  stato.selezionato = iso(new Date(stato.mese.getFullYear(), stato.mese.getMonth(), Math.min(sel.getDate(), ultimo)));
  disegnaCalendario();
  disegnaPannello();
}

// ---------- Editor ----------

function preparaEditor() {
  $("scelta-piattaforme").innerHTML = PIATTAFORME.map((p) => `
    <label class="scelta"><input type="checkbox" name="piattaforme" value="${p.id}">${p.nome}</label>`).join("");
  $("scelta-formato").innerHTML = `<option value="">—</option>` + FORMATI.map((f) => `<option>${f}</option>`).join("");
  $("scelta-stato").innerHTML = STATI.map((s) => `<option value="${s.id}">${s.nome}</option>`).join("");
}

// Uscite per piattaforma mentre il modulo è aperto.
let usciteBozza = {};

function piattaformeScelte() {
  return [...$("modulo").querySelectorAll('input[name="piattaforme"]:checked')].map((b) => b.value);
}

function disegnaUscite() {
  const scelte = piattaformeScelte();
  $("campo-uscite").hidden = !scelte.length;
  $("uscite").innerHTML = scelte.map((p) => `
    <div class="uscita-riga">
      <span class="uscita-nome">${esc(nomePiattaforma(p))}</span>
      <div class="segmenti" role="radiogroup" aria-label="Uscita su ${esc(nomePiattaforma(p))}">
        ${USCITE.map((u) => `
          <label class="segmento segmento-${u.id}">
            <input type="radio" name="uscita-${esc(p)}" value="${u.id}" data-piattaforma="${esc(p)}"
                   ${(usciteBozza[p] || "dafare") === u.id ? "checked" : ""}>${u.segno}${u.nome}
          </label>`).join("")}
      </div>
    </div>`).join("");
}

// Le uscite cambiate a mano aggiornano lo stato generale del modulo.
function statoDaBozza() {
  const select = $("modulo").elements.stato;
  select.value = statoDaUscite(piattaformeScelte(), usciteBozza, select.value);
}

// Con `duplica` il modulo parte da una copia di `contenuto` e al salvataggio ne crea uno nuovo.
function apriEditor(contenuto, { duplica = false } = {}) {
  if (!stato.dati.clienti.length) {
    apriClienti("Prima aggiungi almeno un cliente.");
    return;
  }
  const nuovo = !contenuto || duplica;
  stato.inModifica = nuovo ? null : contenuto.id;
  const c = contenuto ? { ...contenuto } : {
    titolo: "",
    cliente: stato.filtro !== "tutti" ? stato.filtro : (stato.dati.clienti[0] || {}).id,
    data: stato.selezionato,
    ora: "",
    piattaforme: ["instagram"],
    formato: "",
    stato: "idea",
    caption: "", hashtag: "", media: "", note: "",
  };
  // La copia di un contenuto già uscito (anche solo in parte) riparte da "Idea", senza uscite.
  if (duplica) {
    c.uscite = {};
    if (["programmato", "pubblicato"].includes(c.stato)) c.stato = "idea";
  }
  usciteBozza = usciteDi(c);

  $("scelta-cliente").innerHTML = stato.dati.clienti.map((cl) => `
    <label class="scelta"><input type="radio" name="cliente" value="${esc(cl.id)}" ${cl.id === c.cliente ? "checked" : ""} required>
      <span class="punto" style="--c:${esc(cl.colore)}"></span>${esc(cl.nome)}</label>`).join("");

  const f = $("modulo");
  for (const campo of ["titolo", "data", "ora", "formato", "stato", "caption", "hashtag", "media", "note"]) {
    f.elements[campo].value = c[campo] || "";
  }
  if (!f.elements.stato.value) f.elements.stato.value = "idea";
  for (const box of f.querySelectorAll('input[name="piattaforme"]')) {
    box.checked = (c.piattaforme || []).includes(box.value);
  }
  disegnaUscite();

  campoTag = "caption";
  $("editor-titolo").textContent = duplica ? "Duplica contenuto" : nuovo ? "Nuovo contenuto" : "Modifica contenuto";
  $("elimina").hidden = nuovo;
  $("editor").showModal();
  // Duplicando, di solito la prima cosa da cambiare è il giorno.
  (duplica ? f.elements.data : f.elements.titolo).focus();
}

async function salvaEditor(evento) {
  evento.preventDefault();
  const f = $("modulo");
  const valori = {
    titolo: f.elements.titolo.value.trim(),
    cliente: (f.querySelector('input[name="cliente"]:checked') || {}).value || "",
    data: f.elements.data.value,
    ora: f.elements.ora.value,
    piattaforme: piattaformeScelte(),
    formato: f.elements.formato.value,
    stato: f.elements.stato.value,
    caption: f.elements.caption.value.trim(),
    hashtag: f.elements.hashtag.value.trim(),
    media: f.elements.media.value.trim(),
    note: f.elements.note.value.trim(),
  };
  valori.uscite = Object.fromEntries(Object.entries(usciteBozza).filter(([p]) => valori.piattaforme.includes(p)));
  if (!valori.titolo || !valori.data) return;

  if (stato.inModifica) {
    const i = stato.dati.contenuti.findIndex((c) => c.id === stato.inModifica);
    if (i >= 0) stato.dati.contenuti[i] = { ...stato.dati.contenuti[i], ...valori, modificato: adesso() };
    // Eliminato da un altro dispositivo mentre lo modificavi: la tua modifica è più recente e lo tiene.
    else stato.dati.contenuti.push({ id: stato.inModifica, creato: adesso(), ...valori, modificato: adesso() });
  } else {
    stato.dati.contenuti.push({ id: nuovoId(), creato: adesso(), ...valori, modificato: adesso() });
  }
  $("editor").close();
  stato.selezionato = valori.data;
  stato.mese = primoDelMese(daIso(valori.data));
  disegna();
  await salva();
}

async function eliminaContenuto(id = stato.inModifica) {
  const c = stato.dati.contenuti.find((x) => x.id === id);
  if (!c || !confirm(`Eliminare «${c.titolo}»?`)) return;
  stato.dati.contenuti = stato.dati.contenuti.filter((x) => x.id !== c.id);
  stato.dati.eliminati = { ...stato.dati.eliminati, [c.id]: adesso() };
  if ($("editor").open) $("editor").close();
  disegna();
  await salva();
}

async function segnaPubblicato(c) {
  c.uscite = usciteDaStato(c.piattaforme || [], {}, "pubblicato");
  c.stato = "pubblicato";
  c.pubblicato = adesso();
  c.modificato = adesso();
  disegna();
  await salva();
}

// ---------- Clienti ----------

// Copia di lavoro dei clienti mentre la finestra è aperta: si applica solo con "Salva".
let bozzaClienti = [];

function apriClienti(messaggio = "") {
  bozzaClienti = stato.dati.clienti.map((c) => ({ ...c }));
  if (!bozzaClienti.length) aggiungiCliente({ disegna: false });
  mostraErroreClienti(messaggio);
  disegnaClienti();
  $("clienti").showModal();
  if (!stato.dati.clienti.length) $("elenco-clienti").querySelector(".cliente-nome")?.focus();
}

function mostraErroreClienti(testo) {
  $("clienti-errore").textContent = testo;
  $("clienti-errore").hidden = !testo;
}

function quantiContenuti(id) {
  return stato.dati.contenuti.filter((c) => c.cliente === id).length;
}

function disegnaClienti() {
  if (!bozzaClienti.length) {
    $("elenco-clienti").innerHTML = `<p class="nessun-cliente">Nessun cliente.</p>`;
    return;
  }
  $("elenco-clienti").innerHTML = bozzaClienti.map((c, i) => {
    const n = c.nuovo ? 0 : quantiContenuti(c.id);
    const tavolozza = c.aperto ? `
      <div class="tavolozza">
        ${COLORI_CLIENTI.map((col) => `
          <button type="button" class="campione ${col.toLowerCase() === c.colore.toLowerCase() ? "scelto" : ""}"
                  style="--c:${col}" data-colore="${col}" aria-label="Colore ${col}"></button>`).join("")}
        <label class="campione altro" title="Altro colore">+
          <input type="color" value="${esc(c.colore)}" data-azione="personalizzato" aria-label="Altro colore">
        </label>
      </div>` : "";
    return `
      <div class="cliente-riga" data-i="${i}">
        <div class="cliente-campi">
          <button type="button" class="campione" style="--c:${esc(c.colore)}" data-azione="colori"
                  title="Cambia colore" aria-label="Cambia colore"></button>
          <input class="cliente-nome" value="${esc(c.nome)}" placeholder="Nome del cliente" aria-label="Nome del cliente"
                 autocomplete="off">
          <span class="cliente-n">${n ? `${n} ${n === 1 ? "contenuto" : "contenuti"}` : ""}</span>
          <button type="button" class="btn-icona" data-azione="togli" aria-label="Elimina cliente"
                  ${n ? `disabled title="Ha ${n} ${n === 1 ? "contenuto" : "contenuti"}: spostali o eliminali prima"` : `title="Elimina cliente"`}>×</button>
        </div>
        ${tavolozza}
      </div>`;
  }).join("");
}

function aggiungiCliente({ disegna = true } = {}) {
  const usati = new Set(bozzaClienti.map((c) => c.colore.toLowerCase()));
  const colore = COLORI_CLIENTI.find((c) => !usati.has(c.toLowerCase())) || COLORI_CLIENTI[0];
  bozzaClienti.push({ id: null, nome: "", colore, nuovo: true });
  if (!disegna) return;
  disegnaClienti();
  [...$("elenco-clienti").querySelectorAll(".cliente-nome")].pop()?.focus();
}

// Id leggibile e stabile, ricavato dal nome alla creazione ("Bar Esempio" → "baresempio").
function idCliente(nome, usati) {
  const base = nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "") || "cliente";
  let id = base;
  for (let n = 2; usati.has(id); n++) id = `${base}${n}`;
  return id;
}

async function salvaClienti(evento) {
  evento.preventDefault();
  const nomi = bozzaClienti.map((c) => c.nome.trim());
  if (nomi.some((n) => !n)) return mostraErroreClienti("Ogni cliente deve avere un nome.");
  if (new Set(nomi.map((n) => n.toLowerCase())).size !== nomi.length) {
    return mostraErroreClienti("Due clienti hanno lo stesso nome.");
  }

  const ora = adesso();
  const prima = new Map(stato.dati.clienti.map((c) => [c.id, c]));
  // Anche gli id eliminati di recente restano occupati, così un cliente nuovo non ne eredita il segno.
  const usati = new Set([...prima.keys(), ...Object.keys(stato.dati.eliminati || {})]);
  const clienti = bozzaClienti.map(({ aperto, nuovo, ...c }) => {
    c.nome = c.nome.trim();
    if (nuovo) {
      c.id = idCliente(c.nome, usati);
      usati.add(c.id);
      return { ...c, modificato: ora };
    }
    const p = prima.get(c.id);
    return p.nome !== c.nome || p.colore !== c.colore ? { ...c, modificato: ora } : c;
  });
  const tolti = stato.dati.clienti.filter((c) => !clienti.some((x) => x.id === c.id));

  stato.dati.clienti = clienti;
  if (tolti.length) {
    // Un cliente eliminato si porta via il suo elenco di persone da taggare.
    const personeTolte = (stato.dati.persone || []).filter((p) => tolti.some((c) => c.id === p.cliente));
    stato.dati.persone = (stato.dati.persone || []).filter((p) => !personeTolte.includes(p));
    stato.dati.eliminati = {
      ...stato.dati.eliminati,
      ...Object.fromEntries([...tolti, ...personeTolte].map((x) => [x.id, ora])),
    };
  }
  if (!clienti.some((c) => c.id === stato.filtro)) stato.filtro = "tutti";
  $("clienti").close();
  disegna();
  await salva();
}

function collegaClienti() {
  $("apri-clienti").onclick = () => apriClienti();
  $("annulla-clienti").onclick = () => $("clienti").close();
  $("aggiungi-cliente").onclick = () => aggiungiCliente();
  $("modulo-clienti").addEventListener("submit", salvaClienti);

  const elenco = $("elenco-clienti");
  elenco.addEventListener("input", (e) => {
    const riga = e.target.closest(".cliente-riga");
    if (!riga) return;
    const c = bozzaClienti[riga.dataset.i];
    if (e.target.classList.contains("cliente-nome")) {
      c.nome = e.target.value;
      mostraErroreClienti("");
    } else if (e.target.dataset.azione === "personalizzato") {
      // Aggiorna solo il campione: ridisegnare chiuderebbe il selettore di colori.
      c.colore = e.target.value;
      riga.querySelector('[data-azione="colori"]').style.setProperty("--c", c.colore);
    }
  });
  elenco.addEventListener("change", (e) => {
    if (e.target.dataset.azione !== "personalizzato") return;
    bozzaClienti[e.target.closest(".cliente-riga").dataset.i].aperto = false;
    disegnaClienti();
  });
  elenco.addEventListener("click", (e) => {
    const riga = e.target.closest(".cliente-riga");
    if (!riga) return;
    const i = Number(riga.dataset.i);
    const c = bozzaClienti[i];
    const bersaglio = e.target.closest("[data-azione], [data-colore]");
    if (!bersaglio) return;
    if (bersaglio.dataset.colore) {
      c.colore = bersaglio.dataset.colore;
      c.aperto = false;
    } else if (bersaglio.dataset.azione === "colori") {
      bozzaClienti.forEach((x, j) => { x.aperto = j === i ? !x.aperto : false; });
    } else if (bersaglio.dataset.azione === "togli") {
      bozzaClienti.splice(i, 1);
    } else {
      return;
    }
    disegnaClienti();
  });
}

// ---------- Automazioni ----------

let firmaRitardi = "";

// Chiamata dall'app ogni mezzo minuto (nel browser ogni minuto):
// 1. le uscite programmate il cui orario è passato diventano pubblicate;
// 2. restituisce gli avvisi del momento. Ogni avviso ha una chiave: l'app lo mostra una volta sola.
function automazioni() {
  const ora = new Date();
  const oggi = iso(ora);

  let cambiati = false;
  for (const c of stato.dati.contenuti) {
    if (momentoUscita(c) > ora) continue;
    const uscite = usciteDi(c);
    const programmate = (c.piattaforme || []).filter((p) => uscite[p] === "programmato");
    if (!programmate.length) continue;
    for (const p of programmate) uscite[p] = "pubblicato";
    c.uscite = uscite;
    c.stato = statoDaUscite(c.piattaforme || [], uscite, c.stato);
    if (c.stato === "pubblicato") c.pubblicato = adesso();
    c.modificato = adesso();
    cambiati = true;
  }
  // Il calendario si ridisegna quando cambia qualcosa o quando un contenuto entra in ritardo.
  const firma = stato.dati.contenuti.filter((c) => inRitardo(c, ora)).map((c) => c.id).join();
  if (cambiati || firma !== firmaRitardi) {
    firmaRitardi = firma;
    disegna();
  }
  if (cambiati) salva();

  const avvisi = [];
  for (const c of stato.dati.contenuti) {
    if (c.data !== oggi || !c.ora) continue;
    const daFare = piattaformeDaFare(c);
    if (!daFare.length) continue;
    const mancano = Math.round((momentoUscita(c) - ora) / 60000);
    const testo = `${c.titolo}\n${daFare.map(nomePiattaforma).join(", ")} · ${cliente(c.cliente).nome}`;
    if (mancano > 0 && mancano <= 30) {
      avvisi.push({ chiave: `prima|${c.id}|${c.data}|${c.ora}`, giorno: c.data, testo,
                    titolo: `Tra ${mancano} ${mancano === 1 ? "minuto" : "minuti"}, alle ${c.ora}` });
    } else if (mancano <= 0 && mancano > -10) {
      avvisi.push({ chiave: `ora|${c.id}|${c.data}|${c.ora}`, giorno: c.data, testo,
                    titolo: `È ora di pubblicare (${c.ora})` });
    }
  }

  // Riepilogo del mattino, dalle 8:30 (o alla prima occasione dopo).
  if (ora.getHours() * 60 + ora.getMinutes() >= 8 * 60 + 30) {
    const diOggi = stato.dati.contenuti.filter((c) => c.data === oggi && c.stato !== "pubblicato");
    const ritardi = stato.dati.contenuti.filter((c) => c.data < oggi && inRitardo(c, ora));
    if (diOggi.length || ritardi.length) {
      const perCliente = stato.dati.clienti
        .map((cl) => [cl.nome, diOggi.filter((c) => c.cliente === cl.id).length])
        .filter(([, n]) => n)
        .map(([nome, n]) => `${nome} ${n}`)
        .join(" · ");
      avvisi.push({
        chiave: `riepilogo|${oggi}`,
        giorno: oggi,
        titolo: diOggi.length ? `Oggi: ${diOggi.length} ${diOggi.length === 1 ? "contenuto" : "contenuti"} da pubblicare` : "Buongiorno",
        testo: [perCliente, ritardi.length ? `${ritardi.length} in ritardo dai giorni scorsi` : ""].filter(Boolean).join("\n"),
      });
    }
  }
  return avvisi;
}

// ---------- Piano per il cliente ----------

const MARCHIO_SVG = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><g fill="#E5C98F" stroke="#E5C98F" stroke-width="3" stroke-linejoin="round">${[45, 135, 225, 315].map((a) => `<path d="M44.5 23 L50 5 L55.5 23 Z" transform="rotate(${a} 50 50)"/>`).join("")}</g><circle cx="50" cy="50" r="27" fill="none" stroke="#E5C98F" stroke-width="9"/><g fill="#A6DABF" stroke="#E5C98F" stroke-width="2.5"><circle cx="69.09" cy="30.91" r="5.5"/><circle cx="69.09" cy="69.09" r="5.5"/><circle cx="30.91" cy="69.09" r="5.5"/><circle cx="30.91" cy="30.91" r="5.5"/></g></svg>`;

const formatoGiornoBreve = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "long" });

function opzioniPiano() {
  const f = $("modulo-piano");
  return {
    cliente: (f.querySelector('input[name="piano-cliente"]:checked') || {}).value,
    dal: f.elements.dal.value,
    al: f.elements.al.value,
    caption: f.elements.caption.checked,
    hashtag: f.elements.hashtag.checked,
    stato: f.elements.stato.checked,
    note: f.elements.note.checked,
  };
}

function contenutiPiano(o) {
  return stato.dati.contenuti
    .filter((c) => c.cliente === o.cliente && c.data >= o.dal && c.data <= o.al)
    .sort((a, b) => (a.data + (a.ora || "99:99")).localeCompare(b.data + (b.ora || "99:99")));
}

// "5 – 11 ottobre 2026", "28 settembre – 4 ottobre 2026", "15 ottobre 2026".
function testoPeriodo(dal, al) {
  const a = daIso(dal), b = daIso(al);
  if (dal === al) return formatoGiornoAnno.format(a).replace(/^\S+ /, "");
  const anno = b.getFullYear();
  const inizio = a.getFullYear() !== anno ? `${formatoGiornoBreve.format(a)} ${a.getFullYear()}`
    : a.getMonth() === b.getMonth() ? String(a.getDate()) : formatoGiornoBreve.format(a);
  return `${inizio} – ${formatoGiornoBreve.format(b)} ${anno}`;
}

function perGiorno(contenuti) {
  const giorni = new Map();
  for (const c of contenuti) {
    if (!giorni.has(c.data)) giorni.set(c.data, []);
    giorni.get(c.data).push(c);
  }
  return giorni;
}

function righeMeta(c, o) {
  const parti = [(c.piattaforme || []).map(nomePiattaforma).join(", "), c.formato];
  if (o.stato) parti.push(etichettaStato(c).testo);
  return parti.filter(Boolean).join(" · ");
}

// Il piano in HTML: lo stesso per l'anteprima e per il PDF.
function corpoPiano(o) {
  const cl = cliente(o.cliente);
  const voci = contenutiPiano(o);
  const giorni = [...perGiorno(voci)].map(([giorno, elenco]) => `
    <section class="p-giorno">
      ${elenco.map((c, i) => `${i === 0 ? `<div class="p-primo"><h2>${esc(maiuscola(formatoGiorno.format(daIso(giorno))))}</h2>` : ""}
        <article class="p-voce">
          <div class="p-ora">${c.ora ? esc(c.ora) : "—"}</div>
          <div class="p-testo">
            <h3>${esc(c.titolo)}</h3>
            <p class="p-meta">${esc(righeMeta(c, o))}</p>
            ${o.caption && c.caption ? `<p class="p-caption">${esc(c.caption)}</p>` : ""}
            ${o.hashtag && c.hashtag ? `<p class="p-hashtag">${esc(c.hashtag)}</p>` : ""}
            ${o.note && c.note ? `<p class="p-nota">Nota: ${esc(c.note)}</p>` : ""}
          </div>
        </article>${i === 0 ? "</div>" : ""}`).join("")}
    </section>`).join("");
  return `
    <header class="p-testa">
      <div class="p-marchio">${MARCHIO_SVG}<span>Arceus</span></div>
      <h1><span class="p-punto" style="background:${esc(cl.colore)}"></span>Piano contenuti · ${esc(cl.nome)}</h1>
      <p class="p-periodo">${esc(testoPeriodo(o.dal, o.al))} · ${voci.length} ${voci.length === 1 ? "contenuto" : "contenuti"}</p>
    </header>
    ${giorni || `<p class="p-vuoto">Nessun contenuto in questo periodo.</p>`}
    <p class="p-piede">Preparato con Arceus il ${esc(formatoGiornoAnno.format(new Date()).replace(/^\S+ /, ""))}</p>`;
}

const STILE_PIANO = `
  @page { size: A4; margin: 16mm 16mm 18mm; }
  * { box-sizing: border-box; }
  /* Senza questo la stampa toglie sfondi e pallini colorati. */
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; color: #1D1D1F; font: 10.5pt/1.45 -apple-system, "Helvetica Neue", Arial, sans-serif; }
  .p-testa { padding-bottom: 12pt; margin-bottom: 14pt; border-bottom: 1.5pt solid #E5C98F; }
  .p-marchio { display: flex; align-items: center; gap: 6pt; color: #8A8A90; font-size: 9pt; font-weight: 600; }
  .p-marchio svg { width: 16pt; height: 16pt; }
  h1 { display: flex; align-items: center; gap: 8pt; margin: 8pt 0 2pt; font: 700 19pt ui-rounded, -apple-system, sans-serif; }
  .p-punto { width: 10pt; height: 10pt; border-radius: 50%; flex: none; }
  .p-periodo { margin: 0; color: #6B6B72; }
  .p-giorno { margin-bottom: 12pt; }
  h2 { margin: 0 0 6pt; color: #A8853A; font-size: 9pt; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
  /* Il giorno non resta da solo in fondo alla pagina: viaggia col suo primo contenuto. */
  .p-primo { break-inside: avoid; }
  .p-voce { display: grid; grid-template-columns: 40pt 1fr; gap: 6pt; padding: 8pt 10pt; margin-bottom: 6pt;
            border-radius: 8pt; background: #F6F6F8; break-inside: avoid; }
  .p-ora { font-weight: 700; font-variant-numeric: tabular-nums; }
  h3 { margin: 0 0 2pt; font-size: 11pt; }
  .p-meta { margin: 0; color: #6B6B72; font-size: 9.5pt; }
  .p-caption { margin: 5pt 0 0; white-space: pre-wrap; }
  .p-hashtag { margin: 3pt 0 0; color: #5A6E98; }
  .p-nota { margin: 3pt 0 0; color: #8A8A90; font-style: italic; }
  .p-vuoto { color: #8A8A90; }
  .p-piede { margin-top: 18pt; color: #8A8A90; font-size: 8.5pt; }`;

function documentoPiano(o) {
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>${esc(nomePiano(o))}</title>
    <style>${STILE_PIANO}</style></head><body>${corpoPiano(o)}</body></html>`;
}

function nomePiano(o) {
  return `Piano ${cliente(o.cliente).nome} ${testoPeriodo(o.dal, o.al)}`.replace(/[\/:]/g, "-");
}

function testoPiano(o) {
  const cl = cliente(o.cliente);
  const voci = contenutiPiano(o);
  const righe = [`Piano contenuti · ${cl.nome}`, testoPeriodo(o.dal, o.al), ""];
  if (!voci.length) righe.push("Nessun contenuto in questo periodo.");
  for (const [giorno, elenco] of perGiorno(voci)) {
    righe.push(formatoGiorno.format(daIso(giorno)).toUpperCase());
    for (const c of elenco) {
      righe.push(`${c.ora || "—"} · ${c.titolo}`, righeMeta(c, o));
      if (o.caption && c.caption) righe.push(c.caption);
      if (o.hashtag && c.hashtag) righe.push(c.hashtag);
      if (o.note && c.note) righe.push(`Nota: ${c.note}`);
      righe.push("");
    }
  }
  return righe.join("\n").trim();
}

// Periodi rapidi, a partire da oggi: settimane da lunedì a domenica.
function impostaPeriodo(tipo) {
  const oggi = new Date();
  let dal, al;
  if (tipo.endsWith("settimana")) {
    const lunedi = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate() - ((oggi.getDay() + 6) % 7) + (tipo === "prossima-settimana" ? 7 : 0));
    dal = iso(lunedi);
    al = spostaGiorni(dal, 6);
  } else {
    const spostamento = tipo === "prossimo-mese" ? 1 : 0;
    dal = iso(new Date(oggi.getFullYear(), oggi.getMonth() + spostamento, 1));
    al = iso(new Date(oggi.getFullYear(), oggi.getMonth() + spostamento + 1, 0));
  }
  $("modulo-piano").elements.dal.value = dal;
  $("modulo-piano").elements.al.value = al;
  aggiornaPiano();
}

function apriPiano() {
  if (!stato.dati.clienti.length) {
    apriClienti("Prima aggiungi almeno un cliente.");
    return;
  }
  const scelto = stato.filtro !== "tutti" ? stato.filtro : stato.dati.clienti[0].id;
  $("piano-cliente").innerHTML = stato.dati.clienti.map((cl) => `
    <label class="scelta"><input type="radio" name="piano-cliente" value="${esc(cl.id)}" ${cl.id === scelto ? "checked" : ""}>
      <span class="punto" style="--c:${esc(cl.colore)}"></span>${esc(cl.nome)}</label>`).join("");
  impostaPeriodo("settimana");
  $("piano").showModal();
}

function aggiornaPiano() {
  const o = opzioniPiano();
  const valido = o.cliente && o.dal && o.al && o.dal <= o.al;
  $("piano-anteprima").innerHTML = valido ? corpoPiano(o) : `<p class="p-vuoto">Scegli un periodo valido.</p>`;
  const n = valido ? contenutiPiano(o).length : 0;
  $("piano-conteggio").textContent = valido ? `${n} ${n === 1 ? "contenuto" : "contenuti"}` : "";
  for (const b of $("modulo-piano").querySelectorAll("[data-uscita-piano]")) b.disabled = !valido;
}

async function creaPdfPiano() {
  const o = opzioniPiano();
  if (nativo) {
    try {
      await nativo.postMessage({ azione: "pdf", html: documentoPiano(o), nome: `${nomePiano(o)}.pdf` });
    } catch {
      avviso("Non sono riuscito a creare il PDF.");
    }
    return;
  }
  // Sul telefono: si stampa dalla pagina stessa (vedi iphone.css), poi Condividi → Salva su File.
  $("stampa").innerHTML = `<style media="print">${STILE_PIANO}</style>${corpoPiano(o)}`;
  const titolo = document.title;
  document.title = nomePiano(o);
  window.print();
  setTimeout(() => { document.title = titolo; }, 1500);
}

function collegaPiano() {
  $("apri-piano").onclick = () => apriPiano();
  $("annulla-piano").onclick = () => $("piano").close();
  $("modulo-piano").addEventListener("change", aggiornaPiano);
  $("modulo-piano").addEventListener("click", (e) => {
    const periodo = e.target.closest("[data-periodo]")?.dataset.periodo;
    if (periodo) impostaPeriodo(periodo);
  });
  $("piano-copia").onclick = async () => {
    await copiaNegliAppunti(testoPiano(opzioniPiano()));
    $("piano-conteggio").textContent = "Testo copiato negli appunti";
  };
  $("modulo-piano").addEventListener("submit", (e) => {
    e.preventDefault();
    creaPdfPiano();
  });
}

// ---------- Tag persone ----------
// Elenchi delle persone da taggare (nome, cognome, @tag), uno per cliente, gestiti nella finestra
// "Tag persone": si apre sull'elenco del cliente del contenuto, con le schede per passare agli altri.
// Spuntate e inserite, i loro tag entrano nel testo del contenuto dove c'era il cursore.
// L'elenco si salva con "Salva elenco" o "Inserisci" e si sincronizza come il resto.

let campoTag = "caption";       // dove vanno i tag: "caption" o "hashtag" (l'ultimo campo usato)
let cursoreTag = null;          // { inizio, fine } nel campo, preso all'apertura della finestra
let bozzaPersone = [];          // copia di lavoro (tutti i clienti) mentre la finestra è aperta
let clientePersone = "";        // cliente dell'elenco mostrato

function parolePresenti(testo) {
  return new Set(testo.split(/\s+/).filter(Boolean).map((t) => t.toLowerCase().replace(/[.,;:!?)]+$/, "")));
}

// "Nome.Esempio" o "nome" → "@nome…": un tag è una parola sola che inizia con @.
function normalizzaTag(testo) {
  const pulito = testo.trim().replace(/\s+/g, "");
  return !pulito ? "" : pulito.startsWith("@") ? pulito : `@${pulito}`;
}

function apriPersone() {
  if (!stato.dati.clienti.length) {
    apriClienti("Prima aggiungi almeno un cliente.");
    return;
  }
  const delModulo = ($("modulo").querySelector('input[name="cliente"]:checked') || {}).value;
  clientePersone = stato.dati.clienti.some((c) => c.id === delModulo) ? delModulo : stato.dati.clienti[0].id;
  const campo = $("modulo").elements[campoTag];
  cursoreTag = { inizio: campo.selectionStart ?? campo.value.length, fine: campo.selectionEnd ?? campo.value.length };
  bozzaPersone = (stato.dati.persone || [])
    .map((p) => ({ ...p, scelta: false }))
    .sort((a, b) => `${a.cognome} ${a.nome}`.localeCompare(`${b.cognome} ${b.nome}`, "it", { sensitivity: "base" }));
  $("persone-cerca").value = "";
  mostraErrorePersone("");
  disegnaPersone();
  $("persone").showModal();
  if (!personeDelCliente().length) aggiungiPersona();
  else $("persone-cerca").focus();
}

// Indici in bozzaPersone delle persone dell'elenco mostrato (chi non ha cliente compare in tutti).
function personeDelCliente() {
  return bozzaPersone.map((p, i) => i).filter((i) => !bozzaPersone[i].cliente || bozzaPersone[i].cliente === clientePersone);
}

function disegnaSchedeClienti() {
  $("persone-clienti").innerHTML = stato.dati.clienti.map((c) => {
    const n = bozzaPersone.filter((p) => p.cliente === c.id && (p.nome || p.cognome || p.account)).length;
    return `
      <button type="button" class="filtro ${c.id === clientePersone ? "attivo" : ""}" data-cliente="${esc(c.id)}" role="tab"
              aria-selected="${c.id === clientePersone}">
        <span class="punto" style="--c:${esc(c.colore)}"></span>${esc(c.nome)}${n ? ` <span class="n-persone">${n}</span>` : ""}
      </button>`;
  }).join("");
}

function mostraErrorePersone(testo) {
  $("persone-errore").textContent = testo;
  $("persone-errore").hidden = !testo;
}

function disegnaPersone() {
  disegnaSchedeClienti();
  const nelTesto = parolePresenti($("modulo").elements[campoTag].value);
  $("righe-persone").innerHTML = personeDelCliente().map((i) => {
    const p = bozzaPersone[i];
    const presente = p.account && nelTesto.has(normalizzaTag(p.account).toLowerCase());
    return `
      <tr data-i="${i}">
        <td class="col-scelta"><input type="checkbox" class="sceglie" ${p.scelta ? "checked" : ""} aria-label="Scegli"></td>
        <td class="col-nome"><input class="p-campo" data-campo="nome" value="${esc(p.nome)}" placeholder="Nome" autocomplete="off"></td>
        <td class="col-cognome"><input class="p-campo" data-campo="cognome" value="${esc(p.cognome)}" placeholder="Cognome" autocomplete="off"></td>
        <td class="col-tag"><input class="p-campo p-tag" data-campo="account" value="${esc(p.account)}" placeholder="@account" autocomplete="off"></td>
        <td class="col-azioni">
          ${presente ? `<span class="nel-testo" title="Questo tag è già nel testo">nel testo</span>` : ""}
          <button type="button" class="btn-icona" data-azione="togli" title="Elimina dall'elenco" aria-label="Elimina">×</button>
        </td>
      </tr>`;
  }).join("");
  filtraPersone();
  contaScelte();
}

// La ricerca nasconde le righe senza ridisegnarle, così quello che stai scrivendo resta.
function filtraPersone() {
  const cerca = $("persone-cerca").value.trim().toLowerCase().replace(/^@/, "");
  let visibili = 0;
  for (const riga of $("righe-persone").rows) {
    const p = bozzaPersone[riga.dataset.i];
    const mostra = !cerca || `${p.nome} ${p.cognome} ${p.account}`.toLowerCase().includes(cerca) || !(p.nome || p.cognome || p.account);
    riga.hidden = !mostra;
    if (mostra) visibili++;
  }
  $("persone-vuoto").hidden = visibili > 0;
  $("persone-vuoto").textContent = personeDelCliente().length ? "Nessuno trovato."
    : `Ancora nessuno per ${cliente(clientePersone).nome}: premi «+ Aggiungi persona».`;
}

function contaScelte() {
  const n = bozzaPersone.filter((p) => p.scelta).length;
  $("persone-conteggio").textContent = n ? `${n} ${n === 1 ? "selezionata" : "selezionate"}` : "Nessuna selezionata";
  $("inserisci-persone").disabled = !n;
}

function aggiungiPersona() {
  bozzaPersone.push({ id: null, nome: "", cognome: "", account: "", cliente: clientePersone, scelta: false, nuova: true });
  $("persone-cerca").value = "";
  disegnaPersone();
  const righe = $("righe-persone").rows;
  righe[righe.length - 1]?.querySelector('[data-campo="nome"]').focus();
  $("righe-persone").parentElement.parentElement.scrollTop = 1e6;
}

// Applica la copia di lavoro ai dati e salva; false se c'è qualcosa da correggere.
async function salvaPersone() {
  const righe = bozzaPersone
    .map((p) => ({ ...p, nome: p.nome.trim(), cognome: p.cognome.trim(), account: normalizzaTag(p.account) }))
    .filter((p) => p.nome || p.cognome || p.account);
  const senzaTag = righe.find((p) => !p.account);
  if (senzaTag) {
    mostraErrorePersone(`Manca il tag di ${`${senzaTag.nome} ${senzaTag.cognome}`.trim()}.`);
    return false;
  }
  // Lo stesso tag può stare negli elenchi di clienti diversi, non due volte nello stesso.
  const visti = new Set();
  for (const p of righe) {
    const chiave = `${p.cliente || ""} ${p.account.toLowerCase()}`;
    if (visti.has(chiave)) {
      mostraErrorePersone(`Il tag ${p.account} è due volte nell'elenco di ${cliente(p.cliente).nome}.`);
      return false;
    }
    visti.add(chiave);
  }

  const ora = adesso();
  const prima = new Map((stato.dati.persone || []).map((p) => [p.id, p]));
  const persone = righe.map(({ scelta, nuova, ...p }) => {
    if (nuova) return { ...p, id: nuovoId(), modificato: ora };
    const vecchia = prima.get(p.id);
    const cambiata = !vecchia || ["nome", "cognome", "account", "cliente"].some((k) => vecchia[k] !== p[k]);
    return cambiata ? { ...p, modificato: ora } : vecchia;
  });
  const tolte = (stato.dati.persone || []).filter((p) => !persone.some((x) => x.id === p.id));
  const cambiato = tolte.length || persone.some((p, i) => p !== (stato.dati.persone || [])[i]) ||
    persone.length !== (stato.dati.persone || []).length;
  stato.dati.persone = persone;
  if (tolte.length) {
    stato.dati.eliminati = { ...stato.dati.eliminati, ...Object.fromEntries(tolte.map((p) => [p.id, ora])) };
  }
  // Riporta gli id nella copia di lavoro: le righe nuove ora esistono.
  bozzaPersone = bozzaPersone.filter((p) => p.nome.trim() || p.cognome.trim() || p.account.trim())
    .map((p, i) => ({ ...persone[i], scelta: p.scelta }));
  if (cambiato) await salva();
  return true;
}

// Inserisce i tag dov'era il cursore, con gli spazi giusti; salta quelli già nel testo.
function inserisciNelTesto(tags) {
  const campo = $("modulo").elements[campoTag];
  const valore = campo.value;
  const presenti = parolePresenti(valore);
  const nuovi = tags.filter((t) => !presenti.has(t.toLowerCase()));
  if (!nuovi.length) return;
  const { inizio, fine } = cursoreTag || { inizio: valore.length, fine: valore.length };
  const prima = valore.slice(0, inizio);
  const dopo = valore.slice(fine);
  const testo = nuovi.join(" ");
  const spazioPrima = prima && !/\s$/.test(prima) ? " " : "";
  // Davanti a punteggiatura niente spazio: "Grazie @nome!" e non "Grazie @nome !".
  const spazioDopo = dopo && !/^[\s.,;:!?)]/.test(dopo) ? " " : "";
  campo.value = `${prima}${spazioPrima}${testo}${spazioDopo}${dopo}`;
  const cursore = (prima + spazioPrima + testo).length;
  campo.focus();
  campo.setSelectionRange(cursore, cursore);
}

function collegaTag() {
  for (const nome of ["caption", "hashtag"]) {
    $("modulo").elements[nome].addEventListener("focus", () => { campoTag = nome; });
  }
  $("apri-tag").onclick = () => apriPersone();
  $("aggiungi-persona").onclick = () => aggiungiPersona();
  $("annulla-persone").onclick = () => $("persone").close();
  $("persone-cerca").addEventListener("input", filtraPersone);
  $("persone-clienti").addEventListener("click", (e) => {
    const scheda = e.target.closest("[data-cliente]");
    if (!scheda) return;
    clientePersone = scheda.dataset.cliente;
    $("persone-cerca").value = "";
    disegnaPersone();
  });
  $("salva-persone").onclick = async () => {
    if (await salvaPersone()) {
      mostraErrorePersone("");
      disegnaPersone();
      $("persone-conteggio").textContent = "Elenco salvato";
    }
  };
  $("modulo-persone").addEventListener("submit", async (e) => {
    e.preventDefault();
    const scelti = bozzaPersone.filter((p) => p.scelta).map((p) => normalizzaTag(p.account)).filter(Boolean);
    if (!(await salvaPersone())) return;
    $("persone").close();
    inserisciNelTesto(scelti);
  });
  // Invio in un campo non inserisce: passa alla casella dopo (dall'ultima, aggiunge una persona).
  $("modulo-persone").addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || !e.target.matches("input:not([type=checkbox])")) return;
    e.preventDefault();
    if (e.target.id === "persone-cerca") return;
    const campi = [...$("righe-persone").querySelectorAll("tr:not([hidden]) .p-campo")];
    const dopo = campi[campi.indexOf(e.target) + 1];
    if (dopo) dopo.focus(); else aggiungiPersona();
  });
  $("righe-persone").addEventListener("input", (e) => {
    const riga = e.target.closest("tr");
    if (!riga) return;
    const p = bozzaPersone[riga.dataset.i];
    if (e.target.classList.contains("sceglie")) {
      p.scelta = e.target.checked;
      contaScelte();
    } else if (e.target.dataset.campo) {
      p[e.target.dataset.campo] = e.target.value;
      mostraErrorePersone("");
    }
  });
  // Uscendo dal campo del tag, si aggiunge la @ se manca.
  $("righe-persone").addEventListener("focusout", (e) => {
    if (!e.target.classList.contains("p-tag") || !e.target.value.trim()) return;
    const p = bozzaPersone[e.target.closest("tr").dataset.i];
    p.account = normalizzaTag(e.target.value);
    e.target.value = p.account;
  });
  $("righe-persone").addEventListener("click", (e) => {
    if (e.target.closest('[data-azione="togli"]')) {
      bozzaPersone.splice(Number(e.target.closest("tr").dataset.i), 1);
      disegnaPersone();
    }
  });
}

// ---------- Menu del tasto destro ----------

function apriMenu(x, y, c) {
  const menu = $("menu-contestuale");
  menu.dataset.id = c.id;
  menu.innerHTML = `
    <button role="menuitem" data-voce="modifica">Modifica…</button>
    <button role="menuitem" data-voce="duplica">Duplica…</button>
    ${c.stato !== "pubblicato" ? `<button role="menuitem" data-voce="pubblicato">Segna pubblicato</button>` : ""}
    <hr>
    <button role="menuitem" data-voce="elimina" class="pericolo">Elimina…</button>`;
  menu.hidden = false;
  const r = menu.getBoundingClientRect();
  menu.style.left = `${Math.max(8, Math.min(x, window.innerWidth - r.width - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(y, window.innerHeight - r.height - 8))}px`;
}

function chiudiMenu() { $("menu-contestuale").hidden = true; }

// ---------- Eventi ----------

function collega() {
  $("mese-prec").onclick = () => cambiaMese(-1);
  $("mese-succ").onclick = () => cambiaMese(1);
  $("vai-oggi").onclick = () => seleziona(iso(new Date()));
  $("nuovo").onclick = () => apriEditor();
  $("aggiungi-giorno").onclick = () => apriEditor();
  $("annulla").onclick = () => $("editor").close();
  $("elimina").onclick = () => eliminaContenuto();
  $("modulo").addEventListener("submit", salvaEditor);
  $("modulo").addEventListener("change", (e) => {
    const campo = e.target;
    if (campo.name === "piattaforme") {
      disegnaUscite();
      statoDaBozza();
    } else if (campo.dataset.piattaforma) {
      if (campo.value === "dafare") delete usciteBozza[campo.dataset.piattaforma];
      else usciteBozza[campo.dataset.piattaforma] = campo.value;
      statoDaBozza();
    } else if (campo.name === "stato") {
      usciteBozza = usciteDaStato(piattaformeScelte(), usciteBozza, campo.value);
      disegnaUscite();
    }
  });

  $("filtri").addEventListener("click", (e) => {
    const b = e.target.closest("[data-filtro]");
    if (!b) return;
    stato.filtro = b.dataset.filtro;
    disegna();
  });

  const griglia = $("griglia");
  griglia.addEventListener("click", (e) => {
    const cella = e.target.closest("[data-giorno]");
    if (!cella) return;
    seleziona(cella.dataset.giorno);
    // Sul telefono l'esploso sta sotto il calendario: ci si arriva da soli.
    if (window.matchMedia("(max-width: 1000px)").matches) {
      document.querySelector(".pannello").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
  griglia.addEventListener("dblclick", (e) => {
    const cella = e.target.closest("[data-giorno]");
    if (cella) { seleziona(cella.dataset.giorno); apriEditor(); }
  });

  $("giorno-corpo").addEventListener("click", async (e) => {
    const el = e.target.closest(".scheda");
    if (!el || e.target.closest("a")) return;
    const c = stato.dati.contenuti.find((x) => x.id === el.dataset.id);
    if (!c) return;
    const azione = e.target.closest("[data-azione]")?.dataset.azione;
    if (azione === "copia") {
      await copiaNegliAppunti([c.caption, c.hashtag].filter(Boolean).join("\n\n"));
      avviso("Testo copiato negli appunti");
    } else if (azione === "pubblicato") {
      await segnaPubblicato(c);
    } else if (azione === "uscita") {
      // Clic su un chip: da fare → programmato → pubblicato → da fare.
      const p = e.target.closest("[data-piattaforma]").dataset.piattaforma;
      const uscite = usciteDi(c);
      const ordine = USCITE.map((u) => u.id);
      const prossimo = ordine[(ordine.indexOf(uscite[p] || "dafare") + 1) % ordine.length];
      if (prossimo === "dafare") delete uscite[p]; else uscite[p] = prossimo;
      c.uscite = uscite;
      c.stato = statoDaUscite(c.piattaforme || [], uscite, c.stato);
      if (c.stato === "pubblicato") c.pubblicato = adesso();
      c.modificato = adesso();
      disegna();
      await salva();
    } else {
      apriEditor(c);
    }
  });

  // Tasto destro su una voce del calendario o su una scheda dell'esploso: menu del contenuto.
  // Altrove niente menu (quello del browser non serve), tranne nei campi di testo.
  document.addEventListener("contextmenu", (e) => {
    if (e.target.closest("input, textarea, select")) return;
    e.preventDefault();
    const el = e.target.closest(".voce[data-id], .scheda[data-id]");
    const c = el && stato.dati.contenuti.find((x) => x.id === el.dataset.id);
    if (!c) return chiudiMenu();
    if (el.classList.contains("voce")) seleziona(c.data);
    apriMenu(e.clientX, e.clientY, c);
  });

  // Sul telefono non c'è il tasto destro: una pressione prolungata apre lo stesso menu.
  let pressione = null;
  const fermaPressione = () => { clearTimeout(pressione?.timer); pressione = null; };
  document.addEventListener("touchstart", (e) => {
    const el = e.target.closest(".voce[data-id], .scheda[data-id]");
    if (!el || e.touches.length !== 1) return fermaPressione();
    const { clientX: x, clientY: y } = e.touches[0];
    pressione = {
      x, y,
      timer: setTimeout(() => {
        const c = stato.dati.contenuti.find((v) => v.id === el.dataset.id);
        if (!c) return;
        if (el.classList.contains("voce")) seleziona(c.data);
        apriMenu(x, y, c);
        navigator.vibrate?.(10);
        pressione = { lunga: true };
      }, 500),
    };
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (!pressione?.timer) return;
    const t = e.touches[0];
    if (Math.hypot(t.clientX - pressione.x, t.clientY - pressione.y) > 10) fermaPressione();
  }, { passive: true });
  document.addEventListener("touchend", (e) => {
    // Dopo una pressione lunga il dito che si alza non deve anche "cliccare" la scheda.
    if (pressione?.lunga) e.preventDefault();
    if (pressione?.timer) fermaPressione();
    else pressione = null;
  });

  $("menu-contestuale").addEventListener("click", async (e) => {
    const voce = e.target.closest("[data-voce]")?.dataset.voce;
    const c = stato.dati.contenuti.find((x) => x.id === $("menu-contestuale").dataset.id);
    if (!voce || !c) return;
    chiudiMenu();
    if (voce === "modifica") apriEditor(c);
    else if (voce === "duplica") apriEditor(c, { duplica: true });
    else if (voce === "pubblicato") await segnaPubblicato(c);
    else if (voce === "elimina") await eliminaContenuto(c.id);
  });
  document.addEventListener("mousedown", (e) => {
    if (!e.target.closest("#menu-contestuale")) chiudiMenu();
  });
  window.addEventListener("blur", chiudiMenu);
  window.addEventListener("resize", chiudiMenu);
  document.addEventListener("scroll", chiudiMenu, true);

  // Scorciatoie: frecce = giorno, T = oggi, N = nuovo, Esc = chiude il menu.
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("menu-contestuale").hidden) { chiudiMenu(); return; }
    if (document.querySelector("dialog[open]") || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
    const passi = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in passi) { e.preventDefault(); seleziona(spostaGiorni(stato.selezionato, passi[e.key])); }
    else if (e.key === "t" || e.key === "T") seleziona(iso(new Date()));
    else if (e.key === "n" || e.key === "N") { e.preventDefault(); apriEditor(); }
  });

  // Allo scoccare della mezzanotte "oggi" si sposta da solo.
  let ultimoGiorno = iso(new Date());
  setInterval(() => {
    const ora = iso(new Date());
    if (ora !== ultimoGiorno) { ultimoGiorno = ora; disegna(); }
    // Nell'app le automazioni le chiama la finestra (con gli avvisi); nel browser solo i passaggi di stato.
    if (!nativo) automazioni();
  }, 60_000);
}

preparaEditor();
collega();
collegaClienti();
collegaPiano();
collegaTag();
carica().then(() => {
  if (!suWindows) return;
  eseguiComando(new URLSearchParams(location.search).get("comando"));
  ascoltaWindows();
});

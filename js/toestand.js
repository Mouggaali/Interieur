/* =========================================================
   Toestand
   ========================================================= */
const uid = () => Math.random().toString(36).slice(2, 9);
const fresh = () => ({ schema: 2, vorm: rect(500, 400), hoogte: 260, vloer: "", windrichting: "", openingen: [], vastePunten: [], wandObjecten: [], maten: [], onderlaag: null, varianten: [{ id: "a", naam: "Variant A", items: [] }], actief: "a", voorbeeld: true });
const state = {}; ROOMS.forEach(r => state[r.id] = fresh());
let huis = { budgetMin: 0, budgetMax: 0, eigen: [], profiel: {} };
const kamer = (id = cur) => ROOMS.find(r => r.id === id);
let cur = "woonkamer", sel = null, mode = "in", panel = "auto", comparing = false;
/* scherm: "huis" (overzicht) of "teken"; taak bepaalt het linkerpaneel; is3d is alleen een andere blik op dezelfde kamer. */
let scherm = "huis", taak = "meubels", is3d = false;
let db = null, sample = null, downloads = null, readOnly = false;
const dirty = {}, timers = {}, chains = {}, lastLocal = {}, hist = {}, views = {};
let dragging = null, adviceCtl = null, adviceLive = null;
let measuring = false, tempMeasure = null, elev = null, view3d = 0, assets = null;
let trace = { tool: null, pts: [], hover: null, cal: null };
const onderlaagUrl = {};

const R = () => state[cur];
const V = (room = R()) => room.varianten.find(v => v.id === room.actief) || room.varianten[0];
const euro = n => "€ " + Math.round(n || 0).toLocaleString("nl-NL");
const wallName = i => String.fromCharCode(65 + (i % 26));

function migrate(d) {
  if (d.schema === 2) {
    const r = { ...fresh(), voorbeeld: false, ...d };
    if (!r.varianten || !r.varianten.length) r.varianten = [{ id: "a", naam: "Variant A", items: [] }];
    if (!r.varianten.some(v => v.id === r.actief)) r.actief = r.varianten[0].id;
    return r;
  }
  /* schema 1: rechthoek lengte × breedte, muren A-D, items direct op de kamer */
  const L = d.lengte || 500, B = d.breedte || 400;
  const conv = { A: [0, p => p], B: [1, p => p], C: [2, (p, w) => L - p - w], D: [3, (p, w) => B - p - w] };
  return {
    ...fresh(), vorm: rect(L, B), hoogte: d.hoogte || 260, voorbeeld: !!d.voorbeeld,
    openingen: (d.openingen || []).map(o => { const c = conv[o.wand] || conv.A; return { ...o, wand: c[0], pos: Math.max(0, c[1](o.pos, o.breedte)) }; }),
    varianten: [{ id: "a", naam: "Variant A", items: (d.items || []).map(i => ({ ...i })) }], actief: "a"
  };
}

/* =========================================================
   Opslaan en geschiedenis
   ========================================================= */
let versTimer = null;
function setStatus(t, bad) {
  const s = document.getElementById("status"); document.getElementById("status-text").textContent = t; s.classList.toggle("bad", !!bad);
  /* op een telefoon verschijnt een bericht kort; gewoon opslaan blijft stil */
  const stil = !bad && (t === "Wijzigingen…" || t === opgeslagen()); if (stil && s.classList.contains("vers")) return;
  s.classList.toggle("vers", !stil); clearTimeout(versTimer); if (!stil) versTimer = setTimeout(() => s.classList.remove("vers"), bad ? 6000 : 3000);
}
function resetHist(id) { hist[id] = { s: [JSON.stringify(state[id])], i: 0 }; updUndo(); }
function commit() {
  const h = hist[cur] || (hist[cur] = { s: [], i: -1 }); const s = JSON.stringify(R());
  if (h.s[h.i] === s) return;
  h.s = h.s.slice(0, h.i + 1); h.s.push(s); if (h.s.length > 60) h.s.shift(); h.i = h.s.length - 1; updUndo();
}
function updUndo() { const h = hist[cur]; document.getElementById("undo").disabled = !h || h.i <= 0; document.getElementById("redo").disabled = !h || h.i >= h.s.length - 1; }
function restore(step) {
  const h = hist[cur]; if (!h) return; const ni = h.i + step; if (ni < 0 || ni >= h.s.length) return;
  h.i = ni; state[cur] = JSON.parse(h.s[ni]);
  if (sel && !findSel()) sel = null;
  updUndo(); draw(); persist(cur);
}
function save() { commit(); persist(cur); }
function persist(id) {
  if (readOnly) return;
  if (!db) { setStatus(GEEN_OPSLAG, true); return; }
  dirty[id] = (dirty[id] || 0) + 1; setStatus("Wijzigingen…");
  clearTimeout(timers[id]); timers[id] = setTimeout(() => flush(id), 600);
}
function flush(id) {
  if (dragging) { timers[id] = setTimeout(() => flush(id), 400); return; }
  const mark = dirty[id]; const body = JSON.parse(JSON.stringify(state[id])); body.bijgewerkt = new Date().toISOString(); lastLocal[id] = body.bijgewerkt;
  chains[id] = (chains[id] || Promise.resolve()).then(async () => {
    try {
      await db.doc("plattegrond/" + id).set(body);
      if (dirty[id] === mark) dirty[id] = 0;
      if (!Object.values(dirty).some(Boolean)) setStatus(opgeslagen());
    } catch (e) {
      if (e && e.code === "invalid_argument") { readOnly = true; setStatus("Je kunt deze plattegrond alleen bekijken.", true); }
      else if (e && e.code === "quota_exceeded") setStatus("De opslag is vol. Maak een back-up en verwijder oude varianten of kamers.", true);
      else setStatus("Opslaan lukte niet. Je volgende wijziging probeert het opnieuw.", true);
    }
  });
}
/* Het huis-document: budget, de lijst met kamers en je eigen meubels. */
const GEEN_OPSLAG = "Deze browser laat opslaan niet toe. Download een back-up voordat je sluit.";
const opgeslagen = () => db?.lokaal ? "Opgeslagen in deze browser" : "Alles is opgeslagen";
const EIGEN_KEY = "plattegrond-eigen-meubels";
let huisTimer = null, huisDirty = 0, huisGeladen = false, huisLokaal = "";
function saveHuis() {
  huis.kamers = ROOMS.map(r => ({ ...r })); huisDirty++;
  if (!db || readOnly || !huisGeladen) return; clearTimeout(huisTimer);
  huisTimer = setTimeout(() => {
    const mark = huisDirty; huisLokaal = new Date().toISOString();
    db.doc("plattegrond/huis").set(JSON.parse(JSON.stringify({ ...huis, bijgewerkt: huisLokaal }))).then(() => { if (huisDirty === mark) huisDirty = 0; }, () => setStatus("Kamers en budget opslaan lukte niet.", true));
  }, 500);
}
/* Eigen meubels uit de vorige versie overnemen. */
function laadEigenLokaal() { try { const e = JSON.parse(localStorage.getItem(EIGEN_KEY)); if (Array.isArray(e)) huis.eigen = e.filter(x => x && x.naam && x.w > 0 && x.d > 0); } catch (_) {} }
/* Opgeslagen huis overnemen. Wat je vóór het laden al toevoegde, blijft erbij staan. */
function laadHuis(data) {
  if (huisGeladen && (huisDirty || (huisLokaal && (data.bijgewerkt || "") <= huisLokaal))) return;
  const nieuw = !huisGeladen && huisDirty > 0, kamers = ROOMS.map(r => ({ ...r })), eigen = huis.eigen;
  huis = { ...huis, ...data }; delete huis.bijgewerkt; huis.eigen = Array.isArray(data.eigen) ? data.eigen : [];
  const lijst = Array.isArray(data.kamers) && data.kamers.length ? data.kamers.map(r => ({ ...r })) : kamers;
  if (nieuw) {
    kamers.forEach(r => { if (!KAMERSOORT[r.id] && !lijst.some(x => x.id === r.id)) lijst.push(r); });
    eigen.forEach(e => { if (!huis.eigen.some(x => x.id === e.id)) huis.eigen.push(e); });
  }
  ROOMS.splice(0, ROOMS.length, ...lijst); ROOMS.forEach(r => { if (!state[r.id]) state[r.id] = fresh(); });
}

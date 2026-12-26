/* toetsenbord */
document.addEventListener("keydown", e => {
  const typing = ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName);
  if ((e.ctrlKey || e.metaKey) && !typing) {
    if (e.key.toLowerCase() === "z") { e.preventDefault(); restore(e.shiftKey ? 1 : -1); return; }
    if (e.key.toLowerCase() === "y") { e.preventDefault(); restore(1); return; }
  }
  if (typing || !sel) return;
  if (e.key === "Escape") { sel = null; draw(); return; }
  if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(); return; }
  if (sel.kind !== "item") return;
  const it = findSel(); if (!it) return;
  if (e.key === "r" || e.key === "R") { rotate(it, e.shiftKey ? -90 : 90); return; }
  const step = e.shiftKey ? 25 : SNAP; const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (mv) { e.preventDefault(); it.cx += mv[0]; it.cy += mv[1]; fitInside(it); save(); draw(); }
});

/* werkbalk */
document.getElementById("undo").addEventListener("click", () => restore(-1));
document.getElementById("redo").addEventListener("click", () => restore(1));
document.getElementById("zoom-in").addEventListener("click", () => { const v = views[cur]; zoomAt(1 / 1.25, v.x + v.w / 2, v.y + v.h / 2); });
document.getElementById("zoom-out").addEventListener("click", () => { const v = views[cur]; zoomAt(1.25, v.x + v.w / 2, v.y + v.h / 2); });
document.getElementById("zoom-fit").addEventListener("click", () => { fitView(); draw(); });
document.getElementById("png").addEventListener("click", exportPng);
document.getElementById("custom-btn").addEventListener("click", customDialog);
document.getElementById("mode-in").addEventListener("click", () => setMode("in"));
document.getElementById("mode-vorm").addEventListener("click", () => setMode("vorm"));
document.getElementById("mode-licht").addEventListener("click", () => setMode("licht"));
document.getElementById("mode-3d").addEventListener("click", () => setMode("3d"));
document.getElementById("measure").addEventListener("click", () => { measuring = !measuring; tempMeasure = null; sel = null; panel = "auto"; draw(); });
function setMode(m) { mode = m; sel = null; panel = "auto"; elev = null; measuring = m === "3d" ? false : measuring; trace.tool = null; trace.pts = []; if (comparing) { comparing = false; showCompare(); } else draw(); }
/* Alleen opnieuw passend maken als het tekenvlak echt van maat verandert (niet als op een telefoon de adresbalk verdwijnt). */
let vlak = "";
const vlakMaat = () => { const r = svg.getBoundingClientRect(); return Math.round(r.width) + "x" + Math.round(r.height); };
window.addEventListener("resize", () => { const m = vlakMaat(); if (m === vlak) return; vlak = m; Object.keys(views).forEach(k => delete views[k]); draw(); });

/* tabs */
function renderTabs() {
  document.getElementById("tabs").replaceChildren(...ROOMS.map(r => h("button", { id: `tab-${r.id}`, role: "tab", type: "button", "aria-selected": String(r.id === cur), text: r.label, onclick: () => go(r.id) })));
  document.getElementById("add-room").disabled = ROOMS.length >= MAX_KAMERS;
}
function go(id) {
  if (!kamer(id)) id = ROOMS[0].id; cur = id; wisVraag = null; sel = null; panel = panel === "budget" ? "budget" : "auto"; elev = null; tempMeasure = null; trace.tool = null; trace.pts = [];
  if (comparing) { comparing = false; svg.removeAttribute("hidden"); document.getElementById("compare").hidden = true; }
  renderTabs();
  if (location.hash.slice(1) !== id) history.replaceState(null, "", "#" + id);
  if (!hist[id]) resetHist(id);
  draw();
}

/* =========================================================
   Start
   ========================================================= */
document.getElementById("lib-zoek").addEventListener("input", buildLib);
document.getElementById("add-room").addEventListener("click", addRoom);
document.getElementById("bestand").addEventListener("click", () => { if (comparing) { comparing = false; showCompare(); } panel = "bestand"; draw(); if (smalScherm()) props.scrollIntoView({ block: "start" }); });
window.addEventListener("hashchange", () => go(location.hash.slice(1)));
buildLib(); go(location.hash.slice(1));
(async () => {
  const t = setTimeout(() => setStatus("Opgeslagen plattegronden nog niet bereikbaar. Je kunt al tekenen.", true), 10000);
  const [d, s, dl, as] = !window.claude ? [] : await Promise.all([window.claude.use("db"), window.claude.use("sample"), window.claude.use("downloads"), window.claude.use("assets")]);
  db = d || lokaleDb(); sample = s || null; downloads = dl || null; assets = d ? as : db ? lokaleAssets : null; renderProps();
  if (!db) { clearTimeout(t); setStatus(GEEN_OPSLAG, true); return; }
  if (db.lokaal) { laadEigenLokaal(); window.addEventListener("pagehide", bewaarNu); document.addEventListener("visibilitychange", () => { if (document.hidden) bewaarNu(); }); }
  const gevraagd = location.hash.slice(1);
  db.collection("plattegrond").onSnapshot(snap => {
    /* eerst het huis, zodat de lijst met kamers klopt voordat de kamers zelf geladen worden */
    const hd = snap.docs.find(d => d.id === "huis"), eerste = !huisGeladen;
    if (hd && !(hd.metadata && hd.metadata.hasPendingWrites)) laadHuis({ ...hd.data() });
    if (hd || !snap.metadata.fromCache) huisGeladen = true;
    if (eerste && huisGeladen && huisDirty) saveHuis();
    snap.docs.forEach(doc => {
      const id = doc.id; const data = { ...doc.data() };
      if (id === "huis" || !kamer(id)) return;
      if (!state[id] || dirty[id] || dragging) return;
      if (doc.metadata && doc.metadata.hasPendingWrites) return;
      if (lastLocal[id] && (!data.bijgewerkt || data.bijgewerkt <= lastLocal[id])) return;
      delete data.bijgewerkt;
      const beeld = state[id].onderlaag?.asset; state[id] = migrate(data); resetHist(id);
      if (state[id].onderlaag?.asset !== beeld) delete onderlaagUrl[id];
      if (id === cur) { if (sel && !findSel()) sel = null; delete views[id]; }
    });
    if (!dragging) {
      buildLib();
      if (!kamer()) go(ROOMS[0].id); else if (eerste && gevraagd !== cur && kamer(gevraagd)) go(gevraagd); else { renderTabs(); draw(); }
    }
    if (!snap.metadata.fromCache) { clearTimeout(t); if (!Object.values(dirty).some(Boolean)) setStatus(opgeslagen()); }
    if (db.lokaal) { laadOnderlagen(); if (eerste) ruimBeeldenOp(snap.docs); }
  }, () => { clearTimeout(t); setStatus("Verbinding met de opslag verbroken. Herlaad de pagina.", true); });
})();


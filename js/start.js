/* toetsenbord */
document.addEventListener("keydown", e => {
  const typing = ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName);
  if ((e.ctrlKey || e.metaKey) && !typing && scherm === "teken") {
    if (e.key.toLowerCase() === "z") { e.preventDefault(); restore(e.shiftKey ? 1 : -1); return; }
    if (e.key.toLowerCase() === "y") { e.preventDefault(); restore(1); return; }
  }
  if (scherm !== "teken") return;
  if (e.key === "Escape" && !document.querySelector(":popover-open")) { sluitRechts(); return; }
  if (typing || !sel) return;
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
document.getElementById("custom-btn").addEventListener("click", customDialog);
document.getElementById("mode-2d").addEventListener("click", () => zet3d(false));
document.getElementById("mode-3d").addEventListener("click", () => zet3d(true));
document.getElementById("draai-l").addEventListener("click", () => { view3d = (view3d + 3) % 4; draw(); });
document.getElementById("draai-r").addEventListener("click", () => { view3d = (view3d + 1) % 4; draw(); });
document.getElementById("measure").addEventListener("click", () => { measuring = !measuring; tempMeasure = null; sel = null; panel = "auto"; bladLaag(); draw(); });
/* Alleen opnieuw passend maken als het tekenvlak echt van maat verandert (niet als op een telefoon de adresbalk verdwijnt). */
let vlak = "";
const vlakMaat = () => { const r = svg.getBoundingClientRect(); return Math.round(r.width) + "x" + Math.round(r.height); };
window.addEventListener("resize", () => { const m = vlakMaat(); if (m === vlak) return; vlak = m; Object.keys(views).forEach(k => delete views[k]); draw(); });

function go(id) {
  if (!kamer(id)) id = ROOMS[0].id; const zelfde = scherm === "teken" && cur === id; cur = id; wisVraag = null; sel = null; panel = "auto"; if (elev) elev = { i: 0 }; tempMeasure = null; trace.tool = null; trace.pts = [];
  comparing = false; document.getElementById("vergelijk").hidden = true; zetScherm("teken");
  if (location.hash.slice(1) !== id) history.replaceState(null, "", "#" + id);
  if (!hist[id]) resetHist(id);
  if (!zelfde && views[id]?.auto !== false) delete views[id];
  draw();
}
const naarHash = () => { const id = location.hash.slice(1); if (kamer(id)) go(id); else toonHuis(); };

/* =========================================================
   Start
   ========================================================= */
document.getElementById("lib-zoek").addEventListener("input", buildLib);
window.addEventListener("hashchange", naarHash);
buildLib(); resetHist(cur); naarHash();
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
      if (!kamer()) { cur = ROOMS[0].id; toonHuis(); } else if (eerste && kamer(gevraagd) && (scherm === "huis" || gevraagd !== cur)) go(gevraagd); else draw();
    }
    if (!snap.metadata.fromCache) { clearTimeout(t); if (!Object.values(dirty).some(Boolean)) setStatus(opgeslagen()); }
    if (db.lokaal) { laadOnderlagen(); if (eerste) ruimBeeldenOp(snap.docs); }
  }, () => { clearTimeout(t); setStatus("Verbinding met de opslag verbroken. Herlaad de pagina.", true); });
})();


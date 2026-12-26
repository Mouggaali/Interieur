/* =========================================================
   Opslag in de browser
   Zelfde vorm als de opslag van claude.ai (doc().set, collection().onSnapshot), zodat de rest van de code geen verschil ziet.
   Tekeningen staan in localStorage, afbeeldingen van een onderlaag in IndexedDB. Niets verlaat het apparaat.
   ========================================================= */
const LOKAAL = "plattegrond-planner/";
function lokaleDb() {
  let ls; try { ls = window.localStorage; ls.setItem(LOKAAL + "test", "1"); ls.removeItem(LOKAAL + "test"); } catch (_) { return null; }
  const naam = pad => LOKAAL + pad.split("/")[1];
  const lees = () => { const docs = []; for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (!k.startsWith(LOKAAL)) continue; try { const d = JSON.parse(ls.getItem(k)); if (d && typeof d === "object") docs.push({ id: k.slice(LOKAAL.length), data: () => d }); } catch (_) {} } return { docs, metadata: { fromCache: false } }; };
  const zet = (pad, body) => { try { ls.setItem(naam(pad), JSON.stringify(body)); } catch (_) { throw Object.assign(new Error("vol"), { code: "quota_exceeded" }); } };
  return {
    lokaal: true, zet,
    doc: pad => ({ set: async body => zet(pad, body), delete: async () => ls.removeItem(naam(pad)) }),
    collection: () => ({ onSnapshot: cb => { cb(lees()); window.addEventListener("storage", e => { if (!e.key || e.key.startsWith(LOKAAL)) cb(lees()); }); } })
  };
}
const beelden = {
  open: () => new Promise((ok, fout) => { const q = indexedDB.open("plattegrond-planner", 1); q.onupgradeneeded = () => q.result.createObjectStore("beelden"); q.onsuccess = () => ok(q.result); q.onerror = () => fout(q.error); }),
  async doe(modus, f) { const d = await this.open(); try { return await new Promise((ok, fout) => { const t = d.transaction("beelden", modus), q = f(t.objectStore("beelden")); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => fout(t.error); }); } finally { d.close(); } },
  haal(id) { return this.doe("readonly", s => s.get(id)); }
};
const isLokaalBeeld = id => typeof id === "string" && id.startsWith("lokaal-");
const lokaleAssets = { upload: async blob => { const id = `lokaal-${Date.now()}-${uid()}`; await beelden.doe("readwrite", s => s.put(blob, id)); return { id }; } };
async function laadOnderlagen() {
  for (const { id } of ROOMS) {
    const a = state[id]?.onderlaag?.asset; if (!isLokaalBeeld(a) || onderlaagUrl[id]) continue;
    try { const blob = await beelden.haal(a); if (blob && state[id]?.onderlaag?.asset === a) { onderlaagUrl[id] = URL.createObjectURL(blob); if (id === cur && !dragging) draw(); } } catch (_) {}
  }
}
/* Afbeeldingen die bij geen enkele opgeslagen kamer meer horen, na een dag opruimen. */
async function ruimBeeldenOp(docs) {
  const nodig = new Set(docs.map(d => d.data().onderlaag?.asset));
  try { const weg = (await beelden.doe("readonly", s => s.getAllKeys())).filter(id => !nodig.has(id) && Number(id.split("-")[1]) < Date.now() - 864e5); if (weg.length) await beelden.doe("readwrite", s => { weg.forEach(id => s.delete(id)); return {}; }); } catch (_) {}
}
/* Laatste wijzigingen nog wegschrijven als het tabblad dichtgaat. */
function bewaarNu() {
  if (!db || !db.lokaal || readOnly) return; const nu = new Date().toISOString();
  try {
    ROOMS.forEach(({ id }) => { if (!dirty[id]) return; lastLocal[id] = nu; db.zet("plattegrond/" + id, { ...state[id], bijgewerkt: nu }); dirty[id] = 0; });
    if (huisDirty) { huisLokaal = nu; db.zet("plattegrond/huis", { ...huis, bijgewerkt: nu }); huisDirty = 0; }
  } catch (_) {}
}

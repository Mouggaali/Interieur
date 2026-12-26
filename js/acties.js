/* =========================================================
   Acties
   ========================================================= */
function placeFree(it) {
  const r = R(); const others = V().items.filter(o => isObstacle(it) ? isObstacle(o) : (SOFT.has(it.type) && SOFT.has(o.type))).map(itemPoly);
  const ok = () => { const p = itemPoly(it); return binnenKamer(r, it) && !others.some(o => sat(p, o)); };
  if (ok()) return; const c0 = [it.cx, it.cy];
  for (let ring = 1; ring <= 40; ring++) { const s = ring * 25; for (let k = -ring; k <= ring; k++) for (const [dx, dy] of [[k * 25, -s], [k * 25, s], [-s, k * 25], [s, k * 25]]) { it.cx = c0[0] + dx; it.cy = c0[1] + dy; if (ok()) return; } }
  it.cx = c0[0]; it.cy = c0[1];
}
function addItem(def, at, noSave) {
  const [type, naam, w, d] = def; const bb = bbox(R());
  const it = { id: uid(), type, naam, w, d, rot: 0, ...(def[4] || {}), cx: at ? at[0] : bb.x0 + bb.w / 2, cy: at ? at[1] : bb.y0 + bb.h / 2 };
  it.cx = snap(it.cx); it.cy = snap(it.cy); fitInside(it); if (at) klikMuur(R(), it); else placeFree(it);
  V().items.push(it); sel = { kind: "item", id: it.id }; panel = "auto"; elev = null; measuring = false; if (mode !== "in" && mode !== "licht") mode = type === "lamp" ? "licht" : "in";
  if (comparing) { comparing = false; showCompare(); }
  draw(); if (!noSave) save();
  if (!at && smalScherm()) document.querySelector(".canvas").scrollIntoView({ block: "start" });
  return it;
}
function rotate(it, deg) { it.rot = (((it.rot || 0) + deg) % 360 + 360) % 360; fitInside(it); save(); draw(); }
function duplicate(it) { const c = { ...it, id: uid(), cx: it.cx + 20, cy: it.cy + 20 }; fitInside(c); V().items.push(c); sel = { kind: "item", id: c.id }; save(); draw(); }
function remove() {
  const r = R(); if (!sel) return;
  if (sel.kind === "item") V().items = V().items.filter(i => i.id !== sel.id);
  else if (sel.kind === "op") r.openingen = r.openingen.filter(o => o.id !== sel.id);
  else if (sel.kind === "vp") r.vastePunten = r.vastePunten.filter(o => o.id !== sel.id);
  else return;
  sel = null; save(); draw();
}
function addOpening(type) {
  const r = R(); const W = walls(r); const wi = type === "raam" ? 0 : Math.min(2, W.length - 1);
  const breedte = Math.min(type === "raam" ? 150 : 83, W[wi].len);
  const op = { id: uid(), type, wand: wi, pos: snap((W[wi].len - breedte) / 2), breedte, draai: "L", ...(type === "deur" ? { open: "binnen" } : {}) };
  r.openingen.push(op); sel = { kind: "op", id: op.id }; save(); draw();
}
function addVp(type) {
  const r = R(), def = VP[type], bb = bbox(r), W = walls(r);
  const vp = { id: uid(), type, naam: def.naam };
  if (def.wall) { vp.wand = 0; vp.breedte = def.breedte; vp.diepte = def.diepte; vp.pos = snap((W[0].len - (def.breedte || 0)) / 2); if (type === "schuin") vp.hoogte = 120; }
  else { vp.x = snap(bb.x0 + bb.w / 2); vp.y = snap(bb.y0 + bb.h / 2); if (type === "kolom") { vp.w = def.w; vp.d = def.d; } }
  r.vastePunten.push(vp); sel = { kind: "vp", id: vp.id }; save(); draw();
}
/* muur j evenwijdig verschuiven over t cm; buurmuren veranderen mee van lengte */
function moveWall(room, j, t) {
  if (!t) return true;
  const n = room.vorm.length, W = walls(room), w = W[j], k = (j + 1) % n;
  const backup = JSON.stringify({ v: room.vorm, o: room.openingen, p: room.vastePunten });
  room.vorm[j] = add(room.vorm[j], w.n, t); room.vorm[k] = add(room.vorm[k], w.n, t);
  const next = W[k]; const shift = w.n[0] * t * next.d[0] + w.n[1] * t * next.d[1];
  [...room.openingen, ...room.vastePunten].forEach(o => { if (o.wand === k && o.pos != null) o.pos -= shift; });
  const nw = walls(room);
  if (nw.some(x => x.len < 20) || Math.abs(signedArea(room.vorm)) < 10000) { const b = JSON.parse(backup); room.vorm = b.v; room.openingen = b.o; room.vastePunten = b.p; return false; }
  clampAll(room); return true;
}
function setWallLen(i, L) {
  const r = R(), W = walls(r), n = W.length; const k = (i + 1) % n; const delta = L - W[i].len;
  const t = delta * (W[i].d[0] * W[k].n[0] + W[i].d[1] * W[k].n[1]);
  if (Math.abs(Math.abs(W[i].d[0] * W[k].n[0] + W[i].d[1] * W[k].n[1]) - 1) > 0.01) return false;
  const ok = moveWall(r, k, t); r.voorbeeld = false; fitAll(r); return ok;
}
function splitWall(i, dir) {
  const r = R(), W = walls(r), w = W[i]; const a = snap(w.len / 3), b = snap(w.len * 2 / 3); const depth = 40 * dir;
  const pts = [add(w.p, w.d, a), add(add(w.p, w.d, a), w.n, -depth), add(add(w.p, w.d, b), w.n, -depth), add(w.p, w.d, b)];
  r.vorm.splice(i + 1, 0, ...pts.map(p => p.map(Math.round)));
  [...r.openingen, ...r.vastePunten].forEach(o => {
    if (o.wand == null) return;
    if (o.wand > i) o.wand += 4;
    else if (o.wand === i && o.pos != null) { if (o.pos >= b) { o.wand = i + 4; o.pos -= b; } else if (o.pos + (o.breedte || 0) > a) { o.wand = i + 2; o.pos = Math.max(0, o.pos - a); } }
  });
  clampAll(r); fitAll(r); r.voorbeeld = false; sel = { kind: "wall", i: i + 2 }; fitView(); save(); draw();
}

/* ---------- kamers ---------- */
function addRoom() {
  if (ROOMS.length >= MAX_KAMERS) return; let k = ROOMS.length + 1; while (ROOMS.some(r => r.label === "Kamer " + k)) k++;
  const r = { id: "k" + uid(), label: "Kamer " + k, soort: "anders" };
  ROOMS.push(r); state[r.id] = fresh(); saveHuis(); renderTabs(); mode = "vorm"; measuring = false; panel = "auto"; go(r.id);
  const inp = document.getElementById("p-knaam"); inp?.focus(); inp?.select();
}
/* Op claude.ai blijft de opgeslagen tekening in de opslag staan, maar hoort bij geen enkele kamer meer. */
function removeRoom(id) {
  if (ROOMS.length < 2) return; const i = ROOMS.findIndex(r => r.id === id), naam = ROOMS[i].label;
  ROOMS.splice(i, 1); clearTimeout(timers[id]); [state, dirty, hist, views, onderlaagUrl].forEach(o => delete o[id]);
  if (db?.lokaal) db.doc("plattegrond/" + id).delete();
  saveHuis(); renderTabs(); mode = "in"; go(ROOMS[Math.max(0, i - 1)].id); setStatus(`${naam} is verwijderd.`);
}

/* ---------- eigen meubels ---------- */
const EIGEN_VELDEN = ["type", "naam", "w", "d", "h", "rond", "kleur", "prijs", "winkel", "link", "lamp", "lumen", "soort", "kelvin", "dimbaar"];
function bewaarEigen(it) {
  const e = { id: uid() }; EIGEN_VELDEN.forEach(k => { if (it[k] != null && it[k] !== "") e[k] = it[k]; });
  huis.eigen = [...huis.eigen.filter(x => !(x.naam === e.naam && x.w === e.w && x.d === e.d)), e].slice(-100);
  saveHuis(); buildLib(); setStatus(`${e.naam} staat bij Mijn meubels.`);
}
function wisEigen(id) { huis.eigen = huis.eigen.filter(e => e.id !== id); saveHuis(); buildLib(); }
const eigenDef = ({ id, type, naam, w, d, ...rest }) => [type, naam, w, d, rest];

/* =========================================================
   Downloaden
   ========================================================= */
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "kamer";
async function offerFile(filename, data) {
  if (downloads) {
    try { await downloads.save({ filename, data }); setStatus("Bestand aangeboden: " + filename); }
    catch (e) { if (e && e.code !== "declined") setStatus("Downloaden lukte niet hier.", true); }
    return;
  }
  /* buiten claude.ai (lokaal testen) */
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); const a = h("a", { href: url, download: filename }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
}
async function exportPng() {
  if (mode === "3d" || elev) return exportView();
  const r = R(), v = V(), bb = bbox(r); const pad = Math.max(60, Math.max(bb.w, bb.h) * 0.1, buitenRuimte(r));
  const vbw = bb.w + 2 * pad, vbh = bb.h + 2 * pad + pad * 0.8; const scale = 1600 / Math.max(vbw, vbh);
  const s = S("svg", { viewBox: `${bb.x0 - pad} ${bb.y0 - pad * 1.8} ${vbw} ${vbh}`, width: Math.round(vbw * scale), height: Math.round(vbh * scale) });
  s.append(S("rect", { x: bb.x0 - pad, y: bb.y0 - pad * 1.8, width: vbw, height: vbh, fill: "var(--surface)" }));
  const fs = clamp(Math.max(bb.w, bb.h) / 48, 8, 22);
  s.append(S("text", { x: bb.x0, y: bb.y0 - pad * 1.15, "font-family": "Segoe UI, Inter, sans-serif", "font-size": fs * 1.5, "font-weight": 700, fill: "var(--fg)" }, `${kamer().label} · ${v.naam}`));
  s.append(S("text", { x: bb.x0 + bb.w, y: bb.y0 - pad * 1.15, "text-anchor": "end", "font-family": "Consolas, monospace", "font-size": fs, fill: "var(--muted)" }, `${areaM2(r).toLocaleString("nl-NL", { maximumFractionDigits: 1 })} m² · raster 50 cm`));
  const g = S("g"); s.append(g); const keepSel = sel; sel = null; render(g, r, v, { interactive: false, key: "png", onderlaag: false }); sel = keepSel;
  const cs = getComputedStyle(document.documentElement);
  const xml = new XMLSerializer().serializeToString(s).replace(/var\((--[\w-]+)\)/g, (m, n) => cs.getPropertyValue(n).trim() || "#888888");
  const img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
  try { await img.decode(); } catch (_) { setStatus("De afbeelding kon niet worden gemaakt.", true); return; }
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; c.getContext("2d").drawImage(img, 0, 0);
  c.toBlob(b => b && offerFile(`plattegrond-${slug(kamer().label)}-${slug(v.naam)}.png`, b), "image/png");
}
function exportCsv() {
  const q = x => { const s = String(x ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const lines = [["Kamer", "Variant", "Meubel", "Breedte (cm)", "Diepte (cm)", "Kleur", "Prijs (EUR)", "Wanneer", "Winkel of zoekterm", "Link"].join(";")];
  ROOMS.forEach(rm => { const v = V(state[rm.id]); v.items.forEach(i => {
    const kleur = (PALET.find(p => p[1] === i.kleur) || [""])[0];
    lines.push([rm.label, v.naam, i.naam, i.w, i.d, kleur, i.prijs !== "" && i.prijs != null ? String(i.prijs).replace(".", ",") : "", i.prioriteit || "", i.winkel || "", i.link || ""].map(q).join(";"));
  }); });
  offerFile("winkellijst.csv", "﻿" + lines.join("\r\n"));
}


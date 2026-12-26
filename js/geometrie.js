/* =========================================================
   Geometrie
   ========================================================= */
const rect = (L, B) => [[0, 0], [L, 0], [L, B], [0, B]];
const snap = v => Math.round(v / SNAP) * SNAP;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function signedArea(v) { let s = 0; for (let i = 0; i < v.length; i++) { const a = v[i], b = v[(i + 1) % v.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
function walls(room) {
  const v = room.vorm, n = v.length, sg = signedArea(v) >= 0 ? 1 : -1;
  return v.map((p, i) => {
    const q = v[(i + 1) % n]; const dx = q[0] - p[0], dy = q[1] - p[1]; const len = Math.hypot(dx, dy) || 1;
    const d = [dx / len, dy / len]; return { i, p, q, len, d, n: [-d[1] * sg, d[0] * sg] };
  });
}
function bbox(room) { const xs = room.vorm.map(p => p[0]), ys = room.vorm.map(p => p[1]); const x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys); return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 }; }
function pointInPoly(pt, poly) {
  let ins = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (((yi > pt[1]) !== (yj > pt[1])) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
const isRound = it => it.rond ?? ROUND.has(it.type);
function itemPoly(it) {
  const a = (it.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const loc = isRound(it) ? Array.from({ length: 16 }, (_, k) => [Math.cos(k * Math.PI / 8) * it.w / 2, Math.sin(k * Math.PI / 8) * it.d / 2])
    : [[-it.w / 2, -it.d / 2], [it.w / 2, -it.d / 2], [it.w / 2, it.d / 2], [-it.w / 2, it.d / 2]];
  return loc.map(([x, y]) => [it.cx + x * c - y * s, it.cy + x * s + y * c]);
}
function aabb(poly) { const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]); return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }; }
function sat(A, B) {
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length]; const nx = -(b[1] - a[1]), ny = b[0] - a[0];
    let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
    A.forEach(p => { const v = p[0] * nx + p[1] * ny; amin = Math.min(amin, v); amax = Math.max(amax, v); });
    B.forEach(p => { const v = p[0] * nx + p[1] * ny; bmin = Math.min(bmin, v); bmax = Math.max(bmax, v); });
    const len = Math.hypot(nx, ny) || 1;
    if ((amax - bmin) / len < 0.5 || (bmax - amin) / len < 0.5) return false;
  }
  return true;
}
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
function segDist(p, a, b) {
  const vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy || 1;
  const t = clamp(((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / l2, 0, 1);
  return { d: Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vy * t), t: t * Math.sqrt(l2) };
}
function nearestWall(room, p) {
  let best = null; walls(room).forEach(w => { const s = segDist(p, w.p, w.q); if (!best || s.d < best.d) best = { i: w.i, t: s.t, d: s.d }; }); return best;
}
function fixWand(room, o) { const n = room.vorm.length; if (!(o.wand >= 0 && o.wand < n)) o.wand = 0; }
function opGeom(room, op) {
  fixWand(room, op); const w = walls(room)[op.wand];
  const p0 = add(w.p, w.d, op.pos), p1 = add(p0, w.d, op.breedte); return { w, p0, p1 };
}
const deurOpen = op => op.open || "binnen";
/* Kwartcirkel die een naar binnen draaiende deur nodig heeft; null bij naar buiten, schuifdeur of open doorgang. */
function deurZwaai(room, op) {
  if (deurOpen(op) !== "binnen") return null;
  const { w, p0, p1 } = opGeom(room, op), R0 = op.draai === "R", hinge = R0 ? p1 : p0, u = R0 ? [-w.d[0], -w.d[1]] : w.d;
  return [hinge, ...Array.from({ length: 13 }, (_, k) => { const a = k * Math.PI / 24; return add(add(hinge, u, Math.cos(a) * op.breedte), w.n, Math.sin(a) * op.breedte); })];
}
/* Ruimte buiten de muren die in beeld moet blijven voor deuren die naar buiten draaien. */
const buitenRuimte = room => Math.max(0, ...room.openingen.filter(o => o.type === "deur" && deurOpen(o) === "buiten").map(o => o.breedte + 15));

/* Past het meubel in de kamer? Geen muur mag erdoorheen lopen. */
function binnenKamer(room, it) { const poly = itemPoly(it); return pointInPoly([it.cx, it.cy], room.vorm) && !walls(room).some(w => sat(poly, [w.p, w.q])); }
/* Zet een meubel op de dichtstbijzijnde plek binnen de muren, ook in L- en U-vormen. */
function fitInside(it, room = R()) {
  const bb = bbox(room), f = aabb(itemPoly(it)), hw = (f.x1 - f.x0) / 2, hd = (f.y1 - f.y0) / 2;
  it.cx = clamp(it.cx, bb.x0 + hw, Math.max(bb.x0 + hw, bb.x1 - hw)); it.cy = clamp(it.cy, bb.y0 + hd, Math.max(bb.y0 + hd, bb.y1 - hd));
  if (binnenKamer(room, it)) return true;
  const c0 = [it.cx, it.cy], xs = new Set([c0[0]]), ys = new Set([c0[1]]);
  room.vorm.forEach(p => { xs.add(p[0] - hw).add(p[0] + hw); ys.add(p[1] - hd).add(p[1] + hd); });
  const plekken = []; xs.forEach(x => ys.forEach(y => plekken.push([x, y, Math.hypot(x - c0[0], y - c0[1])])));
  plekken.sort((a, b) => a[2] - b[2]);
  for (const [x, y] of plekken) { it.cx = x; it.cy = y; if (binnenKamer(room, it)) return true; }
  it.cx = c0[0]; it.cy = c0[1]; return false;
}
/* Na een andere kamervorm: alle varianten, kolommen en lichtpunten terug binnen de muren. */
function fitAll(room = R()) {
  room.varianten.forEach(v => v.items.forEach(it => fitInside(it, room)));
  room.vastePunten.filter(v => !VP[v.type].wall).forEach(v => { const t = { type: "kast", cx: v.x, cy: v.y, w: v.w || 2, d: v.d || 2, rot: 0 }; if (fitInside(t, room)) { v.x = t.cx; v.y = t.cy; } });
}
/* Trek een meubel dat bijna tegen een muur staat er precies tegenaan. */
function klikMuur(room, it, max = 10) {
  if (SOFT.has(it.type) || (it.type === "lamp" && ["hang", "spot"].includes(it.lamp))) return;
  const f = aabb(itemPoly(it)), c0 = [it.cx, it.cy]; let gx = Infinity, gy = Infinity, dx = 0, dy = 0;
  walls(room).forEach(w => {
    if (Math.abs(w.d[0]) < 0.01 && Math.max(w.p[1], w.q[1]) > f.y0 && Math.min(w.p[1], w.q[1]) < f.y1) { const g = w.n[0] > 0 ? f.x0 - w.p[0] : w.p[0] - f.x1; if (g > 0 && g <= max && g < gx) { gx = g; dx = w.n[0] > 0 ? -g : g; } }
    if (Math.abs(w.d[1]) < 0.01 && Math.max(w.p[0], w.q[0]) > f.x0 && Math.min(w.p[0], w.q[0]) < f.x1) { const g = w.n[1] > 0 ? f.y0 - w.p[1] : w.p[1] - f.y1; if (g > 0 && g <= max && g < gy) { gy = g; dy = w.n[1] > 0 ? -g : g; } }
  });
  it.cx += dx; it.cy += dy; if ((dx || dy) && !binnenKamer(room, it)) { it.cx = c0[0]; it.cy = c0[1]; }
}
function vpGeom(room, vp) {
  const def = VP[vp.type];
  if (!def.wall) return null;
  fixWand(room, vp); const w = walls(room)[vp.wand];
  if (def.point) { const p0 = add(w.p, w.d, vp.pos); return { w, p0, p1: p0 }; }
  const p0 = add(w.p, w.d, vp.pos), p1 = add(p0, w.d, vp.breedte); return { w, p0, p1 };
}
function vpPoly(room, vp) {
  if (vp.type === "kolom") return [[vp.x - vp.w / 2, vp.y - vp.d / 2], [vp.x + vp.w / 2, vp.y - vp.d / 2], [vp.x + vp.w / 2, vp.y + vp.d / 2], [vp.x - vp.w / 2, vp.y + vp.d / 2]];
  const g = vpGeom(room, vp); if (!g || VP[vp.type].point) return null;
  return [g.p0, g.p1, add(g.p1, g.w.n, vp.diepte), add(g.p0, g.w.n, vp.diepte)];
}
function clampOnWall(room, o, width) {
  fixWand(room, o); const len = walls(room)[o.wand].len;
  o.pos = clamp(o.pos, 0, Math.max(0, len - (width || 0)));
}
function clampAll(room) {
  room.openingen.forEach(o => { fixWand(room, o); o.breedte = Math.min(o.breedte, walls(room)[o.wand].len); clampOnWall(room, o, o.breedte); });
  room.vastePunten.forEach(v => { if (VP[v.type].wall) { fixWand(room, v); if (v.breedte) v.breedte = Math.min(v.breedte, walls(room)[v.wand].len); clampOnWall(room, v, VP[v.type].point ? 0 : v.breedte); } });
}

function problems(room = R(), variant = V(room)) {
  const lijst = [], bad = new Set();
  /* elke melding weet waar hij over gaat, zodat je er in de tekening naartoe kunt */
  const meld = (tekst, ...its) => { if (!lijst.some(m => m.tekst === tekst)) lijst.push({ tekst, id: its[0].id, p: [its.reduce((s, i) => s + i.cx, 0) / its.length, its.reduce((s, i) => s + i.cy, 0) / its.length] }); };
  const items = variant.items.map(it => ({ it, poly: itemPoly(it) }));
  const solid = items.filter(x => isObstacle(x.it));
  for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++)
    if (sat(solid[i].poly, solid[j].poly)) { bad.add(solid[i].it.id); bad.add(solid[j].it.id); meld(`${solid[i].it.naam} en ${solid[j].it.naam} overlappen.`, solid[i].it, solid[j].it); }
  room.openingen.filter(o => o.type === "deur").forEach(o => { const dp = deurZwaai(room, o); if (dp) solid.forEach(x => { if (sat(x.poly, dp)) { bad.add(x.it.id); meld(`${x.it.naam} staat in de draaicirkel van de deur.`, x.it); } }); });
  room.vastePunten.forEach(v => {
    if (v.type === "radiator") {
      const g = vpGeom(room, v); const zone = [g.p0, g.p1, add(g.p1, g.w.n, 40), add(g.p0, g.w.n, 40)];
      solid.forEach(x => { if (sat(x.poly, zone)) { bad.add(x.it.id); meld(`${x.it.naam} staat voor de radiator; dat kost warmte.`, x.it); } });
    }
    if (v.type === "kolom") { const kp = vpPoly(room, v); solid.forEach(x => { if (sat(x.poly, kp)) { bad.add(x.it.id); meld(`${x.it.naam} overlapt met ${v.naam || "de kolom"}.`, x.it); } }); }
  });
  items.forEach(x => {
    if (!binnenKamer(room, x.it)) { bad.add(x.it.id); meld(`${x.it.naam} steekt buiten de kamer.`, x.it); }
  });
  const { smalle, knel } = looproutes(room, variant);
  smalle.forEach(x => lijst.push({ tekst: x.tekst, id: x.ids[0], p: [(x.a[0] + x.b[0]) / 2, (x.a[1] + x.b[1]) / 2] }));
  knel.forEach(x => lijst.push({ tekst: x.tekst, id: null, p: x.p || x.doel }));
  return { out: [...new Set(lijst.map(m => m.tekst))], lijst, bad, smalle, knel };
}
function clearances(room, variant, it) {
  const f = aabb(itemPoly(it)); const mx = (f.x0 + f.x1) / 2, my = (f.y0 + f.y1) / 2;
  const obs = variant.items.filter(o => o.id !== it.id && isObstacle(o)).map(o => aabb(itemPoly(o)));
  room.vastePunten.filter(v => v.type === "kolom").forEach(v => obs.push(aabb(vpPoly(room, v))));
  const W = walls(room); const res = [];
  const vert = W.filter(w => Math.abs(w.d[0]) < 0.01), hor = W.filter(w => Math.abs(w.d[1]) < 0.01);
  const inY = w => my >= Math.min(w.p[1], w.q[1]) && my <= Math.max(w.p[1], w.q[1]);
  const inX = w => mx >= Math.min(w.p[0], w.q[0]) && mx <= Math.max(w.p[0], w.q[0]);
  let e = -Infinity; vert.forEach(w => { if (inY(w) && w.p[0] <= f.x0 + 0.5) e = Math.max(e, w.p[0]); }); obs.forEach(o => { if (o.y0 < f.y1 && o.y1 > f.y0 && o.x1 <= f.x0 + 0.5) e = Math.max(e, o.x1); });
  if (e > -Infinity) res.push({ a: [e, my], b: [f.x0, my], v: f.x0 - e });
  e = Infinity; vert.forEach(w => { if (inY(w) && w.p[0] >= f.x1 - 0.5) e = Math.min(e, w.p[0]); }); obs.forEach(o => { if (o.y0 < f.y1 && o.y1 > f.y0 && o.x0 >= f.x1 - 0.5) e = Math.min(e, o.x0); });
  if (e < Infinity) res.push({ a: [f.x1, my], b: [e, my], v: e - f.x1 });
  e = -Infinity; hor.forEach(w => { if (inX(w) && w.p[1] <= f.y0 + 0.5) e = Math.max(e, w.p[1]); }); obs.forEach(o => { if (o.x0 < f.x1 && o.x1 > f.x0 && o.y1 <= f.y0 + 0.5) e = Math.max(e, o.y1); });
  if (e > -Infinity) res.push({ a: [mx, e], b: [mx, f.y0], v: f.y0 - e });
  e = Infinity; hor.forEach(w => { if (inX(w) && w.p[1] >= f.y1 - 0.5) e = Math.min(e, w.p[1]); }); obs.forEach(o => { if (o.x0 < f.x1 && o.x1 > f.x0 && o.y0 >= f.y1 - 0.5) e = Math.min(e, o.y0); });
  if (e < Infinity) res.push({ a: [mx, f.y1], b: [mx, e], v: e - f.y1 });
  return res.filter(c => c.v > 0.5);
}
const areaM2 = room => Math.abs(signedArea(room.vorm)) / 10000;
const variantPrice = v => v.items.reduce((s, i) => s + (i.prioriteit === "heb ik" ? 0 : Number(i.prijs) || 0), 0);


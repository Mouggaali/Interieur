/* =========================================================
   Looproutes
   1. smalle: te smalle doorgangen tussen twee grote meubels.
   2. knelpunten: meubels en deuren die je vanaf de eerste deur alleen via een te smalle doorgang bereikt.
   Eetstoelen tellen niet mee (die schuif je aan), en een salontafel mag dicht bij een bank staan.
   ========================================================= */
const ROUTE_MAX = ROUTE + 10;
const isObstakelRoute = it => isObstacle(it) && it.type !== "stoel";
const isLageTafel = it => (it.type === "tafel" || it.type === "rond") && itemH(it) <= 50;
const isZit = it => it.type === "bank" || it.type === "fauteuil";
const ROUTE_DOEL = new Set(["bank", "fauteuil", "bed", "kast", "tafel", "box"]);

/* Vrije ruimte tussen twee bolle veelhoeken die elkaar over minstens 60 cm aankijken. */
function tussenruimte(A, B) {
  let best = null;
  const spreiding = (P, k) => { const v = P.map(p => p[0] * k[0] + p[1] * k[1]); return [Math.min(...v), Math.max(...v)]; };
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], n = [-t[1], t[0]];
    const [a0, a1] = spreiding(A, n), [b0, b1] = spreiding(B, n);
    const s = Math.max(b0 - a1, a0 - b1);
    if (!best || s > best.v + 0.01) best = { v: s, n, t, van: b0 - a1 > a0 - b1 ? a1 : b1 };
  }
  const [a0, a1] = spreiding(A, best.t), [b0, b1] = spreiding(B, best.t);
  const o0 = Math.max(a0, b0), o1 = Math.min(a1, b1);
  if (best.v <= 0 || o1 - o0 < 60) return null;
  const m = (o0 + o1) / 2, punt = k => [best.n[0] * k + best.t[0] * m, best.n[1] * k + best.t[1] * m];
  return { v: best.v, a: punt(best.van), b: punt(best.van + best.v) };
}
function smalleDoorgangen(room, items) {
  const groot = items.filter(it => Math.max(it.w, it.d) > 60), out = [];
  for (let i = 0; i < groot.length; i++) for (let j = i + 1; j < groot.length; j++) {
    const x = groot[i], y = groot[j];
    if ((isZit(x) && isLageTafel(y)) || (isZit(y) && isLageTafel(x))) continue;
    const g = tussenruimte(itemPoly(x), itemPoly(y));
    if (!g || g.v < 20 || g.v >= ROUTE) continue;
    if (!pointInPoly([(g.a[0] + g.b[0]) / 2, (g.a[1] + g.b[1]) / 2], room.vorm)) continue;
    out.push({ ...g, ids: [x.id, y.id], tekst: `Tussen ${x.naam} en ${y.naam} zit ${Math.round(g.v)} cm; om erlangs te lopen is ${ROUTE} cm prettig.` });
  }
  return out;
}

function afstandTot(x, y, segs) {
  let m = Infinity;
  for (const [ax, ay, bx, by] of segs) {
    const vx = bx - ax, vy = by - ay; let t = ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = x - ax - vx * t, dy = y - ay - vy * t, d = dx * dx + dy * dy; if (d < m) m = d;
  }
  return Math.sqrt(m);
}
const zijden = poly => poly.map((p, i) => { const q = poly[(i + 1) % poly.length]; return [p[0], p[1], q[0], q[1]]; });

/* Breedste route: per vakje de breedste doorgang waarlangs je er vanaf start kunt komen, en waar die het smalst is. */
function breedsteRoute(ruimte, nx, start) {
  const n = ruimte.length, best = new Int16Array(n).fill(-1), knel = new Int32Array(n).fill(-1), klaar = new Uint8Array(n);
  const bak = Array.from({ length: ROUTE_MAX + 1 }, () => []);
  best[start] = Math.max(0, ruimte[start]); knel[start] = start; bak[best[start]].push(start);
  for (let b = ROUTE_MAX; b > 0; b--) while (bak[b].length) {
    const i = bak[b].pop(); if (klaar[i]) continue; klaar[i] = 1; const x = i % nx;
    for (const j of [x > 0 ? i - 1 : -1, x < nx - 1 ? i + 1 : -1, i - nx, i + nx]) {
      if (j < 0 || j >= n || klaar[j] || ruimte[j] < 0) continue;
      const v = Math.min(b, ruimte[j]); if (v <= best[j]) continue;
      best[j] = v; knel[j] = v < b ? j : knel[i]; bak[v].push(j);
    }
  }
  return { best, knel };
}
function knelpunten(room, items) {
  const deuren = room.openingen.filter(o => o.type === "deur"); if (!deuren.length) return [];
  const bb = bbox(room), cel = Math.max(5, Math.sqrt(bb.w * bb.h / 10000));
  const nx = Math.ceil(bb.w / cel) + 1, ny = Math.ceil(bb.h / cel) + 1, n = nx * ny;
  /* een deuropening is geen muur */
  const muren = [];
  walls(room).forEach(w => {
    let s = 0; const stuk = (a, b) => { if (b - a > 0.5) muren.push([...add(w.p, w.d, a), ...add(w.p, w.d, b)]); };
    deuren.filter(o => o.wand === w.i).sort((a, b) => a.pos - b.pos).forEach(o => { stuk(s, o.pos); s = Math.max(s, o.pos + o.breedte); });
    stuk(s, w.len);
  });
  const blok = [...items.map(it => ({ it, poly: itemPoly(it) })), ...room.vastePunten.filter(v => v.type === "kolom").map(v => ({ vast: true, poly: vpPoly(room, v) }))]
    .map(b => ({ ...b, segs: zijden(b.poly), bb: aabb(b.poly), bij: [] }));
  const leeg = new Int16Array(n).fill(-1), vol = new Int16Array(n).fill(-1);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = bb.x0 + i * cel, y = bb.y0 + j * cel, k = j * nx + i; if (!pointInPoly([x, y], room.vorm)) continue;
    let basis = afstandTot(x, y, muren), d = basis;
    for (const b of blok) {
      if (x < b.bb.x0 - 60 || x > b.bb.x1 + 60 || y < b.bb.y0 - 60 || y > b.bb.y1 + 60) continue;
      const e = pointInPoly([x, y], b.poly) ? 0 : afstandTot(x, y, b.segs);
      if (b.vast) basis = Math.min(basis, e); else if (e > 0 && e < 60) b.bij.push(k);
      d = Math.min(d, e);
    }
    leeg[k] = Math.min(ROUTE_MAX, Math.round(basis * 2)); vol[k] = Math.min(ROUTE_MAX, Math.round(d * 2));
  }
  const bijDeur = o => {
    const { w, p0, p1 } = opGeom(room, o), m = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
    for (const s of [0.6, 1.2, 2]) { const p = add(m, w.n, cel * s), i = Math.round((p[0] - bb.x0) / cel), j = Math.round((p[1] - bb.y0) / cel); const k = j * nx + i; if (i >= 0 && i < nx && j >= 0 && j < ny && leeg[k] >= 0) return k; }
    return -1;
  };
  const start = bijDeur(deuren[0]); if (start < 0) return [];
  const zonder = breedsteRoute(leeg, nx, start), met = breedsteRoute(vol, nx, start);
  const doelen = blok.filter(b => b.it && ROUTE_DOEL.has(b.it.type) && !isLageTafel(b.it)).map(b => ({ naam: b.it.naam, cellen: b.bij, plek: [b.it.cx, b.it.cy] }));
  deuren.slice(1).forEach((o, i) => { const k = bijDeur(o); if (k >= 0) doelen.push({ naam: `deur ${i + 2}`, cellen: [k], plek: add(opGeom(room, o).p0, walls(room)[o.wand].d, o.breedte / 2) }); });
  const groepen = new Map();
  doelen.forEach(t => {
    let v = 0, kan = 0, plek = start;
    t.cellen.forEach(k => { if (zonder.best[k] > kan) kan = zonder.best[k]; if (met.best[k] > v) { v = met.best[k]; plek = met.knel[k]; } });
    /* de marge vangt de afronding op het raster op; alleen melden als de meubels de oorzaak zijn, niet een smalle kamer of deur */
    if (v >= Math.min(ROUTE, kan) - cel) return;
    if (v < 20) { v = 0; plek = -1; }
    const g = groepen.get(plek) || { v, namen: [], doel: t.plek, p: plek < 0 ? null : [bb.x0 + (plek % nx) * cel, bb.y0 + Math.floor(plek / nx) * cel] };
    g.namen.push(t.naam); groepen.set(plek, g);
  });
  return [...groepen.values()].map(g => {
    const wie = [...new Set(g.namen)].join(", ");
    return { ...g, tekst: g.v ? `Vanaf de deur loop je naar ${wie} door een doorgang van ongeveer ${Math.round(g.v / 5) * 5} cm; ${ROUTE} cm is prettig.` : `Niet bereikbaar vanaf de deur: ${wie}.` };
  });
}

const routeCache = new Map();
function looproutes(room, variant) {
  const items = variant.items.filter(isObstakelRoute);
  const key = JSON.stringify([room.vorm, room.openingen.filter(o => o.type === "deur").map(o => [o.wand, o.pos, o.breedte]), room.vastePunten.filter(v => v.type === "kolom").map(v => [v.x, v.y, v.w, v.d]), items.map(i => [i.id, i.naam, i.type, i.w, i.d, i.h, i.cx, i.cy, i.rot, i.rond])]);
  let res = routeCache.get(key);
  if (!res) {
    res = { smalle: smalleDoorgangen(room, items), knel: knelpunten(room, items) };
    if (routeCache.size > 20) routeCache.delete(routeCache.keys().next().value);
    routeCache.set(key, res);
  }
  return res;
}

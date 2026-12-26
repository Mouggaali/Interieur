/* =========================================================
   Tekenen
   ========================================================= */
const NS = "http://www.w3.org/2000/svg";
const S = (tag, a = {}, txt) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); if (txt != null) n.textContent = txt; return n; };
const svg = document.getElementById("svg");
const layer = S("g", { "pointer-events": "none" });
const hitRect = S("rect", { fill: "transparent", "pointer-events": "all" });
/* het ruitjespapier loopt buiten de muren door, met dezelfde vakken van 50 cm */
const velPat = S("pattern", { id: "ruit", width: 50, height: 50, patternUnits: "userSpaceOnUse" }), velLijn = S("path", { d: "M50 0H0V50", fill: "none", stroke: "var(--grid)" });
velPat.append(velLijn); const vel = S("rect", { fill: "url(#ruit)", "pointer-events": "none" });
svg.append(velPat, vel, layer, hitRect);
let WALL = 10;

function lum(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return 1; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
const ptsAttr = poly => poly.map(p => p.join(",")).join(" ");

/* render tekent een kamer + variant in een <g>; hergebruikt voor de editor, de vergelijking en de PNG. */
function render(g, room, variant, o = {}) {
  const bb = bbox(room); const M = Math.max(bb.w, bb.h);
  const wall = Math.max(10, M / 60), fs = o.fs || clamp(M / 48, 8, 22); const px = o.px || 1;
  const key = o.key || "m";
  g.replaceChildren();
  const poly = ptsAttr(room.vorm);
  const defs = S("defs"); const clip = S("clipPath", { id: "clip-" + key }); clip.append(S("polygon", { points: poly })); defs.append(clip); g.append(defs);
  const ond = room.onderlaag, ondUrl = ond && (onderlaagUrl[cur === o.roomId ? cur : o.roomId || cur] || (ond.asset && !isLokaalBeeld(ond.asset) ? "/_blob/" + ond.asset : null));
  const showOnd = ond && ond.zichtbaar !== false && ondUrl && o.onderlaag !== false;
  if (showOnd) g.append(S("image", { href: ondUrl, x: ond.x, y: ond.y, width: ond.pw * ond.cmPerPx, height: ond.ph * ond.cmPerPx, opacity: ond.doorzicht ?? 0.6, preserveAspectRatio: "none" }));
  g.append(S("polygon", { points: poly, fill: room.vloer || "var(--floor)", "fill-opacity": showOnd ? 0.25 : 1 }));
  const grid = S("g", { stroke: room.vloer && lum(room.vloer) < 0.5 ? "rgba(255,255,255,0.18)" : "var(--grid)", "clip-path": `url(#clip-${key})` });
  for (let x = Math.ceil(bb.x0 / 50) * 50; x < bb.x1; x += 50) grid.append(S("line", { x1: x, y1: bb.y0, x2: x, y2: bb.y1, "stroke-width": x % 100 ? 0.8 : 1.6 }));
  for (let y = Math.ceil(bb.y0 / 50) * 50; y < bb.y1; y += 50) grid.append(S("line", { x1: bb.x0, y1: y, x2: bb.x1, y2: y, "stroke-width": y % 100 ? 0.8 : 1.6 }));
  g.append(grid);
  const mono = { "font-family": "Inter, Segoe UI, sans-serif", "font-size": fs, fill: "var(--muted)", "text-anchor": "middle", "dominant-baseline": "middle" };
  const W = walls(room);

  /* vaste punten onder de meubels */
  room.vastePunten.forEach(v => {
    const selected = sel && sel.kind === "vp" && sel.id === v.id && o.interactive;
    const sw = selected ? fs * 0.25 : fs * 0.08;
    if (v.type === "radiator") { const p = vpPoly(room, v); g.append(S("polygon", { points: ptsAttr(p), fill: "var(--rad)", stroke: selected ? "var(--accent)" : "none", "stroke-width": sw })); }
    else if (v.type === "schuin") {
      const p = vpPoly(room, v); const id = "hatch-" + key + v.id;
      const pat = S("pattern", { id, width: 16, height: 16, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }); pat.append(S("line", { x1: 0, y1: 0, x2: 0, y2: 16, stroke: "var(--muted)", "stroke-width": 2, opacity: 0.5 })); defs.append(pat);
      g.append(S("polygon", { points: ptsAttr(p), fill: `url(#${id})`, stroke: selected ? "var(--accent)" : "var(--muted)", "stroke-width": sw, "stroke-dasharray": `${fs * 0.4} ${fs * 0.3}` }));
      if (o.labels !== false) { const c = aabb(p); g.append(S("text", { ...mono, x: (c.x0 + c.x1) / 2, y: (c.y0 + c.y1) / 2, "font-size": fs * 0.75 }, `schuin${v.hoogte ? " · " + v.hoogte + " cm" : ""}`)); }
    } else if (v.type === "kolom") { g.append(S("polygon", { points: ptsAttr(vpPoly(room, v)), fill: "var(--fg)", opacity: 0.8, stroke: selected ? "var(--accent)" : "none", "stroke-width": sw * 2 })); }
    else if (v.type === "lichtpunt") {
      const r = fs * 0.6; const gg = S("g", { stroke: selected ? "var(--accent)" : "var(--fg)", "stroke-width": fs * 0.12, fill: "none" });
      gg.append(S("circle", { cx: v.x, cy: v.y, r })); gg.append(S("line", { x1: v.x - r * 0.7, y1: v.y - r * 0.7, x2: v.x + r * 0.7, y2: v.y + r * 0.7 })); gg.append(S("line", { x1: v.x - r * 0.7, y1: v.y + r * 0.7, x2: v.x + r * 0.7, y2: v.y - r * 0.7 }));
      g.append(gg);
    } else {
      const gm = vpGeom(room, v); const c = add(gm.p0, gm.w.n, wall * 1.6); const r = fs * 0.36 * (selected ? 1.5 : 1);
      g.append(v.type === "tv" ? S("rect", { x: c[0] - r, y: c[1] - r, width: r * 2, height: r * 2, fill: selected ? "var(--accent)" : "var(--fg)" }) : S("circle", { cx: c[0], cy: c[1], r, fill: selected ? "var(--accent)" : "var(--fg)" }));
    }
  });

  const { bad, smalle, knel } = problems(room, variant);
  const items = [...variant.items].sort((a, b) => (SOFT.has(b.type) - SOFT.has(a.type)) || ((a.type === "lamp") - (b.type === "lamp")));
  items.forEach(it => g.append(drawItem(it, fs, bad.has(it.id) && o.interactive !== false, o.interactive && sel && sel.kind === "item" && sel.id === it.id, o.labels !== false)));

  if (o.light) drawLight(g, room, variant, key, fs);
  g.append(S("polygon", { points: poly, fill: "none", stroke: "var(--fg)", "stroke-width": wall, "stroke-linejoin": "miter" }));
  room.openingen.forEach(op => g.append(drawOpening(room, op, wall, fs, o.interactive && sel && sel.kind === "op" && sel.id === op.id)));

  if (o.labels !== false) W.forEach(w => {
    const m = add(add(w.p, w.d, w.len / 2), w.n, -(wall * 0.5 + fs * 1.1)); const vertical = Math.abs(w.d[0]) < 0.5;
    const t = (mode === "vorm" && o.interactive ? wallName(w.i) + " · " : "") + Math.round(w.len);
    g.append(S("text", { ...mono, x: m[0], y: m[1], transform: vertical ? `rotate(-90 ${m[0]} ${m[1]})` : "" }, t));
  });

  if (o.interactive && mode === "in") {
    smalle.filter(x => !(sel && x.ids.includes(sel.id))).forEach(x => {
      g.append(S("line", { x1: x.a[0], y1: x.a[1], x2: x.b[0], y2: x.b[1], stroke: "var(--warn)", "stroke-width": 2 * px }));
      const t = String(Math.round(x.v)), bw = (7.5 * t.length + 10) * px, mx = (x.a[0] + x.b[0]) / 2, my = (x.a[1] + x.b[1]) / 2;
      g.append(S("rect", { x: mx - bw / 2, y: my - 9 * px, width: bw, height: 18 * px, rx: 4 * px, fill: "var(--surface)", stroke: "var(--warn)", "stroke-width": 1.2 * px }));
      g.append(S("text", { ...mono, x: mx, y: my, fill: "var(--warn)", "font-size": 12 * px }, t));
    });
    knel.filter(x => x.p && !smalle.some(y => Math.hypot((y.a[0] + y.b[0]) / 2 - x.p[0], (y.a[1] + y.b[1]) / 2 - x.p[1]) < 60)).forEach(x =>
      g.append(S("circle", { cx: x.p[0], cy: x.p[1], r: Math.max(8 * px, x.v / 2), fill: "var(--warn)", "fill-opacity": 0.15, stroke: "var(--warn)", "stroke-width": 1.6 * px, "stroke-dasharray": `${5 * px} ${4 * px}` })));
  }
  if (o.labels !== false) drawMaten(g, room, o, px, fs);
  if (o.interactive) drawTrace(g, px);
  if (o.interactive) {
    if (mode === "vorm" && sel && sel.kind === "wall") {
      const w = W[sel.i]; if (w) g.append(S("line", { x1: w.p[0], y1: w.p[1], x2: w.q[0], y2: w.q[1], stroke: "var(--accent)", "stroke-width": wall * 1.3, "stroke-linecap": "round", opacity: 0.8 }));
    }
    if (mode === "vorm") W.forEach(w => { const m = add(w.p, w.d, w.len / 2); g.append(S("rect", { x: m[0] - 7 * px, y: m[1] - 7 * px, width: 14 * px, height: 14 * px, rx: 3 * px, fill: "var(--handle)", stroke: "var(--accent)", "stroke-width": 2 * px })); });
    if (sel && sel.kind === "item") {
      const it = variant.items.find(i => i.id === sel.id);
      if (it) {
        if (isObstacle(it)) clearances(room, variant, it).forEach(c => {
          const warn = c.v < ROUTE; const col = warn ? "var(--warn)" : "var(--accent)";
          g.append(S("line", { x1: c.a[0], y1: c.a[1], x2: c.b[0], y2: c.b[1], stroke: col, "stroke-width": 1.6 * px, "stroke-dasharray": `${5 * px} ${4 * px}` }));
          const mx = (c.a[0] + c.b[0]) / 2, my = (c.a[1] + c.b[1]) / 2; const t = `${Math.round(c.v)}`; const bw = (7.5 * t.length + 10) * px;
          g.append(S("rect", { x: mx - bw / 2, y: my - 9 * px, width: bw, height: 18 * px, rx: 4 * px, fill: "var(--surface)", stroke: col, "stroke-width": 1.2 * px }));
          g.append(S("text", { ...mono, x: mx, y: my, fill: col, "font-size": 12 * px }, t));
        });
        handles(it, px).forEach(hd => {
          if (hd.kind === "rot") {
            g.append(S("line", { x1: hd.from[0], y1: hd.from[1], x2: hd.p[0], y2: hd.p[1], stroke: "var(--accent)", "stroke-width": 1.5 * px }));
            g.append(S("circle", { cx: hd.p[0], cy: hd.p[1], r: 7 * px, fill: "var(--accent)", stroke: "var(--handle)", "stroke-width": 2 * px }));
          } else g.append(S("rect", { x: hd.p[0] - 6 * px, y: hd.p[1] - 6 * px, width: 12 * px, height: 12 * px, fill: "var(--handle)", stroke: "var(--accent)", "stroke-width": 2 * px }));
        });
      }
    }
  }
  return { fs, wall };
}

function drawItem(it, fs, isBad, selected, labels) {
  const g = S("g", { transform: `translate(${it.cx} ${it.cy}) rotate(${it.rot || 0})` });
  if (it.type === "lamp") return drawLamp(g, it, fs, isBad, selected);
  const w = it.w, d = it.d, x = -w / 2, y = -d / 2;
  const stroke = isBad ? "var(--warn)" : selected ? "var(--accent)" : "var(--fg)";
  const sw = selected || isBad ? fs * 0.22 : fs * 0.09;
  const fill = it.kleur || ({ bank: "var(--fabric)", fauteuil: "var(--fabric)", bed: "var(--surface)", box: "var(--surface)", kleed: "var(--rug)", plant: "var(--accent-soft)" }[it.type] || "var(--wood)");
  if (isRound(it)) {
    g.append(S("ellipse", { cx: 0, cy: 0, rx: w / 2, ry: d / 2, fill, stroke, "stroke-width": sw }));
    if (it.type === "plant") for (let a = 0; a < 6; a++) { const cx = Math.cos(a) * w * 0.18, cy = Math.sin(a) * d * 0.18; g.append(S("ellipse", { cx, cy, rx: w * 0.2, ry: d * 0.09, transform: `rotate(${a * 60} ${cx} ${cy})`, fill: "var(--accent)", opacity: 0.55 })); }
  } else {
    g.append(S("rect", { x, y, width: w, height: d, rx: it.type === "kleed" ? 0 : Math.min(6, w / 10), fill, stroke, "stroke-width": sw, "stroke-dasharray": it.type === "kleed" ? `${fs * 0.5} ${fs * 0.3}` : "none", opacity: it.type === "kleed" ? 0.85 : 1 }));
    const deco = S("g", { stroke: it.kleur && lum(it.kleur) < 0.45 ? "#FFFFFF" : "var(--fg)", "stroke-opacity": 0.35, "stroke-width": fs * 0.07, fill: "none" });
    if (it.type === "bank" || it.type === "fauteuil") {
      const back = Math.min(22, d * 0.25); deco.append(S("line", { x1: x, y1: y + back, x2: x + w, y2: y + back }));
      deco.append(S("line", { x1: x + 14, y1: y + back, x2: x + 14, y2: y + d })); deco.append(S("line", { x1: x + w - 14, y1: y + back, x2: x + w - 14, y2: y + d }));
      const seats = it.type === "fauteuil" ? 1 : Math.max(2, Math.round((w - 28) / 70));
      for (let k = 1; k < seats; k++) { const sx = x + 14 + (w - 28) * k / seats; deco.append(S("line", { x1: sx, y1: y + back, x2: sx, y2: y + Math.min(d, 95) })); }
    } else if (it.type === "bed") {
      const pw = w > 100 ? (w - 30) / 2 : w - 16; const ph = Math.min(40, d * 0.2);
      deco.append(S("rect", { x: x + 10, y: y + 10, width: pw, height: ph, rx: 6 }));
      if (w > 100) deco.append(S("rect", { x: x + 20 + pw, y: y + 10, width: pw, height: ph, rx: 6 }));
      deco.append(S("line", { x1: x, y1: y + d * 0.38, x2: x + w, y2: y + d * 0.38 }));
    } else if (it.type === "box") { for (let k = 1; k < 8; k++) deco.append(S("line", { x1: x + w * k / 8, y1: y, x2: x + w * k / 8, y2: y + d })); }
    else if (it.type === "stoel") deco.append(S("line", { x1: x, y1: y + d * 0.2, x2: x + w, y2: y + d * 0.2 }));
    else if (it.type === "kast") deco.append(S("line", { x1: x, y1: y + d * 0.82, x2: x + w, y2: y + d * 0.82 }));
    g.append(deco);
  }
  if (labels && Math.min(it.w, it.d) > fs * 2.4) {
    const ink = it.kleur ? (lum(it.kleur) < 0.5 ? "#FFFFFF" : "#22261F") : "var(--fg)";
    const lbl = S("g", { transform: `rotate(${-(it.rot || 0)})` });
    const ff = { "font-family": "Inter, Segoe UI, sans-serif", "text-anchor": "middle", "dominant-baseline": "middle", fill: ink };
    lbl.append(S("text", { ...ff, x: 0, y: -fs * 0.45, "font-size": fs * 0.85, "font-weight": 600 }, it.naam));
    lbl.append(S("text", { ...ff, x: 0, y: fs * 0.6, "font-size": fs * 0.72, "font-family": "Inter, Segoe UI, sans-serif", opacity: 0.75 }, `${it.w}×${it.d}`));
    g.append(lbl);
  }
  return g;
}

function drawOpening(room, op, wall, fs, selected) {
  const { w, p0, p1 } = opGeom(room, op); const grp = S("g");
  if (op.type === "raam") {
    grp.append(S("line", { x1: p0[0], y1: p0[1], x2: p1[0], y2: p1[1], stroke: "var(--bg)", "stroke-width": wall * 1.05 }));
    grp.append(S("line", { x1: p0[0], y1: p0[1], x2: p1[0], y2: p1[1], stroke: selected ? "var(--accent)" : "var(--glass)", "stroke-width": wall * (selected ? 0.95 : 0.6) }));
  } else {
    grp.append(S("line", { x1: p0[0], y1: p0[1], x2: p1[0], y2: p1[1], stroke: room.vloer || "var(--floor)", "stroke-width": wall * 1.1 }));
    const hinge = op.draai === "R" ? p1 : p0, free = op.draai === "R" ? p0 : p1;
    const soort = deurOpen(op), lijn = { stroke: "var(--accent)", "stroke-width": selected ? fs * 0.25 : fs * 0.1 };
    if (soort === "open") { [p0, p1].forEach(p => { const a = add(p, w.n, -wall * 0.6), b = add(p, w.n, wall * 0.6); grp.append(S("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], ...lijn })); }); return grp; }
    if (soort === "schuif") {
      const k = op.draai === "R" ? 0.5 : -0.5, a = add(add(p0, w.d, op.breedte * k), w.n, wall * 0.8), b = add(a, w.d, op.breedte);
      grp.append(S("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: "var(--accent)", "stroke-width": wall * (selected ? 0.6 : 0.35) })); return grp;
    }
    const nn = soort === "buiten" ? [-w.n[0], -w.n[1]] : w.n;
    const dir = [free[0] - hinge[0], free[1] - hinge[1]]; const r = op.breedte; const q = add(hinge, nn, r);
    const sweep = (dir[0] * nn[1] - dir[1] * nn[0]) > 0 ? 1 : 0;
    grp.append(S("path", { d: `M${free[0]} ${free[1]} A${r} ${r} 0 0 ${sweep} ${q[0]} ${q[1]} L${hinge[0]} ${hinge[1]}`, fill: "var(--accent-soft)", "fill-opacity": 0.5, stroke: "var(--accent)", "stroke-width": selected ? fs * 0.25 : fs * 0.1 }));
  }
  return grp;
}

/* handgrepen van het geselecteerde meubel, in kamer-cm */
function handles(it, px) {
  const a = (it.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const tw = ([x, y]) => [it.cx + x * c - y * s, it.cy + x * s + y * c];
  const out = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => ({ kind: "size", sx, sy, p: tw([sx * it.w / 2, sy * it.d / 2]) }));
  out.push({ kind: "rot", from: tw([0, -it.d / 2]), p: tw([0, -it.d / 2 - 28 * px]) });
  return out;
}

/* =========================================================
   Weergave (zoomen en schuiven)
   ========================================================= */
/* Hoeveel beeldpunten van het tekenvel aan elke kant achter zwevende onderdelen liggen. */
function bedekt() {
  const u = id => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return r.height ? r : null; }, H = svg.getBoundingClientRect().height;
  const t = Math.max(u("kop")?.bottom || 0, u("banner")?.bottom || 0) + 4;
  if (smalScherm()) return { l: 8, r: 8, t, b: Math.min(H * 0.62, H - (u("beeld")?.top ?? H * 0.6)) + 4 };
  const W = svg.getBoundingClientRect().width, l = (u("links") || u("taken"))?.right + 8 || 16, re = u("rechts"), r = re && re.left - l > 260 ? W - re.left + 8 : 16;
  return { l, r, t, b: H - (u("beeld")?.top ?? H) + 8 };
}
/* Viewbox waarin een vak (in cm) precies past in het vrije deel van het scherm. */
function pasIn(vak, pad) {
  const s = svg.getBoundingClientRect(), W = s.width || 800, H = s.height || 600, i = bedekt(), fw = Math.max(80, W - i.l - i.r), fh = Math.max(80, H - i.t - i.b);
  const k = Math.max((vak.w + 2 * pad) / fw, (vak.h + 2 * pad) / fh);
  return { x: vak.x + vak.w / 2 - (i.l + fw / 2) * k, y: vak.y + vak.h / 2 - (i.t + fh / 2) * k, w: W * k, h: H * k };
}
function fitView(id = cur) {
  const bb = bbox(state[id]); const pad = Math.max(40, Math.max(bb.w, bb.h) * 0.07, buitenRuimte(state[id]));
  views[id] = { ...pasIn({ x: bb.x0, y: bb.y0, w: bb.w, h: bb.h }, pad), auto: true };
}
function applyView() {
  if (!views[cur]) fitView();
  const v = views[cur]; svg.setAttribute("viewBox", `${v.x} ${v.y} ${v.w} ${v.h}`);
  hitRect.setAttribute("x", v.x - v.w); hitRect.setAttribute("y", v.y - v.h); hitRect.setAttribute("width", v.w * 3); hitRect.setAttribute("height", v.h * 3);
  ["x", "y", "width", "height"].forEach(k => vel.setAttribute(k, hitRect.getAttribute(k))); velLijn.setAttribute("stroke-width", pxUnit());
  plaatsSnel();
}
function zoomAt(k, cx, cy) {
  const v = views[cur]; const bb = bbox(R()); const M = Math.max(bb.w, bb.h);
  const nw = clamp(v.w * k, M * 0.15, M * 6); k = nw / v.w;
  v.x = cx - (cx - v.x) * k; v.y = cy - (cy - v.y) * k; v.w *= k; v.h *= k; v.auto = false; draw();
}
const pxUnit = () => { const r = svg.getBoundingClientRect(); return r.width ? views[cur].w / r.width : 1; };


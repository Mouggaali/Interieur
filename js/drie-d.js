/* =========================================================
   3D (isometrisch)
   ========================================================= */
function draw3d() {
  const room = R(), v = V(), bb = bbox(room), H = room.hoogte || 260;
  const cx = bb.x0 + bb.w / 2, cy = bb.y0 + bb.h / 2; const a = view3d * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
  const rot = (x, y) => [(x - cx) * ca - (y - cy) * sa, (x - cx) * sa + (y - cy) * ca];
  const C30 = Math.cos(Math.PI / 6), S30 = 0.5;
  const P = (x, y, z) => { const [rx, ry] = rot(x, y); return [(rx - ry) * C30, (rx + ry) * S30 - z]; };
  const depth = (x, y) => { const [rx, ry] = rot(x, y); return rx + ry; };
  const facesViewer = (nx, ny) => { const r = [nx * ca - ny * sa, nx * sa + ny * ca]; return r[0] + r[1] > 0.01; };
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const g = layer; g.replaceChildren();
  const quad = (pts, fill, extra = {}) => S("polygon", { points: pts.map(p => p.join(",")).join(" "), fill, stroke: "var(--fg)", "stroke-width": 1, "stroke-opacity": 0.35, "stroke-linejoin": "round", ...extra });
  g.append(quad(room.vorm.map(p => P(p[0], p[1], 0)), room.vloer || "var(--floor)"));
  const W = walls(room); const backWalls = [], frontWalls = [];
  W.forEach(w => (facesViewer(-w.n[0], -w.n[1]) ? frontWalls : backWalls).push(w));
  const wallFace = (w, hh) => [P(...w.p, 0), P(...w.q, 0), P(...w.q, hh), P(...w.p, hh)];
  backWalls.sort((A, B) => depth(...add(A.p, A.d, A.len / 2)) - depth(...add(B.p, B.d, B.len / 2))).forEach(w => {
    g.append(quad(wallFace(w, H), "var(--line)"));
    g.append(quad(wallFace(w, H), "#000000", { "fill-opacity": Math.abs(rot(w.n[0] + cx, w.n[1] + cy)[0]) > 0.5 ? 0.04 : 0.1, stroke: "none" }));
    room.vastePunten.filter(p => p.type === "radiator" && p.wand === w.i).forEach(p => { const g0 = vpGeom(room, p); g.append(quad([P(...g0.p0, 15), P(...g0.p1, 15), P(...g0.p1, 75), P(...g0.p0, 75)], "var(--rad)")); });
    room.openingen.filter(o => o.wand === w.i).forEach(o => {
      const p0 = add(w.p, w.d, o.pos), p1 = add(p0, w.d, o.breedte);
      const z0 = o.type === "raam" ? (o.borstwering ?? 90) : 0, z1 = o.type === "raam" ? z0 + (o.hoogte ?? 140) : (o.hoogte ?? 211);
      g.append(quad([P(...p0, z0), P(...p1, z0), P(...p1, z1), P(...p0, z1)], o.type === "raam" ? "var(--glass)" : "var(--wood)", { "fill-opacity": o.type === "raam" ? 0.45 : 0.7 }));
    });
    (room.wandObjecten || []).filter(o => o.wand === w.i).forEach(o => {
      const p0 = add(add(w.p, w.d, o.pos), w.n, 1), p1 = add(p0, w.d, o.breedte);
      g.append(quad([P(...p0, o.z), P(...p1, o.z), P(...p1, o.z + o.hoogte), P(...p0, o.z + o.hoogte)], o.kleur || (o.type === "tv" ? "#222222" : o.type === "gordijn" ? "var(--rug)" : o.type === "spiegel" ? "var(--glass)" : "var(--wood)")));
    });
  });
  const items = [...v.items].sort((A, B) => (SOFT.has(B.type) - SOFT.has(A.type)) || (depth(A.cx, A.cy) - depth(B.cx, B.cy)));
  items.forEach(it => {
    if (it.type === "lamp") {
      const c = P(it.cx, it.cy, itemH(it)); const col = (SOORT[it.soort] || SOORT.algemeen)[1];
      if (it.lamp === "hang") { const t = P(it.cx, it.cy, H); g.append(S("line", { x1: c[0], y1: c[1], x2: t[0], y2: t[1], stroke: "var(--fg)", "stroke-width": 1 })); }
      if (it.lamp === "vloer" || it.lamp === "lees") { const b = P(it.cx, it.cy, 0); g.append(S("line", { x1: c[0], y1: c[1], x2: b[0], y2: b[1], stroke: "var(--fg)", "stroke-width": 2 })); }
      g.append(S("circle", { cx: c[0], cy: c[1], r: 36, fill: col, opacity: 0.18 })); g.append(S("circle", { cx: c[0], cy: c[1], r: 13, fill: col, opacity: 0.95 }));
      return;
    }
    const poly = itemPoly(it); const hh = Math.max(1, itemH(it));
    const fill = it.kleur || css({ bank: "--fabric", fauteuil: "--fabric", bed: "--surface", box: "--surface", kleed: "--rug", plant: "--accent-soft" }[it.type] || "--wood");
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const p = poly[i], q = poly[(i + 1) % n]; let nx = q[1] - p[1], ny = -(q[0] - p[0]);
      const mid = [(p[0] + q[0]) / 2 - it.cx, (p[1] + q[1]) / 2 - it.cy]; if (nx * mid[0] + ny * mid[1] < 0) { nx = -nx; ny = -ny; }
      if (!facesViewer(nx, ny)) continue;
      const rn = [nx * ca - ny * sa, nx * sa + ny * ca]; const pts = [P(...p, 0), P(...q, 0), P(...q, hh), P(...p, hh)];
      g.append(quad(pts, fill, { stroke: n > 4 ? "none" : "var(--fg)" })); g.append(quad(pts, "#000000", { "fill-opacity": rn[0] > rn[1] ? 0.14 : 0.28, stroke: "none" }));
    }
    g.append(quad(poly.map(p => P(p[0], p[1], hh)), fill));
    if (Math.min(it.w, it.d) > 40 && it.type !== "kleed") { const c = P(it.cx, it.cy, hh); g.append(S("text", { x: c[0], y: c[1], "font-family": "Inter, Segoe UI, sans-serif", "font-size": 13, "font-weight": 600, fill: it.kleur && lum(it.kleur) < 0.5 ? "#FFFFFF" : "#22261F", "text-anchor": "middle", "dominant-baseline": "middle", opacity: 0.8 }, it.naam)); }
  });
  frontWalls.forEach(w => { g.append(quad(wallFace(w, 25), "var(--line)")); g.append(quad(wallFace(w, 25), "#000000", { "fill-opacity": 0.12, stroke: "none" })); });
  const all = [...room.vorm.map(p => P(p[0], p[1], 0)), ...room.vorm.map(p => P(p[0], p[1], H))];
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = Math.max(x1 - x0, y1 - y0) * 0.06; let vw = x1 - x0 + 2 * pad, vh = y1 - y0 + 2 * pad; const asp = aspect(); if (vw / vh < asp) vw = vh * asp; else vh = vw / asp;
  const vb = { x: (x0 + x1) / 2 - vw / 2, y: (y0 + y1) / 2 - vh / 2, w: vw, h: vh };
  svg.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  hitRect.setAttribute("x", vb.x); hitRect.setAttribute("y", vb.y); hitRect.setAttribute("width", vb.w); hitRect.setAttribute("height", vb.h);
}
function render3dPanel() {
  const v = V();
  put(h("h2", { text: "3D-weergave" }),
    h("p", { class: "hint", text: "Een vereenvoudigd 3D-beeld met de hoogte en kleur van elk meubel. De muren aan jouw kant zijn laag getekend zodat je naar binnen kijkt. Bewerken doe je in Inrichten." }),
    h("div", { class: "btns" },
      h("button", { class: "btn sm", type: "button", text: "↺ Draai", onclick: () => { view3d = (view3d + 3) % 4; draw(); } }),
      h("button", { class: "btn sm", type: "button", text: "Draai ↻", onclick: () => { view3d = (view3d + 1) % 4; draw(); } })),
    h("h3", { text: "Hoogtes (klik om aan te passen)" }),
    v.items.length ? h("div", { class: "list" }, v.items.filter(i => i.type !== "kleed").map(i => h("button", { type: "button", onclick: () => { mode = "in"; sel = { kind: "item", id: i.id }; draw(); } }, i.naam, h("span", { text: `${itemH(i)} cm` })))) : h("p", { class: "empty", text: "Nog geen meubels." }));
}


/* =========================================================
   Meetlint
   ========================================================= */
function drawMaten(g, room, o, px, fs) {
  const list = (room.maten || []).map(m => ({ ...m }));
  if (o.interactive && tempMeasure) list.push({ ...tempMeasure, temp: true });
  list.forEach(m => {
    const L = Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]); if (L < 1) return;
    const col = m.temp ? "var(--accent)" : "var(--fg)"; const u = o.interactive ? px : fs / 12;
    const dir = [(m.b[0] - m.a[0]) / L, (m.b[1] - m.a[1]) / L], nrm = [-dir[1], dir[0]];
    g.append(S("line", { x1: m.a[0], y1: m.a[1], x2: m.b[0], y2: m.b[1], stroke: col, "stroke-width": 1.8 * u }));
    [m.a, m.b].forEach(p => g.append(S("line", { x1: p[0] - nrm[0] * 7 * u, y1: p[1] - nrm[1] * 7 * u, x2: p[0] + nrm[0] * 7 * u, y2: p[1] + nrm[1] * 7 * u, stroke: col, "stroke-width": 1.8 * u })));
    const mx = (m.a[0] + m.b[0]) / 2, my = (m.a[1] + m.b[1]) / 2; const t = `${Math.round(L)} cm`; const bw = (7.5 * t.length + 10) * u;
    g.append(S("rect", { x: mx - bw / 2, y: my - 10 * u, width: bw, height: 20 * u, rx: 4 * u, fill: m.temp ? "var(--accent)" : "var(--surface)", stroke: col, "stroke-width": 1.2 * u }));
    g.append(S("text", { x: mx, y: my, "font-family": "JetBrains Mono, Consolas, monospace", "font-size": 12.5 * u, fill: m.temp ? "var(--surface)" : "var(--fg)", "text-anchor": "middle", "dominant-baseline": "middle" }, t));
  });
}
function renderMeasurePanel() {
  const r = R(); const len = m => Math.round(Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]));
  put(h("h2", { text: "Meetlint" }),
    h("p", { class: "hint", text: "Sleep in de plattegrond om te meten, in stappen van 5 cm. Houd Shift ingedrukt om vrij te meten." }),
    tempMeasure ? h("p", {}, h("strong", { text: `${len(tempMeasure)} cm` })) : null,
    tempMeasure ? h("button", { class: "btn sm primary", type: "button", text: "Maat vastzetten", onclick: () => { r.maten = r.maten || []; r.maten.push({ id: uid(), a: tempMeasure.a, b: tempMeasure.b }); tempMeasure = null; save(); draw(); } }) : null,
    (r.maten || []).length ? h("h3", { text: "Vastgezette maten (klik om te wissen)" }) : null,
    (r.maten || []).length ? h("div", { class: "list" }, r.maten.map(m => h("button", { type: "button", onclick: () => { r.maten = r.maten.filter(x => x.id !== m.id); save(); draw(); } }, `${len(m)} cm`, h("span", { text: "wis" })))) : null,
    h("button", { class: "btn sm", type: "button", text: "Meetlint uit", onclick: () => { measuring = false; tempMeasure = null; draw(); } }));
}

/* =========================================================
   Wandaanzicht
   ========================================================= */
function wallItems(room, v, i) {
  const w = walls(room)[i]; if (!w) return [];
  return v.items.filter(it => it.type !== "kleed" && !(it.type === "lamp" && ["hang", "spot"].includes(it.lamp))).map(it => {
    const poly = itemPoly(it); const ds = poly.map(p => (p[0] - w.p[0]) * w.n[0] + (p[1] - w.p[1]) * w.n[1]);
    const ts = poly.map(p => (p[0] - w.p[0]) * w.d[0] + (p[1] - w.p[1]) * w.d[1]);
    return { it, dist: Math.min(...ds), t0: Math.min(...ts), t1: Math.max(...ts) };
  }).filter(x => x.dist <= 25 && x.t1 > 0 && x.t0 < w.len);
}
function elevProblems(room, i) {
  const out = []; const objs = (room.wandObjecten || []).filter(o => o.wand === i);
  const holes = room.openingen.filter(o => o.wand === i).map(o => ({ naam: o.type === "raam" ? "het raam" : "de deur", x0: o.pos, x1: o.pos + o.breedte, z0: o.type === "raam" ? (o.borstwering ?? 90) : 0, z1: o.type === "raam" ? (o.borstwering ?? 90) + (o.hoogte ?? 140) : (o.hoogte ?? 211) }));
  const near = wallItems(room, V(room), i);
  objs.forEach(ob => {
    if (ob.type !== "gordijn") holes.forEach(hl => { if (ob.pos < hl.x1 && ob.pos + ob.breedte > hl.x0 && ob.z < hl.z1 && ob.z + ob.hoogte > hl.z0) out.push(`${ob.naam} hangt voor ${hl.naam}.`); });
    if (ob.z + ob.hoogte > (room.hoogte || 260)) out.push(`${ob.naam} komt boven het plafond uit.`);
    near.forEach(x => { if (ob.type !== "gordijn" && ob.pos < x.t1 && ob.pos + ob.breedte > x.t0 && ob.z < itemH(x.it)) out.push(`${ob.naam} hangt achter of in ${x.it.naam} (die is ${itemH(x.it)} cm hoog).`); });
    if (ob.type === "schilderij" && !near.some(x => ob.pos < x.t1 && ob.pos + ob.breedte > x.t0) && Math.abs(ob.z + ob.hoogte / 2 - 150) > 25) out.push(`${ob.naam}: het midden hangt op ${Math.round(ob.z + ob.hoogte / 2)} cm. Boven een lege wand is ongeveer 150 cm (ooghoogte) prettig.`);
  });
  return [...new Set(out)];
}
function drawElev() {
  const room = R(), v = V(), W = walls(room), w = W[elev.i]; if (!w) { elev = null; return; }
  const H = room.hoogte || 260, L = w.len; const pad = Math.max(50, Math.max(L, H) * 0.12);
  const asp = aspect(); let vw = L + 2 * pad, vh = H + 2 * pad; if (vw / vh < asp) vw = vh * asp; else vh = vw / asp;
  const vb = { x: L / 2 - vw / 2, y: H / 2 - vh / 2, w: vw, h: vh };
  svg.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  hitRect.setAttribute("x", vb.x); hitRect.setAttribute("y", vb.y); hitRect.setAttribute("width", vb.w); hitRect.setAttribute("height", vb.h);
  const g = layer; g.replaceChildren(); const Y = z => H - z; const fs = clamp(Math.max(L, H) / 40, 8, 20); const px = vb.w / (svg.getBoundingClientRect().width || 800);
  const mono = { "font-family": "JetBrains Mono, Consolas, monospace", "font-size": fs, fill: "var(--muted)", "text-anchor": "middle", "dominant-baseline": "middle" };
  g.append(S("rect", { x: 0, y: 0, width: L, height: H, fill: "var(--floor)", stroke: "var(--fg)", "stroke-width": 3 * px }));
  g.append(S("line", { x1: 0, y1: Y(150), x2: L, y2: Y(150), stroke: "var(--muted)", "stroke-dasharray": `${6 * px} ${5 * px}`, "stroke-width": px }));
  g.append(S("text", { ...mono, x: 4, y: Y(150) - fs * 0.7, "text-anchor": "start", "font-size": fs * 0.75 }, "ooghoogte 150"));
  room.vastePunten.filter(p => VP[p.type].wall && p.wand === elev.i).forEach(p => {
    if (p.type === "radiator") g.append(S("rect", { x: p.pos, y: Y(75), width: p.breedte, height: 60, fill: "var(--rad)", opacity: 0.85 }));
    else if (p.type === "schuin") g.append(S("polygon", { points: ptsAttr([[p.pos, Y(H)], [p.pos + p.breedte, Y(H)], [p.pos + p.breedte, Y(p.hoogte || 120)], [p.pos, Y(p.hoogte || 120)]]), fill: "var(--muted)", opacity: 0.3 }));
    else g.append(S("rect", { x: p.pos - 4, y: Y(p.type === "tv" ? 40 : 30) - 4, width: 8, height: 8, fill: "var(--fg)" }));
  });
  room.openingen.filter(o => o.wand === elev.i).forEach(o => {
    if (o.type === "raam") { const z0 = o.borstwering ?? 90, hh = o.hoogte ?? 140; g.append(S("rect", { x: o.pos, y: Y(z0 + hh), width: o.breedte, height: hh, fill: "var(--glass)", "fill-opacity": 0.35, stroke: "var(--glass)", "stroke-width": 2 * px })); g.append(S("line", { x1: o.pos + o.breedte / 2, y1: Y(z0 + hh), x2: o.pos + o.breedte / 2, y2: Y(z0), stroke: "var(--glass)", "stroke-width": px })); }
    else { const hh = o.hoogte ?? 211; g.append(S("rect", { x: o.pos, y: Y(hh), width: o.breedte, height: hh, fill: "var(--surface)", stroke: "var(--accent)", "stroke-width": 2 * px })); }
  });
  wallItems(room, v, elev.i).forEach(x => {
    const hh = itemH(x.it); const t0 = Math.max(0, x.t0), t1 = Math.min(L, x.t1);
    g.append(S("rect", { x: t0, y: Y(hh), width: t1 - t0, height: hh, fill: x.it.kleur || "var(--wood)", "fill-opacity": 0.9, stroke: "var(--fg)", "stroke-width": px }));
    if (t1 - t0 > fs * 3) g.append(S("text", { ...mono, x: (t0 + t1) / 2, y: Y(hh / 2), fill: x.it.kleur && lum(x.it.kleur) < 0.5 ? "#FFFFFF" : "var(--fg)", "font-size": fs * 0.75 }, `${x.it.naam} · ${hh}`));
  });
  (room.wandObjecten || []).filter(o => o.wand === elev.i).forEach(o => {
    const selected = sel && sel.kind === "wobj" && sel.id === o.id;
    const fill = o.kleur || (o.type === "gordijn" ? "var(--rug)" : o.type === "tv" ? "#222222" : o.type === "spiegel" ? "var(--glass)" : "var(--wood)");
    g.append(S("rect", { x: o.pos, y: Y(o.z + o.hoogte), width: o.breedte, height: Math.max(o.hoogte, 2), fill, "fill-opacity": o.type === "gordijn" ? 0.75 : 0.95, stroke: selected ? "var(--accent)" : "var(--fg)", "stroke-width": (selected ? 3 : 1) * px }));
    if (o.breedte > fs * 3 && o.hoogte > fs) g.append(S("text", { ...mono, x: o.pos + o.breedte / 2, y: Y(o.z + o.hoogte / 2), fill: (o.kleur && lum(o.kleur) < 0.5) || o.type === "tv" ? "#FFFFFF" : "var(--fg)", "font-size": fs * 0.7 }, o.naam));
    if (selected) g.append(S("text", { ...mono, x: o.pos + o.breedte / 2, y: Y(o.z) + fs * 0.9, fill: "var(--accent)", "font-size": fs * 0.75 }, `${o.z} cm van vloer`));
  });
  g.append(S("text", { ...mono, x: L / 2, y: H + pad * 0.5 }, `Muur ${wallName(elev.i)} · ${Math.round(L)} cm`));
  g.append(S("text", { ...mono, x: -pad * 0.5, y: H / 2, transform: `rotate(-90 ${-pad * 0.5} ${H / 2})` }, `${H} cm`));
}
function elevHit(p) {
  const room = R(), H = room.hoogte || 260; const z = H - p[1];
  const objs = (room.wandObjecten || []).filter(o => o.wand === elev.i && p[0] >= o.pos - 3 && p[0] <= o.pos + o.breedte + 3 && z >= o.z - 3 && z <= o.z + Math.max(o.hoogte, 6) + 3);
  objs.sort((a, b) => a.breedte * a.hoogte - b.breedte * b.hoogte);
  return objs[0] || null;
}
function addWobj(type) {
  const r = R(), d = WOBJ[type], w = walls(r)[elev.i];
  const o = { id: uid(), type, naam: d.naam, wand: elev.i, breedte: Math.min(d.b, Math.round(w.len)), hoogte: d.h, z: d.z, pos: Math.max(0, snap((w.len - d.b) / 2)) };
  if (type === "gordijn") o.hoogte = Math.max(50, (r.hoogte || 260) - 10);
  r.wandObjecten = r.wandObjecten || []; r.wandObjecten.push(o); sel = { kind: "wobj", id: o.id }; save(); draw();
}
function renderElevPanel() {
  const r = R(); const o = sel && sel.kind === "wobj" ? (r.wandObjecten || []).find(x => x.id === sel.id) : null;
  const W = walls(r);
  if (o) {
    const len = W[elev.i].len;
    put(h("h2", { text: o.naam }),
      textField("e-naam", "Naam", o.naam, x => { o.naam = x || o.naam; save(); draw(); }),
      h("div", { class: "row" }, numField("e-b", "Breedte", o.breedte, x => { o.breedte = Math.min(x, len); o.pos = clamp(o.pos, 0, len - o.breedte); save(); draw(); }), numField("e-h", "Hoogte", o.hoogte, x => { o.hoogte = x; save(); draw(); })),
      h("div", { class: "row" }, numField("e-z", "Onderkant vanaf vloer", o.z, x => { o.z = x; save(); draw(); }, "cm", 0), numField("e-pos", "Vanaf begin muur", Math.round(o.pos), x => { o.pos = clamp(x, 0, len - o.breedte); save(); draw(); }, "cm", 0)),
      h("h3", { text: "Kleur" }), swatches(PALET, o.kleur, c => { o.kleur = c; save(); draw(); }, true),
      h("div", { class: "btns" }, h("button", { class: "btn sm danger", type: "button", text: "Verwijder", onclick: () => { r.wandObjecten = r.wandObjecten.filter(x => x.id !== o.id); sel = null; save(); draw(); } }), h("button", { class: "btn sm", type: "button", text: "Klaar", onclick: () => { sel = null; draw(); } })));
    return;
  }
  const pr = elevProblems(r, elev.i); const near = wallItems(r, V(), elev.i);
  put(h("h2", { text: `Wandaanzicht muur ${wallName(elev.i)}` }),
    h("p", { class: "hint", text: "Je kijkt van binnen de kamer recht tegen de muur aan. Meubels tot 25 cm van de muur staan erop met hun hoogte. Sleep wandobjecten om ze te verplaatsen." }),
    h("h3", { text: "Aan de muur hangen" }),
    h("div", { class: "btns" }, Object.entries(WOBJ).map(([t, d]) => h("button", { class: "btn sm", type: "button", text: "+ " + d.naam, onclick: () => addWobj(t) }))),
    near.length ? h("h3", { text: "Meubels tegen deze muur" }) : null,
    near.length ? h("div", { class: "list" }, near.map(x => h("button", { type: "button", onclick: () => { elev = null; mode = "in"; sel = { kind: "item", id: x.it.id }; draw(); } }, x.it.naam, h("span", { text: `${itemH(x.it)} cm hoog` })))) : null,
    pr.length ? h("h3", { text: "Let op" }) : null, pr.length ? h("ul", { class: "warnlist" }, pr.map(t => h("li", { text: t }))) : null,
    h("div", { class: "btns" },
      h("button", { class: "btn sm", type: "button", text: "← Vorige muur", onclick: () => { elev.i = (elev.i - 1 + W.length) % W.length; sel = null; draw(); } }),
      h("button", { class: "btn sm", type: "button", text: "Volgende muur →", onclick: () => { elev.i = (elev.i + 1) % W.length; sel = null; draw(); } })),
    h("button", { class: "btn sm primary", type: "button", text: "Terug naar plattegrond", onclick: () => { elev = null; sel = null; draw(); } }));
}


/* =========================================================
   Lampen en lichtplan
   ========================================================= */
function drawLamp(g, it, fs, isBad, selected) {
  const col = (SOORT[it.soort] || SOORT.algemeen)[1];
  const stroke = isBad ? "var(--warn)" : selected ? "var(--accent)" : "var(--fg)"; const sw = selected || isBad ? fs * 0.2 : fs * 0.09;
  if (it.lamp === "strip" || it.lamp === "wand") { g.append(S("rect", { x: -it.w / 2, y: -it.d / 2, width: it.w, height: Math.max(4, it.d), fill: col, stroke, "stroke-width": sw, rx: 2 })); return g; }
  const r = Math.max(it.w, it.d) / 2;
  g.append(S("circle", { cx: 0, cy: 0, r, fill: col, "fill-opacity": 0.85, stroke, "stroke-width": sw }));
  const k = r * 0.55; const lines = S("g", { stroke: "#22261F", "stroke-width": Math.max(1.5, fs * 0.08), "stroke-opacity": 0.7 });
  lines.append(S("line", { x1: -k, y1: -k, x2: k, y2: k })); lines.append(S("line", { x1: -k, y1: k, x2: k, y2: -k }));
  g.append(lines);
  return g;
}
const lampItems = v => v.items.filter(i => i.type === "lamp");
/* Grove benadering: lichtbron als punt, cosinuswet op een werkvlak van 75 cm. Alleen bedoeld als schatting. */
function luxAt(x, y, lamps) {
  let e = 0;
  lamps.forEach(l => {
    const dz = Math.max(0.3, (itemH(l) - 75) / 100); const dx = (x - l.cx) / 100, dy = (y - l.cy) / 100;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz); const I = (Number(l.lumen) || 0) / (2 * Math.PI);
    e += I * dz / (d * d * d);
  });
  return e;
}
function lightStats(room = R(), v = V(room), roomId = cur) {
  const lamps = lampItems(v); const bb = bbox(room); let n = 0, dark = 0, sum = 0; const cells = [];
  for (let x = bb.x0 + 12.5; x < bb.x1; x += 25) for (let y = bb.y0 + 12.5; y < bb.y1; y += 25) {
    if (!pointInPoly([x, y], room.vorm)) continue; const e = luxAt(x, y, lamps); n++; sum += e; if (e < 50) { dark++; cells.push([x, y]); }
  }
  const area = areaM2(room); const lumen = lamps.reduce((s, l) => s + (Number(l.lumen) || 0), 0);
  const target = Math.round(area * (LUMEN_M2[kamer(roomId)?.soort] || 150));
  const out = [];
  if (!lamps.length) out.push("Er staan nog geen lampen in deze kamer. Kies een lamp uit de lijst.");
  else {
    if (lumen < target * 0.7) out.push(`Totaal ${lumen} lumen is weinig voor ${area.toFixed(1).replace(".", ",")} m²; richtwaarde ongeveer ${target} lumen (schatting).`);
    if (n && dark / n > 0.3) out.push(`Ongeveer ${Math.round(dark / n * 100)}% van de vloer krijgt weinig licht (onder 50 lux, schatting). Zie de donkere vlakken.`);
    ["algemeen", "sfeer", "werk"].forEach(s => { if (!lamps.some(l => (l.soort || "algemeen") === s)) out.push(`Geen ${SOORT[s][0].toLowerCase()} gepland.`); });
    const sockets = room.vastePunten.filter(p => p.type === "stopcontact").map(p => { const g = vpGeom(room, p); return add(g.p0, g.w.n, 10); });
    const points = room.vastePunten.filter(p => p.type === "lichtpunt");
    lamps.forEach(l => {
      if (["vloer", "lees", "tafel"].includes(l.lamp)) {
        if (!sockets.length) out.push(`${l.naam}: teken je stopcontacten in (Kamer en muren) om te zien of er een in de buurt zit.`);
        else if (Math.min(...sockets.map(s => Math.hypot(s[0] - l.cx, s[1] - l.cy))) > 150) out.push(`${l.naam} staat verder dan 1,5 m van een stopcontact; dan loopt er een snoer over de vloer.`);
      }
      if (l.lamp === "hang") {
        if (!points.length) out.push(`${l.naam}: teken het lichtpunt aan het plafond in om te zien of hij erboven hangt.`);
        else if (Math.min(...points.map(p => Math.hypot(p.x - l.cx, p.y - l.cy))) > 40) out.push(`${l.naam} hangt niet onder een lichtpunt. Verplaats hem, of gebruik een verlegset (haak en kabel).`);
      }
    });
  }
  return { lamps, lumen, target, avg: n ? sum / n : 0, darkPct: n ? dark / n : 0, cells, out: [...new Set(out)] };
}
function drawLight(g, room, v, key, fs) {
  const st = lightStats(room, v);
  const dark = S("g", { "clip-path": `url(#clip-${key})` });
  st.cells.forEach(([x, y]) => dark.append(S("rect", { x: x - 12.5, y: y - 12.5, width: 25.5, height: 25.5, fill: "#000000", opacity: 0.3 })));
  g.append(dark);
  const defs = g.querySelector("defs");
  st.lamps.forEach(l => {
    const col = (SOORT[l.soort] || SOORT.algemeen)[1]; const id = `glow-${key}-${l.id}`;
    const grad = S("radialGradient", { id }); grad.append(S("stop", { offset: "0%", "stop-color": col, "stop-opacity": 0.55 })); grad.append(S("stop", { offset: "100%", "stop-color": col, "stop-opacity": 0 }));
    defs.append(grad);
    const r = clamp(Math.sqrt(Number(l.lumen) || 0) * 6 * (itemH(l) > 200 ? 0.8 : 1), 60, 420);
    g.append(S("circle", { cx: l.cx, cy: l.cy, r, fill: `url(#${id})`, "clip-path": `url(#clip-${key})` }));
  });
}
function renderLightPanel() {
  const st = lightStats();
  put(h("h2", { text: "Licht" }),
    h("p", { class: "hint", text: "Gele gloed is algemeen licht, oranje sfeerlicht, blauw werklicht. Donkere vlakken krijgen weinig licht. Alle lux- en lumenwaarden zijn grove schattingen." }),
    h("div", { class: "tegels" }, LIB.find(c => c.cat === "Lampen").items.map((def, _, alle) => libTegel(def, alle))),
    h("dl", { class: "light-stats" },
      h("dt", { text: "Lampen" }), h("dd", { text: String(st.lamps.length) }),
      h("dt", { text: "Totaal lumen" }), h("dd", { text: String(st.lumen) }),
      h("dt", { text: "Richtwaarde (schatting)" }), h("dd", { text: String(st.target) }),
      h("dt", { text: "Gemiddeld op tafelhoogte" }), h("dd", { text: Math.round(st.avg) + " lux" }),
      h("dt", { text: "Vloer onder 50 lux" }), h("dd", { text: Math.round(st.darkPct * 100) + "%" })),
    ["algemeen", "sfeer", "werk"].map(s => { const ls = st.lamps.filter(l => (l.soort || "algemeen") === s); return ls.length ? h("div", { class: "field" }, h("h3", { text: SOORT[s][0] }), h("div", { class: "list" }, ls.map(l => h("button", { type: "button", onclick: () => { sel = { kind: "item", id: l.id }; draw(); } }, l.naam, h("span", { text: `${l.lumen || 0} lm${l.dimbaar ? " · dimbaar" : ""}` }))))) : null; }),
    st.out.length ? h("h3", { text: "Let op" }) : null,
    st.out.length ? h("ul", { class: "warnlist" }, st.out.map(t => h("li", { text: t }))) : null);
}


/* =========================================================
   Onderlaag en overtrekken
   ========================================================= */
async function loadPdfJs() {
  if (window.pdfjsLib) return window.pdfjsLib;
  await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"; s.onload = res; s.onerror = rej; document.head.append(s); });
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  return window.pdfjsLib;
}
async function pdfToPng(file) {
  const lib = await loadPdfJs(); const doc = await lib.getDocument({ data: await file.arrayBuffer() }).promise; const page = await doc.getPage(1);
  const vp0 = page.getViewport({ scale: 1 }); const scale = Math.min(3, 2400 / Math.max(vp0.width, vp0.height)); const vp = page.getViewport({ scale });
  const c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height; await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
  return await new Promise(r => c.toBlob(r, "image/png"));
}
async function chooseOnderlaag(file) {
  if (!file) return; const r = R(); const id = cur;
  setStatus("Onderlaag laden…");
  try {
    let blob = file;
    if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) blob = await pdfToPng(file);
    const url = URL.createObjectURL(blob); const img = new Image(); img.src = url; await img.decode();
    onderlaagUrl[id] = url; const bb = bbox(r);
    r.onderlaag = { asset: null, x: bb.x0, y: bb.y0, pw: img.naturalWidth, ph: img.naturalHeight, cmPerPx: bb.w / img.naturalWidth, doorzicht: 0.6, zichtbaar: true };
    if (assets) {
      try { const res = await assets.upload(blob); r.onderlaag.asset = res.id; setStatus("Onderlaag opgeslagen. Stel nu de schaal in."); }
      catch (e) { setStatus("De onderlaag staat er, maar kon niet worden opgeslagen; na herladen is hij weg.", true); }
    } else setStatus("Onderlaag geladen, maar niet opgeslagen in deze versie. Stel nu de schaal in.");
    trace.tool = "schaal"; trace.pts = []; save(); fitOnderlaag(); draw();
  } catch (e) { setStatus("Dit bestand kon niet worden geopend. Probeer een JPG of PNG, bijvoorbeeld een schermafbeelding van de PDF.", true); }
}
function fitOnderlaag() {
  const r = R(), o = r.onderlaag; if (!o) return; const bb = bbox(r);
  const x0 = Math.min(bb.x0, o.x), y0 = Math.min(bb.y0, o.y), x1 = Math.max(bb.x1, o.x + o.pw * o.cmPerPx), y1 = Math.max(bb.y1, o.y + o.ph * o.cmPerPx);
  const pad = Math.max(x1 - x0, y1 - y0) * 0.06; let w = x1 - x0 + 2 * pad, hh = y1 - y0 + 2 * pad; const asp = aspect(); if (w / hh < asp) w = hh * asp; else hh = w / asp;
  views[cur] = { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - hh / 2, w, h: hh };
}
const orthoSnap = (prev, p) => !prev ? [snap(p[0]), snap(p[1])] : Math.abs(p[0] - prev[0]) >= Math.abs(p[1] - prev[1]) ? [snap(p[0]), prev[1]] : [prev[0], snap(p[1])];
function closeTrace() {
  let pts = trace.pts.slice(); if (pts.length < 3) { setStatus("Klik minstens drie hoeken aan.", true); return; }
  const first = pts[0], last = pts[pts.length - 1];
  if (last[0] !== first[0] && last[1] !== first[1]) {
    const prev = pts[pts.length - 2]; const lastHor = prev && prev[1] === last[1];
    pts.push(lastHor ? [last[0], first[1]] : [first[0], last[1]]);
  }
  /* dubbele en rechtlijnige tussenpunten weghalen */
  let changed = true;
  while (changed && pts.length > 3) {
    changed = false;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[(i - 1 + pts.length) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length];
      const same = a[0] === b[0] && a[1] === b[1]; const col = (a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1]);
      if (same || col) { pts.splice(i, 1); changed = true; break; }
    }
  }
  if (pts.length < 4 || Math.abs(signedArea(pts)) < 10000) { setStatus("Die vorm is te klein of niet gesloten. Probeer opnieuw.", true); return; }
  const r = R(); r.vorm = pts; r.voorbeeld = false; clampAll(r); fitAll(r); trace.tool = null; trace.pts = []; trace.hover = null; save(); draw();
  setStatus("Vorm overgetrokken. Ongedaan maken kan met Ctrl+Z.");
}
function drawTrace(g, px) {
  if (!trace.tool || mode !== "vorm") return;
  if (trace.tool === "schaal" && trace.pts.length) {
    const a = trace.pts[0], b = trace.pts[1] || trace.hover; if (!b) return;
    g.append(S("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: "var(--warn)", "stroke-width": 2.5 * px }));
    [a, b].forEach(p => g.append(S("circle", { cx: p[0], cy: p[1], r: 5 * px, fill: "var(--warn)" })));
  }
  if (trace.tool === "overtrek") {
    const pts = trace.hover && trace.pts.length ? [...trace.pts, orthoSnap(trace.pts[trace.pts.length - 1], trace.hover)] : trace.pts;
    if (pts.length > 1) g.append(S("polyline", { points: pts.map(p => p.join(",")).join(" "), fill: "none", stroke: "var(--warn)", "stroke-width": 3 * px }));
    trace.pts.forEach((p, i) => g.append(S("circle", { cx: p[0], cy: p[1], r: (i === 0 ? 8 : 5) * px, fill: i === 0 ? "var(--surface)" : "var(--warn)", stroke: "var(--warn)", "stroke-width": 2 * px })));
  }
}
function tracePointer(e, p) {
  const r = R(), o = r.onderlaag;
  if (trace.tool === "schaal") { if (trace.pts.length >= 2) trace.pts = []; trace.pts.push([p[0], p[1]]); draw(); return true; }
  if (trace.tool === "verschuif" && o) { dragging = { kind: "ond", start: p, o0: [o.x, o.y], moved: false, pid: e.pointerId }; return true; }
  if (trace.tool === "overtrek") {
    const px = pxUnit();
    if (trace.pts.length >= 3 && Math.hypot(p[0] - trace.pts[0][0], p[1] - trace.pts[0][1]) < 14 * px) { closeTrace(); return true; }
    trace.pts.push(orthoSnap(trace.pts[trace.pts.length - 1], p)); draw(); return true;
  }
  return false;
}
function renderOnderlaagSection() {
  const r = R(), o = r.onderlaag;
  const file = h("input", { type: "file", id: "p-ond", accept: "image/png,image/jpeg,image/webp,application/pdf" });
  file.addEventListener("change", () => chooseOnderlaag(file.files[0]));
  const box = h("div", { class: "field" }, h("h3", { text: "Plattegrond overtrekken" }),
    h("p", { class: "hint", text: "Kies een foto, scan of PDF van je plattegrond, bijvoorbeeld van de makelaar. Stel de schaal in en klik daarna de hoeken van de kamer aan." }),
    h("label", { for: "p-ond", text: o ? "Andere onderlaag kiezen" : "Onderlaag kiezen" }), file);
  if (!o) return box;
  if (!onderlaagUrl[cur] && (!o.asset || isLokaalBeeld(o.asset))) box.append(h("p", { class: "hint", style: "color:var(--warn)", text: "De onderlaag is niet opgeslagen. Kies het bestand opnieuw." }));
  const op = h("input", { type: "range", min: "0.1", max: "1", step: "0.05", value: String(o.doorzicht ?? 0.6), id: "p-opac" });
  op.addEventListener("input", () => { o.doorzicht = Number(op.value); draw(); }); op.addEventListener("change", () => save());
  const vis = h("input", { type: "checkbox", id: "p-vis" }); vis.checked = o.zichtbaar !== false; vis.addEventListener("change", () => { o.zichtbaar = vis.checked; save(); draw(); });
  const tool = (t, label) => h("button", { class: "btn sm" + (trace.tool === t ? " primary" : ""), type: "button", text: label, onclick: () => { trace.tool = trace.tool === t ? null : t; trace.pts = []; trace.hover = null; sel = null; draw(); } });
  box.append(h("label", { class: "check", for: "p-vis" }, vis, "Onderlaag tonen"), h("label", { for: "p-opac", text: "Zichtbaarheid" }), op,
    h("div", { class: "btns" }, tool("schaal", "1. Schaal"), tool("verschuif", "2. Verschuiven"), tool("overtrek", "3. Hoeken aanklikken")));
  if (trace.tool === "schaal") {
    if (trace.pts.length < 2) box.append(h("p", { class: "hint", text: "Klik op het begin en het eind van een muur waarvan je de echte lengte weet." }));
    else {
      const measured = Math.hypot(trace.pts[1][0] - trace.pts[0][0], trace.pts[1][1] - trace.pts[0][1]);
      box.append(numField("p-cal", "Echte lengte van deze lijn (Enter)", Math.round(measured), x => {
        const k = x / measured; const a = trace.pts[0];
        o.cmPerPx *= k; o.x = a[0] + (o.x - a[0]) * k; o.y = a[1] + (o.y - a[1]) * k; trace.tool = "overtrek"; trace.pts = []; save(); fitOnderlaag(); draw();
        setStatus("Schaal ingesteld. Klik nu de hoeken van de kamer aan.");
      }));
    }
  }
  if (trace.tool === "verschuif") box.append(h("p", { class: "hint", text: "Sleep de onderlaag tot hij goed onder de kamer ligt." }));
  if (trace.tool === "overtrek") box.append(h("p", { class: "hint", text: "Klik de hoeken één voor één aan. Muren worden automatisch recht gezet. Klik op het eerste punt of op 'Vorm sluiten' om af te ronden." }),
    h("div", { class: "btns" },
      h("button", { class: "btn sm primary", type: "button", text: "Vorm sluiten", disabled: trace.pts.length < 3, onclick: closeTrace }),
      h("button", { class: "btn sm", type: "button", text: "Laatste punt weg", disabled: !trace.pts.length, onclick: () => { trace.pts.pop(); draw(); } })));
  box.append(h("button", { class: "btn sm danger", type: "button", text: "Onderlaag verwijderen", onclick: () => { r.onderlaag = null; trace.tool = null; save(); draw(); } }));
  return box;
}

/* PNG van wat er nu in beeld is (3D of wandaanzicht) */
async function exportView() {
  const vb = svg.getAttribute("viewBox").split(/\s+/).map(Number); const scale = 1600 / Math.max(vb[2], vb[3]);
  const s = S("svg", { viewBox: vb.join(" "), width: Math.round(vb[2] * scale), height: Math.round(vb[3] * scale) });
  s.append(S("rect", { x: vb[0], y: vb[1], width: vb[2], height: vb[3], fill: "var(--surface)" })); s.append(layer.cloneNode(true));
  const cs = getComputedStyle(document.documentElement);
  const xml = new XMLSerializer().serializeToString(s).replace(/var\((--[\w-]+)\)/g, (m, n) => cs.getPropertyValue(n).trim() || "#888888");
  const img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
  try { await img.decode(); } catch (_) { setStatus("De afbeelding kon niet worden gemaakt.", true); return; }
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; c.getContext("2d").drawImage(img, 0, 0);
  const name = elev ? `wand-${slug(kamer().label)}-${wallName(elev.i).toLowerCase()}.png` : `3d-${slug(kamer().label)}-${slug(V().naam)}.png`;
  c.toBlob(b => b && offerFile(name, b), "image/png");
}

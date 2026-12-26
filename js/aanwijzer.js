/* =========================================================
   Aanwijzer: selecteren, slepen, handgrepen, zoomen, schuiven
   ========================================================= */
function toSvg(e) { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const m = svg.getScreenCTM(); const q = m ? p.matrixTransform(m.inverse()) : { x: 0, y: 0 }; return [q.x, q.y]; }
/* boven de tekening, dus niet boven het paneel waar het meubel vandaan komt */
function insideSvg(e) { const b = document.getElementById("links").getBoundingClientRect(); return !(e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom); }

const smalScherm = () => matchMedia("(max-width: 760px)").matches;
function hitTest(p, vinger) {
  const r = R(), px = pxUnit(), tol = Math.max(10 * px, WALL * 1.2);
  if (mode === "in" || mode === "licht") {
    if (sel && sel.kind === "item") { const it = findSel(); if (it) {
      /* met een vinger is de greep buiten het meubel ruimer; binnen het meubel blijft slepen mogelijk */
      const g = (vinger && !pointInPoly(p, itemPoly(it)) ? 24 : 11) * px, hd = handles(it, px).map(x => ({ x, d: Math.hypot(p[0] - x.p[0], p[1] - x.p[1]) })).sort((a, b) => a.d - b.d)[0];
      if (hd.d < g) return { kind: "handle", hd: hd.x, id: it.id };
    } }
    const hits = V().items.filter(it => pointInPoly(p, itemPoly(it))).sort((a, b) => (SOFT.has(a.type) - SOFT.has(b.type)) || (a.w * a.d - b.w * b.d));
    return hits.length ? { kind: "item", id: hits[0].id } : null;
  }
  let best = null, bd = Infinity;
  r.openingen.forEach(o => { const g = opGeom(r, o); const s = segDist(p, g.p0, g.p1); if (s.d < tol && s.d < bd) { best = { kind: "op", id: o.id }; bd = s.d; } });
  r.vastePunten.forEach(v => {
    let d = Infinity;
    if (v.type === "kolom") d = pointInPoly(p, vpPoly(r, v)) ? 0 : Infinity;
    else if (v.type === "lichtpunt") d = Math.hypot(p[0] - v.x, p[1] - v.y) < 14 * px ? 0 : Infinity;
    else { const g = vpGeom(r, v); const poly = vpPoly(r, v); d = poly && pointInPoly(p, poly) ? 0 : segDist(p, add(g.p0, g.w.n, WALL), add(g.p1, g.w.n, WALL)).d; }
    if (d < tol && d < bd) { best = { kind: "vp", id: v.id }; bd = d; }
  });
  if (best) return best;
  walls(r).forEach(w => { const s = segDist(p, w.p, w.q); if (s.d < tol * 1.3 && s.d < bd) { best = { kind: "wall", i: w.i }; bd = s.d; } });
  return best;
}

const pointers = new Map();
svg.addEventListener("pointerdown", e => {
  if (e.button > 0) return;
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  try { svg.setPointerCapture(e.pointerId); } catch (_) {}
  e.preventDefault();
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()]; const v = views[cur];
    dragging = { kind: "pinch", d0: Math.hypot(a[0] - b[0], a[1] - b[1]), m0: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], v0: { ...v } };
    return;
  }
  if (pointers.size > 2) return;
  const p = toSvg(e);
  if (is3d) { const id = raak3d(p); sel = id ? { kind: "item", id } : null; panel = "auto"; bladLaag(); draw(); return; }
  if (elev) {
    const o = elevHit(p); sel = o ? { kind: "wobj", id: o.id } : null; panel = "auto"; if (o) bladLaag();
    if (o) { const H = R().hoogte || 260; dragging = { kind: "wobj", id: o.id, off: [p[0] - o.pos, (H - p[1]) - o.z], moved: false, pid: e.pointerId }; }
    draw(); return;
  }
  if (measuring) { const a = e.shiftKey ? [Math.round(p[0]), Math.round(p[1])] : [snap(p[0]), snap(p[1])]; tempMeasure = { a, b: a }; dragging = { kind: "measure", moved: false, pid: e.pointerId }; draw(); return; }
  if (mode === "vorm" && trace.tool && tracePointer(e, p)) return;
  const hit = hitTest(p, e.pointerType === "touch");
  if (!hit) { dragging = { kind: "pan", c0: [e.clientX, e.clientY], v0: { ...views[cur] }, moved: false, pid: e.pointerId }; return; }
  if (hit.kind === "handle") {
    const it = findSel(); const hd = hit.hd;
    if (hd.kind === "rot") dragging = { kind: "rot", id: it.id, moved: false, pid: e.pointerId };
    else { const opp = handles(it, 1).find(x => x.kind === "size" && x.sx === -hd.sx && x.sy === -hd.sy).p; dragging = { kind: "size", id: it.id, sx: hd.sx, sy: hd.sy, opp, moved: false, pid: e.pointerId }; }
    return;
  }
  sel = hit.kind === "wall" ? { kind: "wall", i: hit.i } : { kind: hit.kind, id: hit.id }; panel = "auto"; bladLaag();
  if (hit.kind === "item") { const it = findSel(); dragging = { kind: "item", id: it.id, off: [p[0] - it.cx, p[1] - it.cy], moved: false, pid: e.pointerId }; }
  else if (hit.kind === "wall") { const w = walls(R())[hit.i]; dragging = { kind: "wall", i: hit.i, start: p, applied: 0, n: w.n, moved: false, pid: e.pointerId }; }
  else dragging = { kind: hit.kind, id: hit.id, moved: false, pid: e.pointerId };
  draw();
});
svg.addEventListener("pointermove", e => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (!dragging && mode === "vorm" && trace.tool && !elev) { trace.hover = toSvg(e); applyView(); render(layer, R(), V(), { interactive: true, px: pxUnit(), key: "main" }); return; }
  if (!dragging && (is3d || elev || measuring)) { svg.style.cursor = measuring ? "crosshair" : "default"; return; }
  if (!dragging) {
    if (e.pointerType === "mouse") { const hit = hitTest(toSvg(e)); svg.style.cursor = !hit ? "default" : hit.kind === "handle" ? (hit.hd.kind === "rot" ? "alias" : "nwse-resize") : hit.kind === "wall" ? "move" : "grab"; }
    return;
  }
  const r = R();
  if (dragging.kind === "pinch") {
    if (pointers.size < 2) return; const [a, b] = [...pointers.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const rc = svg.getBoundingClientRect(); const v0 = dragging.v0; const bb = bbox(r); const M = Math.max(bb.w, bb.h);
    const nw = clamp(v0.w * dragging.d0 / (d || 1), M * 0.15, M * 6); const k = nw / v0.w;
    const fx0 = (dragging.m0[0] - rc.left) / rc.width, fy0 = (dragging.m0[1] - rc.top) / rc.height, fx = (m[0] - rc.left) / rc.width, fy = (m[1] - rc.top) / rc.height;
    const P = [v0.x + fx0 * v0.w, v0.y + fy0 * v0.h];
    views[cur] = { x: P[0] - fx * nw, y: P[1] - fy * v0.h * k, w: nw, h: v0.h * k }; draw(); return;
  }
  if (dragging.pid !== undefined && e.pointerId !== dragging.pid) return;
  if (dragging.kind === "pan") {
    const rc = svg.getBoundingClientRect(); const k = dragging.v0.w / rc.width;
    const dx = e.clientX - dragging.c0[0], dy = e.clientY - dragging.c0[1]; if (Math.hypot(dx, dy) > 4) dragging.moved = true;
    if (dragging.moved) { views[cur] = { ...dragging.v0, x: dragging.v0.x - dx * k, y: dragging.v0.y - dy * k }; applyView(); }
    return;
  }
  const p = toSvg(e);
  if (dragging.kind === "measure") {
    tempMeasure.b = e.shiftKey ? [Math.round(p[0]), Math.round(p[1])] : [snap(p[0]), snap(p[1])]; dragging.moved = true;
    applyView(); render(layer, R(), V(), { interactive: true, px: pxUnit(), key: "main", light: mode === "licht" }); return;
  }
  if (dragging.kind === "ond") {
    const o = R().onderlaag; o.x = dragging.o0[0] + (p[0] - dragging.start[0]); o.y = dragging.o0[1] + (p[1] - dragging.start[1]); dragging.moved = true;
    applyView(); render(layer, R(), V(), { interactive: true, px: pxUnit(), key: "main" }); return;
  }
  if (dragging.kind === "wobj") {
    const o = (r.wandObjecten || []).find(x => x.id === dragging.id); if (!o) return; const H = r.hoogte || 260; const len = walls(r)[elev.i].len;
    o.pos = clamp(snap(p[0] - dragging.off[0]), 0, Math.max(0, len - o.breedte)); o.z = clamp(snap((H - p[1]) - dragging.off[1]), 0, Math.max(0, H - o.hoogte));
    dragging.moved = true; draw(); return;
  }
  if (dragging.kind === "item") {
    const it = V().items.find(i => i.id === dragging.id); if (!it) return;
    it.cx = snap(p[0] - dragging.off[0]); it.cy = snap(p[1] - dragging.off[1]); fitInside(it); if (!e.altKey) klikMuur(r, it);
  } else if (dragging.kind === "rot") {
    const it = V().items.find(i => i.id === dragging.id); if (!it) return;
    let ang = Math.atan2(p[1] - it.cy, p[0] - it.cx) * 180 / Math.PI + 90; if (!e.shiftKey) ang = Math.round(ang / 15) * 15;
    it.rot = ((Math.round(ang) % 360) + 360) % 360;
  } else if (dragging.kind === "size") {
    const it = V().items.find(i => i.id === dragging.id); if (!it) return;
    const a = (it.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const dx = p[0] - dragging.opp[0], dy = p[1] - dragging.opp[1]; const lx = dx * c + dy * s, ly = -dx * s + dy * c;
    const w = Math.max(10, snap(lx * dragging.sx)), d = Math.max(10, snap(ly * dragging.sy));
    const hx = dragging.sx * w / 2, hy = dragging.sy * d / 2;
    it.w = w; it.d = d; it.cx = dragging.opp[0] + hx * c - hy * s; it.cy = dragging.opp[1] + hx * s + hy * c;
  } else if (dragging.kind === "wall") {
    const t = snap((p[0] - dragging.start[0]) * dragging.n[0] + (p[1] - dragging.start[1]) * dragging.n[1]);
    if (t !== dragging.applied && moveWall(r, dragging.i, t - dragging.applied)) { dragging.applied = t; r.voorbeeld = false; }
  } else if (dragging.kind === "op" || dragging.kind === "vp") {
    const o = dragging.kind === "op" ? r.openingen.find(x => x.id === dragging.id) : r.vastePunten.find(x => x.id === dragging.id); if (!o) return;
    if (dragging.kind === "vp" && !VP[o.type].wall) { o.x = snap(p[0]); o.y = snap(p[1]); }
    else {
      const nwl = nearestWall(r, p); const len = walls(r)[nwl.i].len; const width = dragging.kind === "op" ? o.breedte : (VP[o.type].point ? 0 : o.breedte);
      if (width > len) return; o.wand = nwl.i; o.pos = clamp(snap(nwl.t - width / 2), 0, len - width);
    }
  }
  dragging.moved = true; draw();
});
function endPointer(e) {
  pointers.delete(e.pointerId);
  if (!dragging) return;
  if (dragging.kind === "pinch") { if (pointers.size === 0) dragging = null; return; }
  if (dragging.pid !== undefined && e.pointerId !== dragging.pid) return;
  const d = dragging; dragging = null; svg.style.cursor = "";
  if (d.kind === "pan") { if (d.moved) views[cur].auto = false; else { sel = null; panel = "auto"; } draw(); return; }
  if (d.kind === "measure") { draw(); return; }
  if (d.moved) { if (d.kind === "wall") fitAll(); save(); }
  draw();
}
svg.addEventListener("pointerup", endPointer); svg.addEventListener("pointercancel", endPointer); svg.addEventListener("lostpointercapture", e => { if (pointers.has(e.pointerId)) endPointer(e); });
svg.addEventListener("wheel", e => { if (is3d || elev) return; e.preventDefault(); const p = toSvg(e); zoomAt(Math.exp(e.deltaY * 0.0015), p[0], p[1]); }, { passive: false });


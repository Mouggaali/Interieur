/* bibliotheek */
function buildLib() {
  const lib = document.getElementById("lib"), plat = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const woorden = plat(document.getElementById("lib-zoek").value).split(/\s+/).filter(Boolean);
  const past = (cat, def) => woorden.every(w => plat(`${def[1]} ${cat} ${def[2]}×${def[3]}`).includes(w));
  const groepen = [{ cat: "Mijn meubels", items: huis.eigen.map(e => Object.assign(eigenDef(e), { eigenId: e.id })) }, ...LIB]
    .map(c => ({ cat: c.cat, items: c.items.filter(def => past(c.cat, def)) })).filter(c => c.items.length);
  lib.replaceChildren(); if (!groepen.length) lib.append(h("p", { class: "empty", text: "Niets gevonden. Voeg het toe met Eigen meubel maken." }));
  groepen.forEach(c => {
    lib.append(h("div", { class: "cat" }, h("h3", { text: c.cat }), h("div", { class: "tegels" }, c.items.map(def => libTegel(def, c.items)))));
  });
}
/* Plaatje van een meubel; binnen een groep staan alle plaatjes op dezelfde schaal. */
function meubelPlaatje(def, groep) {
  const M = Math.max(...groep.map(d => Math.max(d[2], d[3]))) * 1.06, H = Math.max(...groep.map(d => d[3])) * 1.06, s = S("svg", { viewBox: `${-M / 2} ${-H / 2} ${M} ${H}`, "aria-hidden": "true" });
  s.append(drawItem({ type: def[0], naam: def[1], w: def[2], d: def[3], ...(def[4] || {}), cx: 0, cy: 0, rot: 0 }, M / 11, false, false, false)); return s;
}
function libTegel(def, groep) {
      const b = h("button", { class: "libitem", type: "button" }, meubelPlaatje(def, groep), def[1], h("span", { text: `${def[2]} × ${def[3]}` }));
      let st = null;
      b.addEventListener("pointerdown", e => { if (e.button > 0) return; st = { x: e.clientX, y: e.clientY, id: null }; try { b.setPointerCapture(e.pointerId); } catch (_) {} });
      b.addEventListener("pointermove", e => {
        if (!st) return;
        if (!st.id && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 6 && insideSvg(e) && !comparing) {
          const p = toSvg(e); st.id = addItem(def, p, true).id; dragging = { kind: "lib", id: st.id };
        } else if (st.id) { const it = V().items.find(i => i.id === st.id); if (!it) return; const p = toSvg(e); it.cx = snap(p[0]); it.cy = snap(p[1]); fitInside(it); if (!e.altKey) klikMuur(R(), it); draw(); }
      });
      const finish = e => {
        if (!st) return; const moved = Math.hypot(e.clientX - st.x, e.clientY - st.y) > 6;
        if (st.id) { dragging = null; save(); draw(); } else if (!moved && e.type === "pointerup") addItem(def);
        st = null;
      };
      b.addEventListener("pointerup", finish); b.addEventListener("pointercancel", finish);
      b.addEventListener("click", e => { if (e.detail === 0) addItem(def); });
      return def.eigenId ? h("div", { class: "tegel" }, b, h("button", { class: "weg", type: "button", "aria-label": `${def[1]} uit Mijn meubels halen`, title: "Uit Mijn meubels halen", text: "×", onclick: () => wisEigen(def.eigenId) })) : b;
}
function customDialog() {
  sel = null; panel = "eigen"; bladStand = "midden"; draw(); props.replaceChildren();
  let naam = "Eigen meubel", w = 100, d = 50, hoog = 80, rond = false, bewaar = true;
  const bw = h("input", { type: "checkbox", id: "c-bewaar" }); bw.checked = true; bw.addEventListener("change", () => bewaar = bw.checked);
  const nm = h("input", { id: "c-naam", type: "text", value: naam }); nm.addEventListener("input", () => naam = nm.value);
  props.append(h("h2", { text: "Eigen meubel" }),
    h("div", { class: "field" }, h("label", { for: "c-naam", text: "Naam" }), nm),
    h("div", { class: "row" }, numField("c-w", "Breedte", w, x => w = x), numField("c-d", "Diepte", d, x => d = x)),
    h("div", { class: "row" }, numField("c-h", "Hoogte", hoog, x => hoog = x), selectField("c-vorm", "Vorm", "recht", [["recht", "Rechthoek"], ["rond", "Rond / ovaal"]], x => rond = x === "rond")),
    h("label", { class: "check", for: "c-bewaar" }, bw, "Bewaar bij Mijn meubels"),
    h("p", { class: "hint", text: "Meet je eigen meubel op en vul de buitenmaten in, inclusief armleuningen en poten." }),
    h("div", { class: "btns" },
      h("button", { class: "btn sm primary", type: "button", text: "Toevoegen", onclick: () => { document.activeElement?.blur(); const it = addItem([rond ? "rond" : "kast", naam.trim() || "Eigen meubel", w, d]); it.rond = rond; it.h = hoog; if (bewaar) bewaarEigen(it); save(); draw(); } }),
      h("button", { class: "btn sm", type: "button", text: "Annuleren", onclick: sluitRechts })));
  nm.focus(); nm.select();
}


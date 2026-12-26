/* =========================================================
   Hoofdtekening en panelen
   ========================================================= */
function draw() {
  if (mode === "3d") draw3d();
  else if (elev) drawElev();
  if (mode !== "3d" && !elev) { applyView(); const o = render(layer, R(), V(), { interactive: true, px: pxUnit(), key: "main", light: mode === "licht" }); WALL = o.wall; }
  updateBar(); renderVariants(); renderProps(); updUndo();
  if (comparing) renderCompare();
}
function updateBar() {
  const r = R(), bb = bbox(r), v = V();
  document.getElementById("dims").innerHTML = `Buitenmaat <b>${Math.round(bb.w)} × ${Math.round(bb.h)} cm</b> · hoogte <b>${Number(r.hoogte) || "?"} cm</b>`;
  const price = variantPrice(v);
  document.getElementById("area").innerHTML = `<b>${areaM2(r).toLocaleString("nl-NL", { maximumFractionDigits: 1 })} m²</b> · ${v.items.length} meubel${v.items.length === 1 ? "" : "s"}${price ? ` · <b>${euro(price)}</b>` : ""}`;
  renderStappen();
  document.getElementById("mode-in").setAttribute("aria-pressed", String(mode === "in"));
  document.getElementById("mode-vorm").setAttribute("aria-pressed", String(mode === "vorm"));
  document.getElementById("mode-licht").setAttribute("aria-pressed", String(mode === "licht"));
  document.getElementById("mode-3d").setAttribute("aria-pressed", String(mode === "3d"));
  document.getElementById("measure").setAttribute("aria-pressed", String(measuring));
  document.getElementById("measure").disabled = mode === "3d" || !!elev;
  ["zoom-in", "zoom-out", "zoom-fit"].forEach(id => document.getElementById(id).disabled = mode === "3d" || !!elev);
}
/* Korte startroute: maten, ramen en deuren, meubels. Verdwijnt als alles klaar is of als je hem sluit. */
const stappenDicht = new Set(); let stappenKey = null;
function renderStappen() {
  const r = R(), box = document.getElementById("banner"), klaar = [!r.voorbeeld, r.openingen.some(o => o.type === "deur"), V().items.length > 0];
  box.hidden = stappenDicht.has(cur) || klaar.every(Boolean);
  /* alleen opnieuw opbouwen bij verandering, anders kan een klik verloren gaan */
  const key = cur + klaar; if (key === stappenKey) return; stappenKey = key;
  const nu = klaar.indexOf(false), stap = (i, tekst, naar) => h("button", { class: "stap" + (klaar[i] ? " klaar" : i === nu ? " nu" : ""), type: "button", "aria-current": i === nu ? "step" : null, onclick: naar }, h("span", { text: klaar[i] ? "✓" : String(i + 1) }), tekst);
  const vorm = id => () => { setMode("vorm"); const el = document.getElementById(id); el?.scrollIntoView({ block: "nearest" }); el?.focus(); };
  box.replaceChildren(stap(0, "Vul je maten in", vorm("p-L")), stap(1, "Zet ramen en deuren", vorm("p-add-deur")), stap(2, "Kies meubels", () => { setMode("in"); const z = document.getElementById("lib-zoek"); z.scrollIntoView({ block: "nearest" }); z.focus(); }),
    h("button", { class: "stap sluit", type: "button", "aria-label": "Stappen verbergen", title: "Stappen verbergen", text: "×", onclick: () => { stappenDicht.add(cur); draw(); } }));
}
function h(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v != null && v !== false) n.setAttribute(k, v === true ? "" : v); }
  kids.flat().forEach(c => c != null && c !== false && n.append(c)); return n;
}
function numField(id, label, value, onset, unit = "cm", min = 1) {
  const inp = h("input", { id, type: "number", min: String(min), inputmode: "decimal", value: value ?? "" });
  inp.addEventListener("change", () => { const v = Number(inp.value); if (inp.value !== "" && v >= min) onset(v); else inp.value = value ?? ""; });
  return h("div", { class: "field" }, h("label", { for: id, text: label }), h("div", { class: "unit" }, inp, h("span", { text: unit })));
}
function textField(id, label, value, onset, type = "text", ph) {
  const inp = h("input", { id, type, value: value || "", placeholder: ph });
  inp.addEventListener("change", () => onset(inp.value.trim())); return h("div", { class: "field" }, h("label", { for: id, text: label }), inp);
}
function selectField(id, label, value, options, onset) {
  const s = h("select", { id }, options.map(o => Array.isArray(o) ? h("option", { value: o[0], text: o[1] }) : h("option", { value: o, text: o || "Kies…" })));
  s.value = value ?? ""; s.addEventListener("change", () => onset(s.value)); return h("div", { class: "field" }, h("label", { for: id, text: label }), s);
}
function swatches(list, value, onset, allowNone) {
  const box = h("div", { class: "swatches" });
  if (allowNone) box.append(h("button", { class: "sw none", type: "button", title: "Standaard", "aria-label": "Standaard", "aria-pressed": String(!value), onclick: () => onset("") }));
  list.forEach(([n, c]) => box.append(h("button", { class: "sw", type: "button", title: n, "aria-label": n, "aria-pressed": String(value === c), style: `background:${c}`, onclick: () => onset(c) })));
  return box;
}
const props = document.getElementById("props");
const put = (...n) => props.append(...n.filter(x => x != null && x !== false));
function findSel() {
  if (!sel) return null; const r = R();
  if (sel.kind === "item") return V().items.find(i => i.id === sel.id);
  if (sel.kind === "op") return r.openingen.find(o => o.id === sel.id);
  if (sel.kind === "vp") return r.vastePunten.find(o => o.id === sel.id);
  if (sel.kind === "wall") return walls(r)[sel.i];
  if (sel.kind === "wobj") return (r.wandObjecten || []).find(o => o.id === sel.id);
  return null;
}
const done = () => h("button", { class: "btn", type: "button", text: "Klaar", onclick: () => { sel = null; draw(); } });

function renderProps() {
  const keep = document.activeElement && props.contains(document.activeElement) ? document.activeElement.id : null;
  props.replaceChildren();
  if (dragging && dragging.light) { props.append(h("p", { class: "hint", text: "Bezig met slepen…" })); return; }
  const r = R(), v = V(); const obj = findSel(); if (sel && !obj) sel = null;
  if (panel === "budget") renderBudget();
  else if (panel === "bestand") renderBestand();
  else if (panel === "profiel") renderProfiel();
  else if (mode === "3d") render3dPanel();
  else if (elev) renderElevPanel();
  else if (measuring) renderMeasurePanel();
  else if (sel && sel.kind === "item") renderItemPanel(obj);
  else if (sel && sel.kind === "op") renderOpPanel(obj);
  else if (sel && sel.kind === "vp") renderVpPanel(obj);
  else if (sel && sel.kind === "wall") renderWallPanel(obj);
  else if (mode === "vorm") renderRoomPanel();
  else if (mode === "licht") renderLightPanel();
  else renderOverview();
  if (keep) document.getElementById(keep)?.focus();
}

function renderOverview() {
  const r = R(), v = V(); const { out } = problems();
  const nm = h("input", { id: "p-vnaam", type: "text", value: v.naam });
  nm.addEventListener("change", () => { v.naam = nm.value.trim() || v.naam; save(); draw(); });
  put(h("h2", { text: kamer().label }),
    h("div", { class: "field" }, h("label", { for: "p-vnaam", text: "Naam van deze variant" }), nm),
    h("div", { class: "btns" },
      h("button", { class: "btn sm", type: "button", text: "Dupliceer variant", onclick: () => addVariant(true) }),
      R().varianten.length > 1 ? h("button", { class: "btn sm danger", type: "button", text: "Wis variant", onclick: removeVariant }) : null,
      h("button", { class: "btn sm", type: "button", text: "Budget en winkellijst", onclick: () => { panel = "budget"; draw(); } })),
    h("h3", { text: "Meubels" }),
    v.items.length ? h("div", { class: "list" }, v.items.map(i => h("button", { type: "button", onclick: () => { sel = { kind: "item", id: i.id }; draw(); } }, i.naam, h("span", { text: `${i.w}×${i.d}${i.prijs ? " · " + euro(i.prijs) : ""}` })))) : h("p", { class: "empty", text: "Kies een meubel uit de lijst, of sleep het naar de kamer." }),
    v.items.length && !r.openingen.some(o => o.type === "deur") ? h("p", { class: "hint", text: "Teken een deur om te controleren of je overal goed bij kunt." }) : null,
    out.length ? h("h3", { text: "Let op" }) : null,
    out.length ? h("ul", { class: "warnlist" }, out.map(t => h("li", { text: t }))) : null,
    renderAdvice(),
    h("p", { class: "keys" }, "Sneltoetsen: ", h("kbd", { text: "Ctrl+Z" }), " ongedaan, ", h("kbd", { text: "R" }), " draaien, ", h("kbd", { text: "Del" }), " verwijderen, pijltjes schuiven, ", h("kbd", { text: "Alt" }), " bij slepen: niet aan de muur klikken, ", h("kbd", { text: "Esc" }), " loslaten."));
}

function renderItemPanel(it) {
  put(h("h2", { text: it.naam }),
    textField("p-naam", "Naam", it.naam, val => { it.naam = val || it.naam; save(); draw(); }),
    h("div", { class: "row" },
      numField("p-w", "Breedte", it.w, x => { it.w = x; fitInside(it); save(); draw(); }),
      numField("p-d", "Diepte", it.d, x => { it.d = x; fitInside(it); save(); draw(); })),
    h("div", { class: "row" },
      numField("p-h", it.type === "lamp" ? "Hoogte lichtbron" : "Hoogte", itemH(it), x => { it.h = x; save(); draw(); }),
      numField("p-rot", "Draaiing", Math.round(it.rot || 0), x => { it.rot = ((x % 360) + 360) % 360; fitInside(it); save(); draw(); }, "°", 0)),
    it.type === "lamp" ? null : selectField("p-vorm", "Vorm", isRound(it) ? "rond" : "recht", [["recht", "Rechthoek"], ["rond", "Rond / ovaal"]], x => { it.rond = x === "rond"; save(); draw(); }),
    it.type === "lamp" ? h("div", { class: "field" },
      h("h3", { text: "Licht" }),
      h("div", { class: "row" },
        selectField("p-soort", "Soort licht", it.soort || "algemeen", Object.entries(SOORT).map(([k, v]) => [k, v[0]]), x => { it.soort = x; save(); draw(); }),
        numField("p-lumen", "Lichtsterkte", it.lumen, x => { it.lumen = x; save(); draw(); }, "lm", 0)),
      h("div", { class: "row" },
        selectField("p-kelvin", "Kleur licht", String(it.kelvin || 2700), [["2200", "2200 K, extra warm"], ["2700", "2700 K, warm wit"], ["3000", "3000 K, wit"], ["4000", "4000 K, koel wit"]], x => { it.kelvin = Number(x); save(); }),
        selectField("p-dim", "Dimbaar", it.dimbaar ? "ja" : "nee", [["ja", "Ja"], ["nee", "Nee"]], x => { it.dimbaar = x === "ja"; save(); draw(); })),
      h("p", { class: "hint", text: "Lumen staat op de verpakking. De standaardwaarde is een schatting. Voor wonen is 2700 K (warm wit) meestal het prettigst." })) : null,
    h("div", { class: "btns" },
      h("button", { class: "btn sm", type: "button", text: "Draai 90°", onclick: () => rotate(it, 90) }),
      h("button", { class: "btn sm", type: "button", text: "Dupliceer", onclick: () => duplicate(it) }),
      h("button", { class: "btn sm", type: "button", text: "Bewaar bij Mijn meubels", onclick: () => bewaarEigen(it) }),
      h("button", { class: "btn sm danger", type: "button", text: "Verwijder", onclick: remove })),
    h("p", { class: "hint", text: "Trek aan de hoekjes om het formaat te veranderen, aan het rondje om te draaien (stappen van 15°, met Shift vrij)." }),
    h("h3", { text: "Kleur" }),
    swatches(PALET, it.kleur, c => { it.kleur = c; save(); draw(); }, true),
    h("h3", { text: "Aankoop" }),
    h("div", { class: "row" },
      numField("p-prijs", "Prijs", it.prijs, x => { it.prijs = x; save(); draw(); }, "€", 0),
      selectField("p-prio", "Wanneer", it.prioriteit || "", [["", "Kies…"], ["nu", "Nu"], ["later", "Later"], ["heb ik", "Heb ik al"]], x => { it.prioriteit = x; save(); draw(); })),
    textField("p-winkel", "Winkel of zoekterm", it.winkel, x => { it.winkel = x; save(); }),
    textField("p-link", "Link", it.link, x => { it.link = x; save(); }, "url", "https://"),
    it.link && /^https?:\/\//.test(it.link) ? h("a", { href: it.link, target: "_blank", rel: "noopener", class: "hint", text: "Open link" }) : null,
    h("p", { class: "hint", text: "De stippellijnen tonen de vrije ruimte. Onder 80 cm wordt het oranje: prima tussen bank en salontafel, te krap als je erlangs moet lopen." }),
    done());
}

function wallOptions() { return walls(R()).map(w => [String(w.i), `Muur ${wallName(w.i)} (${Math.round(w.len)} cm)`]); }
function renderOpPanel(op) {
  const r = R();
  put(h("h2", { text: op.type === "raam" ? "Raam" : "Deur" }),
    h("div", { class: "row" },
      selectField("p-wand", "Muur", String(op.wand), wallOptions(), x => { op.wand = Number(x); clampAll(r); save(); draw(); }),
      numField("p-bw", "Breedte", op.breedte, x => { op.breedte = x; clampAll(r); save(); draw(); })),
    numField("p-pos", "Afstand vanaf begin muur", Math.round(op.pos), x => { op.pos = x; clampAll(r); save(); draw(); }, "cm", 0),
    op.type === "raam" ? h("div", { class: "row" },
      numField("p-bor", "Borstwering", op.borstwering ?? 90, x => { op.borstwering = x; save(); draw(); }, "cm", 0),
      numField("p-oh", "Raamhoogte", op.hoogte ?? 140, x => { op.hoogte = x; save(); draw(); })) :
      numField("p-oh", "Deurhoogte", op.hoogte ?? 211, x => { op.hoogte = x; save(); draw(); }),
    h("p", { class: "hint", text: "Elke muur loopt met de klok mee; het begin is de hoek waar de letter vandaan telt. Slepen kan ook, ook naar een andere muur." }),
    op.type === "deur" ? selectField("p-open", "Soort deur", deurOpen(op), Object.entries(DEUR), x => { op.open = x; fitView(); save(); draw(); }) : null,
    op.type === "deur" && deurOpen(op) !== "open" ? h("button", { class: "btn sm", type: "button", text: deurOpen(op) === "schuif" ? "Schuift andere kant op" : "Scharnier andere kant", onclick: () => { op.draai = op.draai === "R" ? "L" : "R"; save(); draw(); } }) : null,
    h("div", { class: "btns" }, h("button", { class: "btn sm danger", type: "button", text: "Verwijder", onclick: remove }), done()));
}
function renderVpPanel(vp) {
  const r = R(), def = VP[vp.type];
  put(h("h2", { text: vp.naam || def.naam }),
    def.wall ? selectField("p-vwand", "Muur", String(vp.wand), wallOptions(), x => { vp.wand = Number(x); clampAll(r); save(); draw(); }) : null,
    def.wall ? numField("p-vpos", "Afstand vanaf begin muur", Math.round(vp.pos), x => { vp.pos = x; clampAll(r); save(); draw(); }, "cm", 0) : null,
    def.wall && !def.point ? h("div", { class: "row" },
      numField("p-vb", "Breedte", vp.breedte, x => { vp.breedte = x; clampAll(r); save(); draw(); }),
      numField("p-vd", vp.type === "schuin" ? "Diepte schuine zone" : "Diepte", vp.diepte, x => { vp.diepte = x; save(); draw(); })) : null,
    vp.type === "schuin" ? numField("p-vh", "Laagste hoogte", vp.hoogte, x => { vp.hoogte = x; save(); draw(); }) : null,
    vp.type === "kolom" ? h("div", { class: "row" },
      numField("p-kw", "Breedte", vp.w, x => { vp.w = x; save(); draw(); }),
      numField("p-kd", "Diepte", vp.d, x => { vp.d = x; save(); draw(); })) : null,
    h("div", { class: "btns" }, h("button", { class: "btn sm danger", type: "button", text: "Verwijder", onclick: remove }), done()));
}
function renderWallPanel(w) {
  put(h("h2", { text: `Muur ${wallName(w.i)}` }),
    numField("p-wl", "Lengte", Math.round(w.len), x => { if (!setWallLen(w.i, x)) setStatus("Die lengte past niet bij de rest van de kamer.", true); save(); draw(); }),
    h("p", { class: "hint", text: "Sleep de muur met het vierkantje in het midden om de kamer groter of kleiner te maken. Bij een andere lengte schuift de volgende muur mee." }),
    h("div", { class: "btns" },
      h("button", { class: "btn sm", type: "button", text: "Uitbouw maken", onclick: () => splitWall(w.i, 1) }),
      h("button", { class: "btn sm", type: "button", text: "Inham maken", onclick: () => splitWall(w.i, -1) }),
      h("button", { class: "btn sm primary", type: "button", text: "Wandaanzicht", onclick: () => { elev = { i: w.i }; sel = null; measuring = false; draw(); } })),
    done());
}
let wisVraag = null;
function renderRoomPanel() {
  const r = R(), bb = bbox(r);
  const tpl = (name, f) => h("button", { class: "btn sm", type: "button", text: name, onclick: () => { r.vorm = f(snap(bb.w), snap(bb.h)); clampAll(r); fitAll(r); r.voorbeeld = false; fitView(); save(); draw(); } });
  const k = kamer();
  put(h("h2", { text: "Kamer en muren" }),
    h("div", { class: "row" },
      textField("p-knaam", "Naam van de kamer", k.label, x => { k.label = x || k.label; saveHuis(); renderTabs(); draw(); }),
      selectField("p-ksoort", "Soort kamer", k.soort || "anders", Object.entries(KAMERSOORT), x => { k.soort = x; saveHuis(); draw(); })),
    h("h3", { text: "Vorm" }),
    h("div", { class: "btns" },
      tpl("Rechthoek", rect),
      tpl("L-vorm", (L, B) => [[0, 0], [L, 0], [L, snap(B / 2)], [snap(L / 2), snap(B / 2)], [snap(L / 2), B], [0, B]]),
      tpl("U-vorm", (L, B) => [[0, 0], [L, 0], [L, B], [snap(L * 2 / 3), B], [snap(L * 2 / 3), snap(B / 2)], [snap(L / 3), snap(B / 2)], [snap(L / 3), B], [0, B]])),
    r.vorm.length === 4 ? h("div", { class: "row" },
      numField("p-L", "Lengte", Math.round(bb.w), x => { r.vorm = rect(clamp(x, 100, 3000), Math.round(bb.h)); clampAll(r); fitAll(r); r.voorbeeld = false; fitView(); save(); draw(); }),
      numField("p-B", "Breedte", Math.round(bb.h), x => { r.vorm = rect(Math.round(bb.w), clamp(x, 100, 3000)); clampAll(r); fitAll(r); r.voorbeeld = false; fitView(); save(); draw(); })) :
      h("p", { class: "hint", text: "Klik op een muur om de lengte te zetten, of sleep het vierkantje in het midden van een muur." }),
    r.voorbeeld ? h("button", { class: "btn sm", type: "button", text: "Deze maten kloppen", onclick: () => { r.voorbeeld = false; save(); draw(); } }) : null,
    h("div", { class: "row" },
      numField("p-H", "Plafondhoogte", r.hoogte || 260, x => { r.hoogte = x; save(); draw(); }),
      selectField("p-wind", "Ramen op het", r.windrichting || "", WINDDIR, x => { r.windrichting = x; save(); })),
    h("button", { class: "btn sm", type: "button", text: "Wandaanzicht bekijken", onclick: () => { elev = { i: 0 }; sel = null; measuring = false; draw(); } }),
    renderOnderlaagSection(),
    h("h3", { text: "Vloerkleur" }),
    swatches(VLOER, r.vloer, c => { r.vloer = c; save(); draw(); }, true),
    h("h3", { text: "Ramen en deuren" }),
    h("div", { class: "btns" },
      h("button", { class: "btn sm", type: "button", text: "+ Raam", onclick: () => addOpening("raam") }),
      h("button", { class: "btn sm", type: "button", id: "p-add-deur", text: "+ Deur", onclick: () => addOpening("deur") })),
    r.openingen.length ? h("div", { class: "list" }, r.openingen.map(o => h("button", { type: "button", onclick: () => { sel = { kind: "op", id: o.id }; draw(); } }, o.type === "raam" ? "Raam" : "Deur", h("span", { text: `muur ${wallName(o.wand)} · ${o.breedte} cm` })))) : null,
    h("h3", { text: "Vaste punten" }),
    h("div", { class: "btns" }, Object.entries(VP).map(([t, d]) => h("button", { class: "btn sm", type: "button", text: "+ " + d.naam, onclick: () => addVp(t) }))),
    r.vastePunten.length ? h("div", { class: "list" }, r.vastePunten.map(o => h("button", { type: "button", onclick: () => { sel = { kind: "vp", id: o.id }; draw(); } }, o.naam || VP[o.type].naam, h("span", { text: VP[o.type].wall ? `muur ${wallName(o.wand)}` : "plafond/vloer" })))) : null,
    h("p", { class: "hint", text: "Klik op een muur om hem te kiezen. In deze modus kun je geen meubels verschuiven; daarvoor ga je terug naar Inrichten." }),
    ROOMS.length > 1 ? (wisVraag === cur ? h("div", { class: "field" },
      h("p", { class: "hint", text: `${k.label} verwijderen, met alle varianten? Dit kun je niet ongedaan maken.` }),
      h("div", { class: "btns" }, h("button", { class: "btn sm danger", type: "button", text: "Ja, verwijder", onclick: () => { wisVraag = null; removeRoom(cur); } }), h("button", { class: "btn sm", type: "button", text: "Annuleren", onclick: () => { wisVraag = null; draw(); } }))) :
      h("button", { class: "btn sm danger", type: "button", text: "Kamer verwijderen", onclick: () => { wisVraag = cur; draw(); } })) : null);
}

function renderBudget() {
  const rows = ROOMS.map(rm => { const v = V(state[rm.id]); return { rm, v, sum: variantPrice(v), nu: v.items.filter(i => i.prioriteit === "nu").reduce((s, i) => s + (Number(i.prijs) || 0), 0) }; });
  const total = rows.reduce((s, x) => s + x.sum, 0); const max = huis.budgetMax || 1;
  const bar = h("div", { class: "budgetbar" }, h("div", { class: "fill" + (huis.budgetMax && total > max ? " over" : ""), style: `width:${Math.min(100, total / max * 100)}%` }), huis.budgetMin ? h("div", { class: "min", style: `left:${Math.min(100, huis.budgetMin / max * 100)}%` }) : null);
  const v = V();
  const table = h("table", { class: "money" }, h("thead", {}, h("tr", {}, h("th", { text: "Meubel" }), h("th", { class: "num", text: "Prijs" }))),
    h("tbody", {}, v.items.filter(i => !i.prioriteit || i.prioriteit !== "heb ik").map(it => {
      const inp = h("input", { type: "number", min: "0", value: it.prijs ?? "", id: "bp-" + it.id, "aria-label": `Prijs ${it.naam}` });
      inp.addEventListener("change", () => { it.prijs = inp.value === "" ? "" : Number(inp.value); save(); draw(); });
      return h("tr", {}, h("td", { text: it.naam + (it.prioriteit === "later" ? " (later)" : "") }), h("td", { class: "num" }, inp));
    })));
  put(h("h2", { text: "Budget en winkellijst" }),
    h("div", { class: "row" },
      numField("p-bmin", "Budget vanaf", huis.budgetMin || "", x => { huis.budgetMin = x; saveHuis(); draw(); }, "€", 0),
      numField("p-bmax", "Budget tot", huis.budgetMax || "", x => { huis.budgetMax = x; saveHuis(); draw(); }, "€", 0)),
    huis.budgetMax ? bar : null,
    h("p", { class: "hint", text: !huis.budgetMax ? `Totaal ${euro(total)}. Vul een budget in om te zien wat je overhoudt.` : `Totaal ${euro(total)} van ${euro(huis.budgetMax)}${total > max ? `: ${euro(total - max)} te veel.` : `; nog ${euro(max - total)} over.`} Telt de actieve variant per kamer; "heb ik al" telt niet mee.` }),
    h("table", { class: "money" }, h("tbody", {}, rows.map(x => h("tr", {}, h("td", { text: `${x.rm.label} · ${x.v.naam}` }), h("td", { class: "num", text: euro(x.sum) }))),
      h("tr", {}, h("td", { text: "Waarvan nu kopen" }), h("td", { class: "num", text: euro(rows.reduce((s, x) => s + x.nu, 0)) })))),
    h("h3", { text: `Prijzen ${kamer().label.toLowerCase()} · ${v.naam}` }),
    v.items.length ? table : h("p", { class: "empty", text: "Nog geen meubels in deze variant." }),
    h("div", { class: "btns" },
      h("button", { class: "btn sm primary", type: "button", text: "Winkellijst downloaden (CSV)", onclick: exportCsv }),
      h("button", { class: "btn sm", type: "button", text: "Terug", onclick: () => { panel = "auto"; draw(); } })));
}

/* ---------- over het huis ---------- */
function renderProfiel() {
  const p = huis.profiel || (huis.profiel = {});
  put(h("h2", { text: "Over je huis" }),
    h("p", { class: "hint", text: "Dit gaat mee als je Claude om advies vraagt, samen met je budget. Alles is optioneel. Het staat bij je plattegronden opgeslagen, niet in de code van de site." }),
    PROFIEL.map(([k, label, vb]) => textField("pr-" + k, label, p[k], x => { p[k] = x.slice(0, 300); saveHuis(); }, "text", vb)),
    h("button", { class: "btn sm", type: "button", text: "Terug", onclick: () => { panel = "auto"; draw(); } }));
}
function profielTekst() {
  const p = huis.profiel || {}, uit = PROFIEL.filter(([k]) => p[k]).map(([k, label]) => `${label} ${p[k]}.`);
  if (huis.budgetMax) uit.push(`Totaalbudget voor alle kamers samen: ${huis.budgetMin ? euro(huis.budgetMin) + " tot " : "maximaal "}${euro(huis.budgetMax)}.`);
  return uit.join(" ") || "niets ingevuld over de bewoners, de woning of het budget.";
}

/* ---------- advies ---------- */
function mdToDom(text) {
  const box = h("div", { class: "advice" }); let list = null;
  const inline = s => { const frag = []; s.split(/(\*\*[^*]+\*\*)/g).forEach(part => { if (/^\*\*[^*]+\*\*$/.test(part)) frag.push(h("strong", { text: part.slice(2, -2) })); else if (part) frag.push(document.createTextNode(part)); }); return frag; };
  text.split(/\n/).forEach(line => {
    const t = line.trim();
    if (!t) { list = null; return; }
    let m;
    if ((m = /^#{1,4}\s+(.*)$/.exec(t))) { list = null; box.append(h("h4", {}, inline(m[1]))); }
    else if ((m = /^[-*•]\s+(.*)$/.exec(t)) || (m = /^\d+[.)]\s+(.*)$/.exec(t))) { if (!list) { list = h("ul"); box.append(list); } list.append(h("li", {}, inline(m[1]))); }
    else { list = null; box.append(h("p", {}, inline(t))); }
  });
  return box;
}
function renderAdvice() {
  const v = V(); const wrap = h("div", { class: "field" }, h("h3", { text: "Advies" }));
  if (!sample) { wrap.append(h("p", { class: "hint", text: "Advies van Claude werkt alleen op claude.ai." })); return wrap; }
  wrap.append(h("button", { class: "btn sm", type: "button", text: "Over je huis", onclick: () => { panel = "profiel"; draw(); } }));
  if (adviceLive && adviceLive.room === cur && adviceLive.variant === v.id) {
    wrap.append(adviceLive.text ? mdToDom(adviceLive.text) : h("p", { class: "thinking", text: "Claude bekijkt je indeling… dit duurt meestal 10 tot 60 seconden." }),
      h("button", { class: "btn sm", type: "button", text: "Stop", onclick: () => adviceCtl?.abort() }));
    return wrap;
  }
  if (v.advies && v.advies.tekst) {
    wrap.append(h("p", { class: "hint", text: `Gegeven op ${new Date(v.advies.datum).toLocaleString("nl-NL", { dateStyle: "medium", timeStyle: "short" })}. Daarna verschoven meubels zitten er niet in.` }), mdToDom(v.advies.tekst));
  }
  wrap.append(h("button", { class: "btn sm primary", type: "button", text: v.advies ? "Vraag opnieuw om advies" : "Vraag Claude om advies", onclick: askAdvice }));
  if (adviceLive && adviceLive.error) wrap.append(h("p", { class: "hint", style: "color:var(--warn)", text: adviceLive.error }));
  return wrap;
}
function layoutJson(room, v) {
  const W = walls(room);
  return {
    kamer: kamer().label, plafondhoogte: room.hoogte, ramenOpHet: room.windrichting || "onbekend",
    oppervlakM2: Math.round(areaM2(room) * 10) / 10,
    muren: W.map(w => ({ muur: wallName(w.i), van: w.p, naar: w.q, lengte: Math.round(w.len) })),
    ramenEnDeuren: room.openingen.map(o => ({ type: o.type, muur: wallName(o.wand), vanafBeginMuur: Math.round(o.pos), breedte: o.breedte, ...(o.type === "deur" ? { soort: DEUR[deurOpen(o)] } : {}) })),
    vastePunten: room.vastePunten.map(p => ({ type: p.naam || VP[p.type].naam, muur: VP[p.type].wall ? wallName(p.wand) : null, positie: VP[p.type].wall ? Math.round(p.pos) : [p.x, p.y], breedte: p.breedte, laagsteHoogte: p.hoogte })),
    meubels: v.items.filter(i => i.type !== "lamp").map(i => ({ naam: i.naam, breedte: i.w, diepte: i.d, hoogte: itemH(i), midden: [Math.round(i.cx), Math.round(i.cy)], draaiing: Math.round(i.rot || 0), rond: isRound(i) })),
    lampen: lampItems(v).map(l => ({ naam: l.naam, soort: l.soort || "algemeen", lumen: l.lumen, kelvin: l.kelvin || 2700, hoogte: itemH(l), midden: [Math.round(l.cx), Math.round(l.cy)] })),
    wandObjecten: (room.wandObjecten || []).map(o => ({ naam: o.naam, muur: wallName(o.wand), vanafBeginMuur: o.pos, breedte: o.breedte, hoogte: o.hoogte, onderkantVanafVloer: o.z })),
    lichtMeldingen: lightStats(room, v).out,
    meldingen: problems(room, v).out
  };
}
async function askAdvice() {
  const room = R(), v = V(); adviceCtl = new AbortController();
  adviceLive = { room: cur, variant: v.id, text: "" }; renderProps();
  const prompt = `Je bent een ervaren interieurarchitect met praktisch verstand. Beoordeel de indeling van deze kamer.

Context: ${profielTekst()}

Plattegrond in centimeters. De oorsprong is linksboven, x loopt naar rechts, y naar beneden. Muren lopen met de klok mee; "vanafBeginMuur" is de afstand vanaf het beginpunt van die muur. "midden" is het middelpunt van een meubel, "draaiing" in graden (0 = breedte langs de x-as).

${JSON.stringify(layoutJson(room, v))}

Schrijf in het Nederlands, direct en concreet, maximaal 300 woorden, met precies deze kopjes (als ## kopje): "Wat werkt", "Wat beter kan", "Veiligheid", "Licht". Let bij veiligheid op kinderen of huisdieren als die in de context staan. Noem meubels bij naam en geef verplaatsingen in centimeters. Houd looproutes van 80 tot 90 cm aan. Verzin geen producten of prijzen. Als iets in de gegevens ontbreekt (bijvoorbeeld geen ramen of deuren ingetekend), zeg dat kort.`;
  try {
    const { text } = await sample(prompt, { signal: adviceCtl.signal, cache: false, onText: ({ text }) => { adviceLive.text = text; if (!dragging) renderProps(); } });
    v.advies = { tekst: text, datum: new Date().toISOString() }; adviceLive = null; save(); draw();
  } catch (e) {
    const msg = { cancelled: "", not_granted: "Je hebt advies van Claude niet toegestaan op deze pagina.", sampling_disabled: "Advies van Claude is niet beschikbaar voor dit account.", rate_limited: "Even te veel vragen achter elkaar. Probeer het over een paar minuten opnieuw.", refused: "Claude kon deze vraag niet beantwoorden." }[e && e.code];
    adviceLive = { error: msg ?? "Het advies is onderbroken. Probeer het opnieuw." };
    if (e && e.code === "not_granted") sample = null;
    renderProps();
  }
}

/* ---------- varianten ---------- */
function renderVariants() {
  const box = document.getElementById("variants"); box.replaceChildren();
  R().varianten.forEach(v => box.append(h("button", { class: "vchip", type: "button", "aria-pressed": String(v.id === R().actief && !comparing), title: v.naam, text: v.naam.replace(/^Variant\s+/i, ""), onclick: () => { R().actief = v.id; comparing = false; sel = null; save(); draw(); } })));
  if (R().varianten.length < 6) box.append(h("button", { class: "vchip", type: "button", title: "Nieuwe variant (kopie van de huidige)", text: "+", onclick: () => addVariant(true) }));
  if (R().varianten.length > 1) box.append(h("button", { class: "vchip", type: "button", "aria-pressed": String(comparing), text: "Vergelijk", onclick: () => { comparing = !comparing; showCompare(); } }));
}
function addVariant(copy) {
  const r = R(); const used = new Set(r.varianten.map(v => v.naam)); let k = 0; let name; do { name = "Variant " + String.fromCharCode(65 + k++); } while (used.has(name));
  const nv = { id: uid(), naam: name, items: copy ? V().items.map(i => ({ ...i, id: uid() })) : [] };
  r.varianten.push(nv); r.actief = nv.id; sel = null; save(); draw();
}
function removeVariant() {
  const r = R(); if (r.varianten.length < 2) return;
  r.varianten = r.varianten.filter(v => v.id !== r.actief); r.actief = r.varianten[0].id; sel = null; save(); draw();
  setStatus("Variant gewist. Ongedaan maken kan met Ctrl+Z.");
}
function showCompare() {
  svg.toggleAttribute("hidden", comparing); document.getElementById("compare").hidden = !comparing;
  if (comparing) { sel = null; } draw();
}
function renderCompare() {
  const box = document.getElementById("compare"); box.replaceChildren(); const r = R(); const bb = bbox(r); const pad = Math.max(40, Math.max(bb.w, bb.h) * 0.08, buitenRuimte(r));
  r.varianten.forEach(v => {
    const s = S("svg", { viewBox: `${bb.x0 - pad} ${bb.y0 - pad} ${bb.w + 2 * pad} ${bb.h + 2 * pad}`, role: "img", "aria-label": `Schets ${v.naam}` });
    const g = S("g"); s.append(g); render(g, r, v, { interactive: false, labels: false, key: "cmp" + v.id, onderlaag: false });
    const pr = problems(r, v).out.length;
    box.append(h("div", { class: "vcard" + (v.id === r.actief ? " on" : "") }, h("strong", { text: v.naam }), s,
      h("dl", { class: "stats" }, h("dt", { text: "Meubels" }), h("dd", { text: String(v.items.length) }), h("dt", { text: "Meldingen" }), h("dd", { text: String(pr), style: pr ? "color:var(--warn)" : "" }), h("dt", { text: "Prijs" }), h("dd", { text: euro(variantPrice(v)) }), h("dt", { text: "Advies" }), h("dd", { text: v.advies ? "ja" : "nee" })),
      h("button", { class: "btn sm", type: "button", text: "Open deze variant", onclick: () => { r.actief = v.id; comparing = false; save(); showCompare(); } })));
  });
}


/* =========================================================
   Scherm: taken, zwevende panelen, menu's, meldingen en het huisoverzicht
   ========================================================= */
const el = id => document.getElementById(id);
const icoon = d => { const s = S("svg", { class: "ic", viewBox: "0 0 24 24", "aria-hidden": "true" }); s.append(S("path", { d })); return s; };
const m2 = room => areaM2(room).toLocaleString("nl-NL", { maximumFractionDigits: 1 }) + " m²";
const aantal = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;

/* ---------- taken ---------- */
const TAAK_MODUS = { kamer: "vorm", meubels: "in", licht: "licht", muren: "in", lijst: "in" };
let linksDicht = false;
/* alleen de toestand; tekenen doet de aanroeper */
function zetTaak(t, muur = 0) { taak = t; mode = TAAK_MODUS[t]; elev = t === "muren" ? { i: muur } : null; trace.tool = null; trace.pts = []; }
function setTaak(t, muur) {
  zetTaak(t, muur); sel = null; panel = "auto"; measuring = false; wisVraag = null; linksDicht = false; bladStand = "midden"; el("taakpaneel").scrollTop = 0; toonPanelen(false); pasOpnieuw(); draw();
}
el("taken").addEventListener("click", e => {
  const t = e.target.closest("[data-taak]")?.dataset.taak; if (!t) return;
  /* nog eens op dezelfde taak: paneel dicht of open */
  if (t === taak && el("rechts").hidden) { if (smalScherm()) bladStand = bladStand === "laag" ? "midden" : "laag"; else linksDicht = !linksDicht; toonPanelen(false); pasOpnieuw(); draw(); }
  else setTaak(t);
});
/* de kamer opnieuw in het vrije vlak zetten, behalve als je zelf hebt gezoomd of geschoven */
function pasOpnieuw() { if (views[cur]?.auto !== false) delete views[cur]; }
function zet3d(aan) { is3d = aan; measuring = false; draw(); }

/* ---------- panelen; op een telefoon een blad met drie standen ---------- */
let bladStand = "midden", bladSleep = null;
function bladMaat(stand = bladStand) { const H = window.innerHeight; return { laag: 84, midden: Math.round(H * 0.4), vol: Math.max(200, H - 58 - 64) }[stand]; }
function bladLaag() { if (smalScherm()) bladStand = "laag"; }
function toonPanelen(rechts) {
  const b = document.body.classList; el("rechts").hidden = !rechts; el("links").hidden = !smalScherm() && linksDicht;
  b.toggle("rechts-open", rechts); b.toggle("links-open", !linksDicht); b.toggle("blad-vol", smalScherm() && bladStand === "vol");
  if (!bladSleep) document.body.style.setProperty("--blad", bladMaat() + "px");
  el("taken").querySelectorAll("button").forEach(k => k.setAttribute("aria-pressed", String(k.dataset.taak === taak)));
}
function sluitRechts() { sel = null; panel = "auto"; measuring = false; tempMeasure = null; teOpenen = null; openFout = ""; draw(); }
el("rechts-sluit").addEventListener("click", sluitRechts);
document.querySelectorAll(".greep").forEach(g => {
  g.addEventListener("pointerdown", e => { bladSleep = { y: e.clientY, h: bladMaat(), nu: bladMaat(), id: e.pointerId }; g.setPointerCapture(e.pointerId); });
  g.addEventListener("pointermove", e => { if (!bladSleep) return; bladSleep.nu = clamp(bladSleep.h + bladSleep.y - e.clientY, 60, bladMaat("vol")); document.body.style.setProperty("--blad", bladSleep.nu + "px"); });
  const klaar = () => {
    if (!bladSleep) return; const { h: van, nu } = bladSleep; bladSleep = null;
    if (Math.abs(nu - van) > 6) { bladStand = ["laag", "midden", "vol"].sort((a, b) => Math.abs(bladMaat(a) - nu) - Math.abs(bladMaat(b) - nu))[0]; g.dataset.gesleept = "1"; }
    toonPanelen(!el("rechts").hidden); pasOpnieuw(); draw();
  };
  g.addEventListener("pointerup", klaar); g.addEventListener("pointercancel", klaar);
  g.addEventListener("click", () => { if (g.dataset.gesleept) { delete g.dataset.gesleept; return; } bladStand = { laag: "midden", midden: "vol", vol: "laag" }[bladStand]; toonPanelen(!el("rechts").hidden); pasOpnieuw(); draw(); });
});

/* ---------- bovenbalk en menu's ---------- */
function zetScherm(s) { scherm = s === "vergelijk" ? "teken" : s; document.body.dataset.scherm = s; el("huis").hidden = s !== "huis"; el("vergelijk-kop").hidden = s !== "vergelijk"; ["undo", "redo"].forEach(k => el(k).parentElement.hidden = s !== "teken"); }
function renderKop() {
  if (scherm === "huis") return; const r = R(), v = V();
  el("kamer-naam").textContent = kamer().label; el("variant-naam").textContent = smalScherm() ? v.naam.replace(/^Variant\s+/i, "").slice(0, 8) : v.naam; el("variant-knop").setAttribute("aria-label", `Variant: ${v.naam}`);
  el("mode-2d").setAttribute("aria-pressed", String(!is3d)); el("mode-3d").setAttribute("aria-pressed", String(is3d)); el("draai3d").hidden = !is3d;
  el("measure").setAttribute("aria-pressed", String(measuring)); el("measure").parentElement.hidden = is3d || !!elev;
  const n = problems().lijst.length, prijs = variantPrice(v);
  el("meldingen").textContent = n ? aantal(n, "melding", "meldingen") : "Geen meldingen"; el("melding-knop").classList.toggle("wel", n > 0);
  el("area").textContent = [m2(r), aantal(v.items.length, "meubel", "meubels"), prijs ? euro(prijs) : ""].filter(Boolean).join(", ");
}
const regel = (tekst, doe, { bij, nu, danger } = {}) => h("button", { class: "regel" + (danger ? " danger" : ""), type: "button", "aria-current": nu ? "true" : null, onclick: e => { e.currentTarget.closest("[popover]").hidePopover(); doe(); } }, h("span", { text: tekst }), bij ? h("small", { text: bij }) : null);
const MENUS = {
  "kamer-menu": () => [...ROOMS.map(k => regel(k.label, () => go(k.id), { bij: m2(state[k.id]), nu: k.id === cur })), h("hr"), ROOMS.length < MAX_KAMERS ? regel("Kamer toevoegen", addRoom) : null, regel("Overzicht van je huis", toonHuis)],
  "variant-menu": () => {
    const r = R(), v = V(), meer = r.varianten.length > 1;
    return [...r.varianten.map(x => regel(x.naam, () => { r.actief = x.id; sel = null; save(); draw(); }, { bij: aantal(x.items.length, "meubel", "meubels"), nu: x.id === v.id })), h("hr"),
      textField("v-naam", "Naam van deze variant", v.naam, x => { v.naam = x.slice(0, 60) || v.naam; save(); draw(); }),
      r.varianten.length < 6 ? regel("Kopie maken om te proberen", () => addVariant(true)) : null, meer ? regel("Varianten vergelijken", () => { comparing = true; showCompare(); }) : null, meer ? regel("Deze variant verwijderen", removeVariant, { danger: true }) : null];
  },
  "deel-menu": () => [scherm === "teken" && !comparing ? regel(is3d ? "3D-beeld als afbeelding" : elev ? "Muur als afbeelding" : "Plattegrond als afbeelding", exportPng) : null, regel("Winkellijst (CSV)", exportCsv), regel("Back-up maken of openen", () => { if (comparing) { comparing = false; showCompare(); } if (scherm === "huis") go(cur); sel = null; panel = "bestand"; bladStand = "midden"; draw(); })]
};
Object.entries(MENUS).forEach(([id, vul]) => {
  const m = el(id), knop = document.querySelector(`[popovertarget="${id}"]`);
  m.addEventListener("beforetoggle", e => { if (e.newState === "open") m.replaceChildren(...vul().filter(Boolean)); });
  m.addEventListener("toggle", e => { if (e.newState !== "open") return; const k = knop.getBoundingClientRect(); m.style.top = k.bottom + 6 + "px"; m.style.left = clamp(k.left, 8, Math.max(8, innerWidth - m.offsetWidth - 8)) + "px"; });
});
el("naar-huis").addEventListener("click", () => toonHuis());
el("vergelijk-uit").addEventListener("click", () => { comparing = false; showCompare(); });

/* ---------- knopjes naast wat je gekozen hebt ---------- */
let snelKey = "";
function plaatsSnel() {
  const box = el("snel"), obj = sel && ["item", "op", "vp"].includes(sel.kind) ? findSel() : null;
  if (!obj || is3d || elev || dragging || scherm !== "teken" || comparing) { box.hidden = true; return; }
  const key = sel.kind + sel.id; if (key !== snelKey) {
    snelKey = key; const k = (naam, d, doe, extra = "") => { const b = h("button", { type: "button", title: naam, "aria-label": naam, class: extra, onclick: doe }); b.append(icoon(d)); return b; };
    box.replaceChildren(...[
      sel.kind === "item" ? k("90° draaien", "M20 5v5h-5M19.500 10a8 8 0 1 0 .5 4", () => { const it = findSel(); if (it) rotate(it, 90); }) : null,
      sel.kind === "item" ? k("Dupliceren", "M9 9h11v11H9zM5 15H4V4h11v1", () => { const it = findSel(); if (it) duplicate(it); }) : null,
      k("Verwijderen", "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13", remove, "danger")].filter(Boolean));
  }
  const r = R(), poly = sel.kind === "item" ? itemPoly(obj) : sel.kind === "op" ? [opGeom(r, obj).p0, opGeom(r, obj).p1] : vpPoly(r, obj) || [vpGeom(r, obj)?.p0 || [obj.x, obj.y]];
  const v = views[cur], s = svg.getBoundingClientRect(), k = s.width / v.w, f = aabb(poly), i = bedekt(); box.hidden = false;
  const bw = box.offsetWidth / 2, bh = box.offsetHeight, onder = (f.y1 - v.y) * k + 16, boven = (f.y0 - v.y) * k - bh - 48;
  box.style.left = clamp(((f.x0 + f.x1) / 2 - v.x) * k, i.l + bw, Math.max(i.l + bw, s.width - i.r - bw)) + "px";
  box.style.top = clamp(onder + bh > s.height - i.b ? boven : onder, i.t, Math.max(i.t, s.height - i.b - bh)) + "px";
}
/* Schuif de tekening een stukje als je keuze achter het rechterpaneel ligt. */
let selKey = "";
function toonSelectie() {
  if (dragging || is3d || elev) return; const key = sel ? sel.kind + (sel.id ?? sel.i) : ""; if (key === selKey) return; selKey = key;
  if (!sel || smalScherm() || el("rechts").hidden) return; const obj = findSel(); if (!obj) return;
  const x1 = sel.kind === "item" ? aabb(itemPoly(obj)).x1 : sel.kind === "op" ? Math.max(opGeom(R(), obj).p0[0], opGeom(R(), obj).p1[0]) : null; if (x1 == null) return;
  const v = views[cur], k = svg.getBoundingClientRect().width / v.w, te = (x1 - v.x) * k + 20 - el("rechts").getBoundingClientRect().left;
  if (te > 0) { v.x += te / k; draw(); }
}

/* ---------- meldingen ---------- */
el("meldingen").addEventListener("click", () => { sel = null; measuring = false; panel = panel === "meldingen" ? "auto" : "meldingen"; bladStand = "midden"; if (smalScherm()) pasOpnieuw(); draw(); });
function renderMeldingen() {
  const { lijst } = problems(), deur = R().openingen.some(o => o.type === "deur");
  put(h("h2", { text: "Meldingen" }),
    lijst.length ? h("div", { class: "meldlijst" }, lijst.map(m => h("button", { type: "button", text: m.tekst, onclick: () => naarMelding(m) }))) : h("p", { class: "hint", text: V().items.length ? deur ? "Alles past en je kunt overal goed bij." : "Alles past." : "Zet eerst meubels neer; daarna controleert de planner of alles past." }),
    V().items.length && !deur ? h("p", { class: "hint", text: "Teken een deur om te controleren of je overal goed bij kunt." }) : null,
    renderAdvice());
}
function naarMelding(m) {
  if (taak !== "meubels") zetTaak("meubels"); is3d = false; panel = "auto"; sel = m.id ? { kind: "item", id: m.id } : null; bladLaag(); renderProps();
  if (m.p) views[cur] = { ...pasIn({ x: m.p[0] - 170, y: m.p[1] - 170, w: 340, h: 340 }, 0), auto: false };
  draw();
}

/* ---------- huisoverzicht ---------- */
function toonHuis() {
  sel = null; panel = "auto"; comparing = false; measuring = false; dragging = null; el("vergelijk").hidden = true; zetScherm("huis");
  if (location.hash && location.hash !== "#huis") history.replaceState(null, "", "#huis"); draw();
}
function renderHuis() {
  const box = el("huis-in"), focus = box.contains(document.activeElement) ? document.activeElement.dataset.id : null;
  const kamers = ROOMS.map(k => { const room = state[k.id], v = V(room); return { k, room, v, n: problems(room, v).lijst.length, leeg: room.voorbeeld && !v.items.length, prijs: variantPrice(v) }; });
  const getekend = kamers.filter(x => !x.leeg), som = kamers.reduce((s, x) => s + x.prijs, 0), fout = kamers.reduce((s, x) => s + x.n, 0), over = huis.budgetMax - som;
  const schetsen = kamers.map(x => schets(x.room, x.v, "h" + x.k.id));
  /* alle kamers op dezelfde schaal, zodat je ziet hoe groot ze ten opzichte van elkaar zijn */
  const breed = Math.min(350, innerWidth - 60), schaal = Math.min(breed / Math.max(...schetsen.map(s => s.w)), 340 / Math.max(...schetsen.map(s => s.h)));
  box.replaceChildren(
    h("div", { class: "somregel" }, getekend.length ? [h("strong", { text: `${getekend.reduce((s, x) => s + areaM2(x.room), 0).toLocaleString("nl-NL", { maximumFractionDigits: 1 })} m² getekend` }),
      som || huis.budgetMax ? h("span", { text: huis.budgetMax ? `${euro(som)} gepland, ${over >= 0 ? euro(over) + " over" : euro(-over) + " te veel"}` : `${euro(som)} gepland` }) : null,
      h("span", { class: fout ? "fout" : "", text: fout ? aantal(fout, "melding", "meldingen") : "Geen meldingen" })] : h("strong", { text: "Kies een kamer om te beginnen" })),
    h("div", { class: "plannen" }, kamers.map((x, i) => {
      const { s, w, h: hh } = schetsen[i]; s.setAttribute("width", Math.round(w * schaal)); s.setAttribute("height", Math.round(hh * schaal));
      return h("button", { class: "plan" + (x.leeg ? " leeg" : ""), type: "button", "data-id": x.k.id, onclick: () => { if (x.leeg) { zetTaak("kamer"); bladStand = "midden"; } go(x.k.id); } }, s,
        h("span", {}, h("b", { text: x.k.label }), x.leeg ? "Nog niet getekend" : [h("span", { text: `${m2(x.room)}, ${aantal(x.v.items.length, "meubel", "meubels")}${x.prijs ? ", " + euro(x.prijs) : ""}` }), x.n ? h("span", { class: "fout", text: `, ${aantal(x.n, "melding", "meldingen")}` }) : null]));
    }), ROOMS.length < MAX_KAMERS ? h("button", { class: "plan nieuw", type: "button", "data-id": "nieuw", text: "Kamer toevoegen", onclick: addRoom }) : null));
  if (focus) box.querySelector(`[data-id="${focus}"]`)?.focus();
}

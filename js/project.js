/* =========================================================
   Back-upbestand: alles in één JSON-bestand bewaren en weer openen
   Een bestand kan van iemand anders komen. Daarom nemen we alleen bekende velden over, met gecontroleerde waarden.
   ========================================================= */
const PROJECT_APP = "plattegrond-planner", MAX_BESTAND = 60e6;
const isObj = x => !!x && typeof x === "object" && !Array.isArray(x);
const lijst = (x, max) => (Array.isArray(x) ? x : []).filter(isObj).slice(0, max);
const getal = (v, min, max, anders) => { const n = typeof v === "string" && v.trim() ? Number(v) : v; return typeof n === "number" && Number.isFinite(n) ? clamp(n, min, max) : anders; };
const tekst = (v, max = 120) => typeof v === "string" ? v.slice(0, max) : "";
const kies = (v, uit, anders) => typeof v === "string" && Object.hasOwn(uit, v) ? v : anders;
const kleurOk = v => /^#[0-9a-f]{6}$/i.test(v) ? v : "";
const idOk = v => typeof v === "string" && /^[a-z0-9]{1,24}$/i.test(v) ? v : uid();
const punt = p => Array.isArray(p) && p.length === 2 && p.every(n => typeof n === "number" && Math.abs(n) <= 20000) ? [p[0], p[1]] : null;
/* zet alleen velden die er waren en geldig zijn */
const velden = (doel, bron, regels) => { for (const k in regels) if (bron[k] != null && bron[k] !== "") { const v = regels[k](bron[k]); if (v !== undefined && v !== "") doel[k] = v; } return doel; };

function schoonMeubel(i) {
  let type = kies(i.type, { ...H_TYPE, lamp: 1 }, "kast"); const lamp = kies(i.lamp, LAMP); if (type === "lamp" && !lamp) type = "rond";
  return velden({ id: idOk(i.id), type, naam: tekst(i.naam) || "Meubel", w: getal(i.w, 1, 3000, 50), d: getal(i.d, 1, 3000, 50) }, i, {
    h: v => getal(v, 1, 1000), rond: v => v === true, eigen: v => v === true, kleur: kleurOk, prijs: v => getal(v, 0, 1e7), winkel: v => tekst(v, 200), link: v => /^https?:\/\//i.test(v) ? tekst(v, 2000) : "",
    prioriteit: v => ["nu", "later", "heb ik"].includes(v) ? v : "", lamp: () => type === "lamp" ? lamp : "", soort: v => kies(v, SOORT), lumen: v => getal(v, 0, 1e5), kelvin: v => getal(v, 1000, 10000), dimbaar: v => v === true
  });
}
function schoneKamer(r) {
  const basis = fresh(), vorm = (Array.isArray(r.vorm) ? r.vorm : []).map(punt);
  if (vorm.length < 4 || vorm.length > 200 || vorm.some(p => !p) || Math.abs(signedArea(vorm)) < 10000) throw new Error("Een kamer heeft geen geldige vorm.");
  const wand = v => { const n = getal(v, 0, 199, 0); return Number.isInteger(n) && n < vorm.length ? n : 0; }, cm = (v, anders = 0) => getal(v, 0, 20000, anders), plek = v => getal(v, -20000, 20000);
  const uit = { ...basis, vorm, hoogte: getal(r.hoogte, 50, 2000, 260), vloer: kleurOk(r.vloer), windrichting: WINDDIR.includes(r.windrichting) ? r.windrichting : "", voorbeeld: r.voorbeeld === true };
  uit.openingen = lijst(r.openingen, 100).map(o => velden({ id: idOk(o.id), type: o.type === "raam" ? "raam" : "deur", wand: wand(o.wand), pos: cm(o.pos), breedte: getal(o.breedte, 10, 3000, 83) }, o, { draai: v => v === "R" ? "R" : "L", open: v => kies(v, DEUR), borstwering: v => getal(v, 0, 1000), hoogte: v => getal(v, 1, 1000) }));
  uit.vastePunten = lijst(r.vastePunten, 200).filter(p => kies(p.type, VP)).map(p => {
    const def = VP[p.type], v = velden({ id: idOk(p.id), type: p.type, naam: tekst(p.naam) || def.naam }, p, { hoogte: x => getal(x, 0, 1000) });
    if (def.wall) { v.wand = wand(p.wand); v.pos = cm(p.pos); if (!def.point) { v.breedte = getal(p.breedte, 1, 3000, def.breedte); v.diepte = getal(p.diepte, 1, 3000, def.diepte); } }
    else { v.x = plek(p.x) ?? 0; v.y = plek(p.y) ?? 0; if (def.w) { v.w = getal(p.w, 1, 3000, def.w); v.d = getal(p.d, 1, 3000, def.d); } }
    return v;
  });
  uit.wandObjecten = lijst(r.wandObjecten, 200).filter(o => kies(o.type, WOBJ)).map(o => velden({ id: idOk(o.id), type: o.type, naam: tekst(o.naam) || WOBJ[o.type].naam, wand: wand(o.wand), breedte: getal(o.breedte, 1, 3000, 50), hoogte: getal(o.hoogte, 1, 1000, 50), z: getal(o.z, 0, 1000, 0), pos: cm(o.pos) }, o, { kleur: kleurOk }));
  uit.maten = lijst(r.maten, 200).map(m => ({ id: idOk(m.id), a: punt(m.a), b: punt(m.b) })).filter(m => m.a && m.b);
  const o = r.onderlaag;
  if (isObj(o)) uit.onderlaag = { asset: null, x: plek(o.x) ?? 0, y: plek(o.y) ?? 0, pw: getal(o.pw, 1, 30000, 1000), ph: getal(o.ph, 1, 30000, 1000), cmPerPx: getal(o.cmPerPx, 1e-4, 1000, 1), doorzicht: getal(o.doorzicht, 0.1, 1, 0.6), zichtbaar: o.zichtbaar !== false };
  const vs = lijst(r.varianten, 6).map((v, i) => {
    const nv = { id: idOk(v.id), naam: tekst(v.naam) || "Variant " + String.fromCharCode(65 + i), items: lijst(v.items, 500).map(it => ({ ...schoonMeubel(it), cx: plek(it.cx) ?? 0, cy: plek(it.cy) ?? 0, rot: getal(it.rot, 0, 360, 0) })) };
    if (isObj(v.advies) && typeof v.advies.tekst === "string" && !Number.isNaN(Date.parse(v.advies.datum))) nv.advies = { tekst: tekst(v.advies.tekst, 20000), datum: new Date(v.advies.datum).toISOString() };
    return nv;
  });
  if (vs.length) uit.varianten = vs; uit.actief = uit.varianten.some(v => v.id === r.actief) ? r.actief : uit.varianten[0].id;
  clampAll(uit); return uit;
}
/* Gooit een fout met een leesbare uitleg als het geen bruikbaar bestand is. */
function schoonProject(p) {
  if (!isObj(p) || p.app !== PROJECT_APP) throw new Error("Dit is geen back-up van de Plattegrond Planner.");
  if (p.versie !== 1) throw new Error("Deze back-up komt uit een nieuwere versie van de planner.");
  const bron = isObj(p.huis) ? p.huis : {}, kamers = [], tekeningen = {}, onderlagen = {};
  lijst(p.kamers, MAX_KAMERS).forEach(k => {
    const id = kies(k.id, KAMERSOORT) && !Object.hasOwn(tekeningen, k.id) ? k.id : "k" + uid();
    kamers.push({ id, label: tekst(k.label, 60) || "Kamer", soort: kies(k.soort, KAMERSOORT, "anders") }); tekeningen[id] = schoneKamer(isObj(k.tekening) ? k.tekening : {});
    if (tekeningen[id].onderlaag && typeof k.onderlaag === "string" && /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(k.onderlaag)) onderlagen[id] = k.onderlaag;
  });
  if (!kamers.length) throw new Error("Er staan geen kamers in deze back-up.");
  const pr = isObj(bron.profiel) ? bron.profiel : {}, profiel = {}; PROFIEL.forEach(([k]) => { if (tekst(pr[k])) profiel[k] = tekst(pr[k], 300); });
  return { huis: { budgetMin: getal(bron.budgetMin, 0, 1e8, 0), budgetMax: getal(bron.budgetMax, 0, 1e8, 0), profiel, eigen: lijst(bron.eigen, 100).map(schoonMeubel), kamers }, tekeningen, onderlagen };
}

const naarDataUrl = blob => new Promise((ok, fout) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => fout(r.error); r.readAsDataURL(blob); });
const vanDataUrl = url => { const [kop, b64] = url.split(","), s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: kop.slice(5).split(";")[0] }); };
async function maakProject() {
  const kamers = []; let gemist = 0;
  for (const r of ROOMS) {
    const k = { ...r, tekening: state[r.id] }, o = state[r.id].onderlaag;
    if (o) { try { const a = o.asset, blob = isLokaalBeeld(a) ? await beelden.haal(a) : await (await fetch(onderlaagUrl[r.id] || "/_blob/" + a)).blob(); k.onderlaag = await naarDataUrl(blob); } catch (_) { gemist++; } }
    kamers.push(k);
  }
  const { budgetMin, budgetMax, eigen, profiel } = huis;
  return { gemist, project: { app: PROJECT_APP, versie: 1, gemaakt: new Date().toISOString(), huis: { budgetMin, budgetMax, eigen, profiel }, kamers } };
}
async function exportProject() {
  const { project, gemist } = await maakProject();
  await offerFile(`plattegronden-${project.gemaakt.slice(0, 10)}.json`, JSON.stringify(project));
  if (gemist) setStatus("De back-up is gemaakt, maar een onderlaag kon er niet in.", true);
}
let teOpenen = null, openFout = "";
async function kiesProject(file) {
  if (!file) return; teOpenen = null; openFout = "";
  try {
    if (file.size > MAX_BESTAND) throw new Error("Dit bestand is te groot.");
    let ruw; try { ruw = JSON.parse(await file.text()); } catch (_) { throw new Error("Dit bestand is geen leesbare back-up."); }
    teOpenen = schoonProject(ruw);
  } catch (e) { openFout = e.message; }
  draw();
}
async function openProject({ huis: h2, tekeningen, onderlagen }) {
  if (readOnly) return; const oud = ROOMS.map(r => r.id);
  oud.forEach(id => { clearTimeout(timers[id]); [state, dirty, hist, views, onderlaagUrl].forEach(o => delete o[id]); });
  const { kamers, ...rest } = h2; huis = { ...huis, ...rest }; ROOMS.splice(0, ROOMS.length, ...kamers); Object.assign(state, tekeningen);
  let gemist = false;
  mode = "in"; buildLib(); go(ROOMS[0].id);
  for (const id in onderlagen) {
    const blob = vanDataUrl(onderlagen[id]); onderlaagUrl[id] = URL.createObjectURL(blob);
    try { if (!assets) throw 0; state[id].onderlaag.asset = (await assets.upload(blob)).id; } catch (_) { gemist = true; }
  }
  ROOMS.forEach(r => { resetHist(r.id); persist(r.id); }); saveHuis();
  if (db?.lokaal) oud.filter(id => !kamer(id)).forEach(id => db.doc("plattegrond/" + id).delete());
  draw(); setStatus(gemist ? "Back-up geopend, maar een onderlaag kon niet worden opgeslagen." : "Back-up geopend.", gemist);
}
function renderBestand() {
  const file = h("input", { type: "file", id: "p-project", accept: ".json,application/json" }); file.addEventListener("change", () => kiesProject(file.files[0]));
  const terug = () => { panel = "auto"; teOpenen = null; openFout = ""; draw(); };
  put(h("h2", { text: "Back-up en delen" }),
    h("p", { class: "hint", text: db?.lokaal ? "Je plattegronden staan alleen in deze browser, op dit apparaat. Wis je je browsergegevens, dan zijn ze weg. Bewaar daarom af en toe een back-up." : "Bewaar je plattegronden in een bestand, of open een eerder bewaard bestand." }),
    h("button", { class: "btn primary", type: "button", text: "Back-up downloaden", onclick: exportProject }),
    h("p", { class: "hint", text: "In het bestand staan alle kamers, prijzen, je budget, je eigen meubels en wat je over je huis hebt ingevuld. Let daarop als je het deelt." }),
    h("h3", { text: "Back-up openen" }), h("label", { for: "p-project", text: "Kies een bestand (.json)" }), file,
    openFout ? h("p", { class: "hint", role: "alert", style: "color:var(--warn)", text: openFout }) : null,
    teOpenen ? h("div", { class: "field" },
      h("p", { class: "hint", role: "alert", text: `Kamers in deze back-up: ${teOpenen.huis.kamers.map(k => k.label).join(", ")}. Openen vervangt alles wat er nu staat. Dit kun je niet ongedaan maken.` }),
      h("div", { class: "btns" }, h("button", { class: "btn sm danger", type: "button", text: "Ja, vervang alles", onclick: () => { const p = teOpenen; teOpenen = null; panel = "auto"; openProject(p); } }), h("button", { class: "btn sm", type: "button", text: "Annuleren", onclick: () => { teOpenen = null; draw(); } }))) : null,
    h("button", { class: "btn sm", type: "button", text: "Terug", onclick: terug }));
}

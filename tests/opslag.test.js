const test = require("node:test"), assert = require("node:assert/strict");
const laad = require("./laad.js");
const kaal = x => JSON.parse(JSON.stringify(x));
const nepOpslag = (max = Infinity) => { const m = new Map(); return { get length() { return m.size; }, key: i => [...m.keys()][i], getItem: k => m.get(k) ?? null, setItem: (k, v) => { if (v.length > max) throw new Error("vol"); m.set(k, String(v)); }, removeItem: k => m.delete(k) }; };
const run = laad();
const bestand = (kamers, huis = {}) => ({ app: "plattegrond-planner", versie: 1, huis, kamers });
const laadSchoon = p => run(`schoonProject(${JSON.stringify(p)})`);

test("back-up: heen en terug blijft gelijk", () => {
  const tekening = { ...kaal(run("fresh()")), vorm: [[0, 0], [600, 0], [600, 250], [350, 250], [350, 450], [0, 450]], voorbeeld: false, vloer: "#E2CFAE", windrichting: "Zuid",
    openingen: [{ id: "d1", type: "deur", wand: 5, pos: 300, breedte: 90, draai: "R", open: "schuif" }, { id: "r1", type: "raam", wand: 0, pos: 50, breedte: 150, borstwering: 80, hoogte: 150 }],
    vastePunten: [{ id: "k", type: "kolom", naam: "Kolom", x: 100, y: 120, w: 30, d: 30 }, { id: "s", type: "stopcontact", naam: "Stopcontact", wand: 1, pos: 40 }, { id: "z", type: "schuin", naam: "Schuin", wand: 0, pos: 0, breedte: 200, diepte: 100, hoogte: 120 }],
    wandObjecten: [{ id: "w", type: "tv", naam: "Tv", wand: 0, breedte: 123, hoogte: 71, z: 100, pos: 10, kleur: "#3A3A38" }], maten: [{ id: "m", a: [0, 0], b: [100, 50] }],
    varianten: [{ id: "a", naam: "Variant A", items: [{ id: "i1", type: "bank", naam: "Bank <b>", w: 220, d: 95, h: 85, cx: 200, cy: 100, rot: 15, kleur: "#7C7F4E", prijs: 799.5, prioriteit: "heb ik", winkel: "X", link: "https://example.com/a" }, { id: "i2", type: "lamp", naam: "Hanglamp", w: 45, d: 45, cx: 100, cy: 100, rot: 0, lamp: "hang", lumen: 1000, soort: "sfeer", kelvin: 2700, dimbaar: true }] },
      { id: "b", naam: "Leeg", items: [], advies: { tekst: "Prima", datum: "2026-12-01T10:00:00.000Z" } }], actief: "b" };
  const uit = kaal(laadSchoon(bestand([{ id: "keuken", label: "Kook & eet", soort: "keuken", tekening }], { budgetMin: 10, budgetMax: 99, profiel: { stijl: "Licht" } })));
  assert.deepEqual(uit.tekeningen.keuken, tekening); assert.deepEqual(uit.huis.kamers, [{ id: "keuken", label: "Kook & eet", soort: "keuken" }]);
  assert.equal(uit.huis.budgetMax, 99); assert.deepEqual(uit.huis.profiel, { stijl: "Licht" });
});
test("back-up: vreemde waarden komen er niet doorheen", () => {
  const vorm = [[0, 0], [500, 0], [500, 400], [0, 400]];
  const uit = kaal(laadSchoon(bestand([{ id: "constructor", label: "X", soort: "toString", onderlaag: "https://example.com/spion.png", tekening: { vorm, hoogte: "<img src=x>", vloer: "url(https://example.com)", onderlaag: { asset: "../geheim", x: 0 },
    openingen: [{ id: '"><x', type: "deur", wand: 99, pos: "veel", breedte: 1e9 }], vastePunten: [{ type: "__proto__" }, { type: "onzin" }], varianten: [{ id: "a", items: [{ type: "constructor", w: -5, d: null, link: "javascript:alert(1)", kleur: "red", extra: 1 }], advies: { tekst: "x", datum: "nooit" } }] } }])));
  const k = uit.huis.kamers[0], t = uit.tekeningen[k.id], it = t.varianten[0].items[0];
  assert.match(k.id, /^k[a-z0-9]+$/); assert.equal(k.soort, "anders"); assert.equal(t.hoogte, 260); assert.equal(t.vloer, ""); assert.equal(t.onderlaag.asset, null); assert.deepEqual(uit.onderlagen, {});
  assert.equal(t.openingen[0].wand, 0); assert.equal(t.openingen[0].breedte, 500); assert.match(t.openingen[0].id, /^[a-z0-9]+$/); assert.equal(t.vastePunten.length, 0);
  assert.deepEqual([it.type, it.w, it.d, it.link, it.kleur, it.extra], ["kast", 1, 50, undefined, undefined, undefined]); assert.equal(t.varianten[0].advies, undefined);
});
test("back-up: onbruikbare bestanden geven een duidelijke fout", () => {
  assert.throws(() => laadSchoon({}), /geen back-up/); assert.throws(() => laadSchoon([]), /geen back-up/); assert.throws(() => laadSchoon({ ...bestand([]), versie: 2 }), /nieuwere versie/);
  assert.throws(() => laadSchoon(bestand([])), /geen kamers/); assert.throws(() => laadSchoon(bestand([{ id: "keuken", tekening: { vorm: [[0, 0], [1, 1]] } }])), /geldige vorm/);
});

test("browseropslag: bewaren, teruglezen, verwijderen en vol", async () => {
  const ls = nepOpslag(500), go = laad({ window: { localStorage: ls, addEventListener() {} } }), db = go("lokaleDb()"); let docs;
  ls.setItem("van-iets-anders", "{}"); ls.setItem("plattegrond-planner/kapot", "{oeps");
  await db.doc("plattegrond/keuken").set({ a: 1 }); db.collection("plattegrond").onSnapshot(s => docs = s.docs.map(d => [d.id, d.data().a]));
  assert.deepEqual(kaal(docs), [["keuken", 1]]);
  await assert.rejects(db.doc("plattegrond/x").set({ t: "x".repeat(600) }), e => e.code === "quota_exceeded");
  await db.doc("plattegrond/keuken").delete(); assert.equal(ls.getItem("plattegrond-planner/keuken"), null);
});
test("browseropslag: geblokkeerd geeft null, geen fout", () => {
  assert.equal(laad({ window: { get localStorage() { throw new Error("geblokkeerd"); } } })("lokaleDb()"), null);
});
test("sluiten: openstaande wijzigingen worden meteen weggeschreven", () => {
  const ls = nepOpslag(), go = laad({ window: { localStorage: ls, addEventListener() {} } });
  go('db = lokaleDb(); huisGeladen = true; state.keuken.hoogte = 311; dirty.keuken = 1; huis.budgetMax = 77; huisDirty = 1; bewaarNu();');
  assert.equal(JSON.parse(ls.getItem("plattegrond-planner/keuken")).hoogte, 311); assert.equal(JSON.parse(ls.getItem("plattegrond-planner/huis")).budgetMax, 77); assert.equal(ls.getItem("plattegrond-planner/woonkamer"), null);
});
test("geen privégegevens in de code: profiel en budget beginnen leeg", () => {
  assert.equal(run("huis.budgetMax"), 0); assert.deepEqual(kaal(run("huis.profiel")), {});
});

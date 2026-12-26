const test = require("node:test"), assert = require("node:assert/strict");
const laad = require("./laad.js"), run = laad();
const L = [[0, 0], [500, 0], [500, 200], [250, 200], [250, 400], [0, 400]];
const U = [[0, 0], [600, 0], [600, 400], [400, 400], [400, 150], [200, 150], [200, 400], [0, 400]];
const { fresh, problems, fitInside, fitAll, binnenKamer, klikMuur, deurZwaai, sat, migrate, areaM2, looproutes, lightStats } =
  run("({ fresh, problems, fitInside, fitAll, binnenKamer, klikMuur, deurZwaai, sat, migrate, areaM2, looproutes, lightStats })");
let n = 0;
const meubel = (naam, type, w, d, cx, cy, extra) => ({ id: "m" + n++, naam, type, w, d, cx, cy, rot: 0, ...extra });
const deur = (wand, pos, extra) => ({ id: "d" + n++, type: "deur", wand, pos, breedte: 90, draai: "L", ...extra });
const kamer = (items = [], openingen = [], vorm) => { const r = fresh(); if (vorm) r.vorm = vorm.map(p => [...p]); r.openingen = openingen; r.varianten[0].items = items; return r; };
const meldingen = r => problems(r, r.varianten[0]).out.join("\n");

test("oppervlakte van rechthoek, L en U", () => {
  assert.equal(areaM2(kamer()), 20); assert.equal(areaM2(kamer([], [], L)), 15); assert.equal(areaM2(kamer([], [], U)), 19);
});
test("overlap wordt gemeld, tegen elkaar aan niet", () => {
  assert.match(meldingen(kamer([meubel("A", "kast", 100, 50, 100, 100), meubel("B", "kast", 100, 50, 150, 120)])), /A en B overlappen/);
  assert.equal(meldingen(kamer([meubel("A", "kast", 100, 50, 100, 100), meubel("B", "kast", 100, 50, 200, 100)])), "");
});

test("deur: alleen de kwartcirkel telt, aan de kant van het scharnier", () => {
  const hoek = () => meubel("Kastje", "kast", 15, 15, 81, 81), bij = () => meubel("Kastje", "kast", 15, 15, 40, 40);
  assert.doesNotMatch(meldingen(kamer([hoek()], [deur(0, 0)])), /draaicirkel/);
  assert.match(meldingen(kamer([bij()], [deur(0, 0)])), /draaicirkel/);
  assert.match(meldingen(kamer([hoek()], [deur(0, 0, { draai: "R" })])), /draaicirkel/);
});
test("deur: naar buiten, schuifdeur en doorgang hebben geen draaicirkel", () => {
  for (const open of ["buiten", "schuif", "open"]) assert.equal(deurZwaai(kamer(), deur(0, 0, { open })), null);
});

test("smalle gang van 40 cm tussen twee kasten wordt gemeld", () => {
  const r = kamer([meubel("A", "kast", 300, 180, 150, 90), meubel("B", "kast", 300, 180, 150, 310)]);
  assert.match(meldingen(r), /Tussen A en B zit 40 cm/);
});
test("80 cm is genoeg; salontafel bij de bank en stoelen geven geen melding", () => {
  assert.equal(meldingen(kamer([meubel("A", "kast", 300, 100, 150, 50), meubel("B", "kast", 300, 100, 150, 230)])), "");
  assert.equal(meldingen(kamer([meubel("Bank", "bank", 220, 95, 250, 50), meubel("Salontafel", "tafel", 110, 60, 250, 165)])), "");
  assert.equal(meldingen(kamer([meubel("Tafel", "tafel", 140, 85, 250, 200), meubel("Stoel", "stoel", 46, 52, 250, 110)])), "");
});
test("gedraaide meubels: doorgang wordt schuin gemeten", () => {
  const s = Math.SQRT1_2 * 110; /* middelpunten 110 cm uit elkaar, 50 diep: 60 cm ertussen */
  const r = kamer([meubel("A", "kast", 150, 50, 200, 200, { rot: 45 }), meubel("B", "kast", 150, 50, 200 - s, 200 + s, { rot: 45 })]);
  assert.match(meldingen(r), /zit 60 cm/);
});
test("route vanaf de deur: vrij, smal en afgesloten", () => {
  const muur = gat => [meubel("Links", "kast", 50, 400 - gat, 250, (400 - gat) / 2), meubel("Bed", "bed", 90, 200, 450, 100)];
  const d = () => [deur(3, 150)];
  assert.doesNotMatch(meldingen(kamer(muur(90), d())), /Vanaf de deur|bereikbaar/);
  assert.doesNotMatch(meldingen(kamer(muur(80), d())), /Vanaf de deur|bereikbaar/);
  assert.match(meldingen(kamer(muur(50), d())), /naar Bed door een doorgang van ongeveer 50 cm/);
  assert.match(meldingen(kamer(muur(0), d())), /Niet bereikbaar vanaf de deur: Bed/);
});
test("route: een smalle deur of kamer zelf is geen melding", () => {
  assert.equal(meldingen(kamer([meubel("Bed", "bed", 90, 200, 450, 100)], [deur(3, 150, { breedte: 70 })])), "");
  assert.equal(meldingen(kamer([meubel("Kast", "kast", 60, 40, 470, 20)], [deur(3, 0, { breedte: 65, open: "buiten" })], [[0, 0], [500, 0], [500, 70], [0, 70]])), "");
});
test("route: tweede deur die geblokkeerd is wordt genoemd", () => {
  assert.match(meldingen(kamer([meubel("Scherm", "kast", 40, 400, 250, 200)], [deur(3, 150), deur(1, 150)])), /deur 2/);
});
test("route: grote kamer blijft snel", () => {
  const r = kamer(Array.from({ length: 30 }, (_, i) => meubel("K" + i, "kast", 100, 60, 200 + (i % 6) * 400, 200 + Math.floor(i / 6) * 400)), [deur(3, 1000)], [[0, 0], [3000, 0], [3000, 3000], [0, 3000]]);
  const t = performance.now(); looproutes(r, r.varianten[0]); assert.ok(performance.now() - t < 1000);
});

test("L-vorm: meubel in de inham gaat naar de dichtstbijzijnde plek binnen", () => {
  const r = kamer([], [], L), it = meubel("Kast", "kast", 100, 40, 400, 300);
  assert.equal(binnenKamer(r, it), false); assert.equal(fitInside(it, r), true);
  assert.equal(binnenKamer(r, it), true); assert.deepEqual([it.cx, it.cy], [400, 180]);
});
test("U-vorm: meubel dwars over de uitsparing past niet, ook al liggen de hoeken binnen", () => {
  const r = kamer([], [], U), it = meubel("Plank", "kast", 500, 20, 300, 250);
  assert.equal(binnenKamer(r, it), false); fitInside(it, r); assert.equal(binnenKamer(r, it), true);
});
test("nieuwe vorm: alle varianten en lichtpunten worden teruggezet", () => {
  const r = kamer([meubel("A", "kast", 60, 40, 450, 350)]);
  r.varianten.push({ id: "b", naam: "B", items: [meubel("B", "kast", 60, 40, 450, 380, { rot: 30 })] });
  r.vastePunten.push({ id: "l", type: "lichtpunt", x: 400, y: 350 }); r.vorm = L.map(p => [...p]); fitAll(r);
  r.varianten.forEach(v => v.items.forEach(it => assert.ok(binnenKamer(r, it))));
  assert.ok(r.vastePunten[0].y <= 200 || r.vastePunten[0].x <= 250);
});
test("te groot meubel: geen vastloper", () => assert.equal(fitInside(meubel("X", "kast", 900, 900, 100, 100), kamer()), false));

test("klikken aan de muur: binnen 10 cm wel, daarbuiten niet, kleed nooit", () => {
  const r = kamer(), a = meubel("K", "kast", 95, 45, 250, 30), b = meubel("K", "kast", 95, 45, 250, 40), c = meubel("K", "kleed", 95, 45, 250, 30), d = meubel("K", "kast", 100, 40, 443, 373);
  [a, b, c, d].forEach(x => klikMuur(r, x));
  assert.equal(a.cy, 22.5); assert.equal(b.cy, 40); assert.equal(c.cy, 30); assert.deepEqual([d.cx, d.cy], [450, 380]);
});

test("oude opslag (schema 1) wordt omgezet", () => {
  const r = migrate({ lengte: 400, breedte: 300, openingen: [{ type: "deur", wand: "C", pos: 50, breedte: 80 }], items: [meubel("A", "kast", 50, 50, 100, 100)] });
  assert.equal(r.schema, 2); assert.equal(r.openingen[0].wand, 2); assert.equal(r.openingen[0].pos, 270); assert.equal(r.varianten[0].items.length, 1);
});
test("lichtrichtwaarde volgt de soort kamer", () => {
  run('ROOMS.push({ id: "kx", label: "Werk", soort: "werkkamer" })');
  assert.equal(lightStats(kamer(), kamer().varianten[0], "kx").target, 5000);
});
test("huis laden: opgeslagen kamers winnen, net toegevoegde blijven, latere lokale wijziging wordt niet overschreven", () => {
  const go = laad({ window: { claude: {} } });
  go('ROOMS.push({ id: "knieuw", label: "Zolder", soort: "anders" }); saveHuis(); laadHuis({ budgetMax: 9000, kamers: [{ id: "keuken", label: "Kook", soort: "keuken" }, { id: "k1", label: "Hal", soort: "hal" }] }); huisGeladen = true;');
  assert.equal(go("ROOMS.map(r => r.id).join()"), "keuken,k1,knieuw"); assert.equal(go("huis.budgetMax"), 9000); assert.equal(go("!!state.k1"), true);
  go('saveHuis(); laadHuis({ kamers: [{ id: "keuken", label: "Kook" }] })'); assert.equal(go("ROOMS.length"), 3);
  go('huisDirty = 0; laadHuis({ kamers: [{ id: "keuken", label: "Kook" }] })'); assert.equal(go("ROOMS.length"), 1);
});

test("elke melding heeft een plek binnen het huis, zodat je ernaartoe kunt", () => {
  const deur = { id: "d", type: "deur", wand: 3, pos: 150, breedte: 90, draai: "L", open: "binnen" };
  const r = kamer(); r.openingen = [deur];
  r.varianten[0].items = [meubel("A", "kast", 200, 60, 200, 100), meubel("B", "kast", 200, 60, 210, 110), meubel("C", "kast", 60, 400, 250, 200), meubel("D", "bed", 160, 200, 420, 100)];
  const { lijst, out } = problems(r, r.varianten[0]);
  assert.ok(lijst.length > 1); assert.deepEqual([...new Set(lijst.map(m => m.tekst))], [...out]);
  lijst.forEach(m => assert.ok(m.p && m.p.length === 2 && m.p.every(Number.isFinite), m.tekst));
});

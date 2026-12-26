/* =========================================================
   Gegevens
   ========================================================= */
const LIB = [
  { cat: "Zitten", items: [["bank", "Bank 2,5-zits", 190, 90], ["bank", "Bank 3-zits", 220, 95], ["bank", "Bank met chaise", 260, 160], ["fauteuil", "Fauteuil", 80, 85], ["rond", "Poef", 50, 50]] },
  { cat: "Tafels", items: [["tafel", "Salontafel", 110, 60], ["rond", "Salontafel rond", 80, 80], ["tafel", "Eettafel 4 pers.", 140, 85], ["tafel", "Eettafel 6 pers.", 180, 90], ["rond", "Eettafel rond", 120, 120], ["stoel", "Eetstoel", 46, 52], ["rond", "Bijzettafel", 45, 45]] },
  { cat: "Opbergen", items: [["kast", "Tv-meubel", 180, 45], ["kast", "Dressoir", 160, 45], ["kast", "Boekenkast", 80, 35], ["kast", "Kast hoog", 100, 40], ["kast", "Kledingkast", 200, 60], ["kast", "Ladekast", 80, 45]] },
  { cat: "Slapen", items: [["bed", "Bed 140 × 200", 140, 200], ["bed", "Bed 160 × 200", 160, 200], ["bed", "Bed 180 × 200", 180, 200], ["kast", "Nachtkastje", 45, 40], ["bed", "Babybed", 66, 126], ["kast", "Commode", 90, 55]] },
  { cat: "Kind", items: [["box", "Box", 100, 100], ["kleed", "Speelmat", 120, 120], ["kast", "Speelgoedkast", 100, 35]] },
  { cat: "Keuken", items: [["kast", "Keukenblok (60 diep)", 240, 60], ["tafel", "Kookeiland", 180, 90], ["kast", "Koelkast", 60, 65], ["rond", "Barkruk", 40, 40]] },
  { cat: "Sfeer", items: [["kleed", "Vloerkleed 160 × 230", 230, 160], ["kleed", "Vloerkleed 200 × 290", 290, 200], ["plant", "Plant", 50, 50], ["kast", "Bureau", 120, 60]] },
  { cat: "Lampen", items: [
    ["lamp", "Hanglamp", 45, 45, { lamp: "hang", lumen: 1000, soort: "algemeen" }],
    ["lamp", "Plafondspot", 12, 12, { lamp: "spot", lumen: 400, soort: "algemeen" }],
    ["lamp", "Vloerlamp", 40, 40, { lamp: "vloer", lumen: 1500, soort: "algemeen" }],
    ["lamp", "Leeslamp", 35, 35, { lamp: "lees", lumen: 600, soort: "werk" }],
    ["lamp", "Tafellamp", 25, 25, { lamp: "tafel", lumen: 350, soort: "sfeer" }],
    ["lamp", "Wandlamp", 20, 12, { lamp: "wand", lumen: 400, soort: "sfeer" }],
    ["lamp", "Ledstrip (1 m)", 100, 4, { lamp: "strip", lumen: 500, soort: "werk" }]] }
];
/* Lampen: hoogte van de lichtbron in cm, en of ze op de vloer staan (obstakel). */
const LAMP = {
  hang: { naam: "Hanglamp", h: 190, vloer: false }, spot: { naam: "Plafondspot", h: 255, vloer: false },
  vloer: { naam: "Vloerlamp", h: 165, vloer: true }, lees: { naam: "Leeslamp", h: 135, vloer: true },
  tafel: { naam: "Tafellamp", h: 110, vloer: false }, wand: { naam: "Wandlamp", h: 180, vloer: false }, strip: { naam: "Ledstrip", h: 140, vloer: false }
};
const SOORT = { algemeen: ["Algemeen licht", "#F2C14E"], sfeer: ["Sfeerlicht", "#E8875A"], werk: ["Werklicht", "#7FB7E6"] };
/* Lumen per m² als grove richtwaarde (schatting) per kamer. */
const LUMEN_M2 = { woonkamer: 150, slaapkamer: 100, keuken: 250, kinderkamer: 150, werkkamer: 250, badkamer: 200, hal: 100, anders: 150 };
/* Standaardhoogtes in cm (gangbare maten, schatting). */
const H_NAAM = { "Tv-meubel": 50, "Dressoir": 80, "Boekenkast": 180, "Kast hoog": 200, "Kledingkast": 220, "Ladekast": 90, "Nachtkastje": 50, "Commode": 90,
  "Speelgoedkast": 60, "Keukenblok (60 diep)": 90, "Koelkast": 180, "Bureau": 75, "Poef": 45, "Salontafel rond": 45, "Eettafel rond": 75, "Bijzettafel": 50, "Barkruk": 75, "Kookeiland": 90, "Babybed": 90 };
const H_TYPE = { bank: 85, fauteuil: 85, tafel: 75, stoel: 85, bed: 50, box: 75, kleed: 1, plant: 120, kast: 80, rond: 45 };
function defaultH(it) {
  if (it.type === "lamp") return LAMP[it.lamp]?.h ?? 150;
  if (H_NAAM[it.naam] != null) return H_NAAM[it.naam];
  if (it.type === "tafel" && /salontafel/i.test(it.naam)) return 45;
  return H_TYPE[it.type] ?? 80;
}
const itemH = it => Number(it.h) || defaultH(it);
const isObstacle = it => !SOFT.has(it.type) && !(it.type === "lamp" && !LAMP[it.lamp]?.vloer);
const WOBJ = {
  schilderij: { naam: "Schilderij", b: 60, h: 80, z: 110 }, spiegel: { naam: "Spiegel", b: 50, h: 120, z: 90 }, plank: { naam: "Wandplank", b: 100, h: 4, z: 150 },
  wandkast: { naam: "Wandkast", b: 80, h: 60, z: 140 }, gordijn: { naam: "Gordijn", b: 200, h: 250, z: 0 }, tv: { naam: "Tv aan muur", b: 123, h: 71, z: 100 }, wandlamp: { naam: "Wandlamp", b: 20, h: 25, z: 170 }
};
const KAMERSOORT = { woonkamer: "Woonkamer", slaapkamer: "Slaapkamer", keuken: "Keuken", kinderkamer: "Kinderkamer", werkkamer: "Werkkamer", badkamer: "Badkamer", hal: "Hal", anders: "Anders" };
const DEUR = { binnen: "Draait naar binnen", buiten: "Draait naar buiten", schuif: "Schuifdeur", open: "Open doorgang" };
/* De kamers van het huis; deze lijst verandert als je kamers toevoegt, hernoemt of verwijdert. */
const ROOMS = ["woonkamer", "slaapkamer", "keuken"].map(id => ({ id, label: KAMERSOORT[id], soort: id }));
const MAX_KAMERS = 20;
const ROUND = new Set(["rond", "plant"]);
const SOFT = new Set(["kleed"]);
const VP = {
  radiator: { naam: "Radiator", wall: true, breedte: 100, diepte: 10 },
  stopcontact: { naam: "Stopcontact", wall: true, point: true },
  tv: { naam: "Tv / internet", wall: true, point: true },
  schuin: { naam: "Schuine wand", wall: true, breedte: 200, diepte: 100 },
  kolom: { naam: "Kolom / nis", wall: false, w: 30, d: 30 },
  lichtpunt: { naam: "Lichtpunt plafond", wall: false, point: true }
};
/* Voorlopig palet "warm & naturel"; wordt vervangen zodra het concept er is. */
const PALET = [
  ["Eiken", "#B8875A"], ["Licht eiken", "#D4B88E"], ["Walnoot", "#6B4A33"], ["Linnen", "#E4DCCB"], ["Zand", "#D6C09B"],
  ["Klei", "#B57A5C"], ["Olijf", "#7C7F4E"], ["Salie", "#A3B18A"], ["Steengrijs", "#8E8A82"], ["Gebroken wit", "#F1EEE6"], ["Antraciet", "#3A3A38"], ["Messing", "#B59A5B"]
];
const VLOER = [["Licht eiken", "#E2CFAE"], ["Eiken", "#C9A579"], ["Walnoot", "#7B5A41"], ["Grijs PVC", "#B4B2AB"], ["Beton", "#C4C0B6"], ["Wit", "#EEECE6"]];
const WINDDIR = ["", "Noord", "Noordoost", "Oost", "Zuidoost", "Zuid", "Zuidwest", "West", "Noordwest"];
/* Wat Claude bij een advies over het huis mag weten; je vult het zelf in, er staat niets vast in de code. */
const PROFIEL = [["bewoners", "Wie wonen er?", "Bijv. twee volwassenen"], ["woning", "Huur of koop, en wat mag er?", "Bijv. koop, alles mag"], ["stijl", "Stijl", "Bijv. licht en modern"], ["overig", "Verder belangrijk", "Bijv. huisdier, allergie"]];
const SNAP = 5, ROUTE = 80;


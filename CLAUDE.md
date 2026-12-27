# Interieur

Plattegrondplanner in de browser om kamers op schaal in te richten. Online: https://mouggaali.github.io/Interieur/.
Gesprekken en alle teksten in de app zijn **Nederlands**. Functies en bestanden: [README.md](README.md).

**De repository is openbaar.** Zet geen echte plattegronden, adressen of andere privégegevens in de code of in git.
Een push naar `main` publiceert de site als de tests slagen. Push alleen als de gebruiker erom vraagt.

## Commando's
```bash
python -m http.server 5173 --bind 127.0.0.1   # open /plattegrond.html
node --test tests/*.test.js
```

## Techniek
- Gewone HTML en JavaScript, **geen build-stap en geen modules**. Alle bestanden in `js/` delen één globale omgeving.
- **De volgorde van de `<script>`-regels in `plattegrond.html` telt.** `start.js` komt als laatste.
- Rekenwerk (`geometrie.js`, `looproutes.js`, `opslag.js`, `project.js`, `licht.js`) blijft zonder browser te laden:
  `tests/laad.js` doet dat. Komt er zo'n bestand bij, voeg het daar toe.
- Meubels, lampen, kleuren en standaardmaten staan in `js/gegevens.js`.
- De app gebruikt bewust **geen AI**; alle meldingen zijn rekenwerk.

## Opslag
Tekeningen staan in `localStorage`, een onderlaag in IndexedDB. Verandert het formaat, dan moeten bestaande tekeningen
en oude back-upbestanden blijven openen. `tests/opslag.test.js` controleert dit; breid die test mee uit.

## Klaar betekent
Tests slagen, 2D én 3D bekeken, ook op telefoonbreedte (panelen in het blad onderin), ongedaan maken werkt en de console
is leeg. Noem maten, lumen en lux altijd schattingen.

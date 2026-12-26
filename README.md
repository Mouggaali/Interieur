# Interieur

Een plattegrondplanner in de browser om kamers op schaal in te richten. Geschreven in gewone HTML en JavaScript, zonder buildstap.

**Probeer het:** https://mouggaali.github.io/Interieur/ (je plattegronden blijven in je eigen browser)

## Indeling

- Het beginscherm toont **alle kamers op dezelfde schaal**, met budget en meldingen.
- In een kamer vult de tekening het scherm. Links kies je een **taak**: Kamer, Meubels, Licht, Muren of Lijst.
- Eigenschappen verschijnen pas als je iets aanklikt. Draaien, dupliceren en verwijderen staan naast het meubel zelf.
- Linksonder staat het aantal **meldingen**; klik op een melding om ernaartoe te zoomen.
- **2D en 3D** zijn twee weergaven van dezelfde kamer; je keuze blijft staan.
- Op een telefoon zitten de panelen in een blad onderin dat je omhoog en omlaag schuift.

## Wat het kan

- **Kamers tekenen**: rechthoek, L- of U-vorm, muren verslepen, uitbouwen en inhammen, of een foto of PDF van een plattegrond overtrekken.
- **Kamers beheren**: toevoegen, een naam en soort geven, verwijderen.
- **Ramen, deuren en vaste punten**: deuren naar binnen of buiten, schuifdeuren en open doorgangen, radiatoren, stopcontacten, tv-aansluiting, lichtpunten, kolommen en schuine wanden.
- **Inrichten**: meubels slepen, draaien en van formaat veranderen, met controle op looproutes (80 cm, ook vanaf de deur), overlap, deur-draaicirkels en radiatoren. Meubels klikken aan de muur; met Alt schuif je vrij.
- **Meubellijst** met tekeningen op schaal, een zoekveld en je eigen meubels onder "Mijn meubels".
- **Varianten** per kamer naast elkaar vergelijken.
- **Lichtplan** met lampen, lichtcirkels en grove lux-schattingen.
- **Wandaanzicht** voor kunst, planken, gordijnen en wandlampen op hoogte.
- **3D-weergave** (isometrisch).
- **Budget en winkellijst** met export naar CSV, en de plattegrond als PNG.
- **Back-up**: alles in één bestand bewaren, en dat op een ander apparaat weer openen.
- **Ongedaan maken**, zoomen en schuiven, meetlint.

Alle standaardmaten, lumenwaarden en lux-berekeningen zijn schattingen.

## Bestanden

| Bestand | Inhoud |
|---|---|
| `plattegrond.html` | De pagina en de stijl van de planner |
| `js/gegevens.js` | Meubels, lampen, kleuren en standaardmaten |
| `js/geometrie.js` | Rekenwerk met muren, meubels en deuren, en de meldingen |
| `js/looproutes.js` | Controle op smalle doorgangen en bereikbaarheid |
| `js/toestand.js` | Toestand, opslaan en ongedaan maken |
| `js/opslag.js`, `js/project.js` | Opslag in de browser, en het back-upbestand |
| `js/tekenen.js`, `js/licht.js`, `js/wand.js`, `js/drie-d.js` | Plattegrond, lichtplan, meetlint en wandaanzicht, 3D |
| `js/panelen.js`, `js/bibliotheek.js` | Eigenschappen, budget en de meubellijst |
| `js/scherm.js` | Taken, zwevende panelen, menu's, meldingen en het huisoverzicht |
| `js/acties.js`, `js/aanwijzer.js`, `js/onderlaag.js` | Bewerken, downloaden, slepen en overtrekken |
| `js/start.js` | Sneltoetsen, knoppen en opstarten; wordt als laatste geladen |
| `tests/` | Tests voor geometrie, looproutes, deuren en opslag |
| `intake.html` | Een invulformulier per kamer (eerdere versie, optioneel) |

## Lokaal draaien

Start een eenvoudige webserver in deze map:

```
python -m http.server 5173 --bind 127.0.0.1
```

Open daarna http://localhost:5173/plattegrond.html.

Lokaal en op GitHub Pages staat alles in de browser zelf (localStorage, en IndexedDB voor een onderlaag). Je plattegronden gaan niet naar een server. Op claude.ai gebruikt de planner de opslag van het artifact. De app gebruikt geen AI: alle meldingen en schattingen zijn gewoon rekenwerk.

## Tests

```
node --test tests/*.test.js
```

De tests draaien ook voor elke publicatie op GitHub Pages.

# CLAUDE.md — Cyclus

Lees dit bestand en `SPEC.md` aan het begin van elke sessie.

## Wie en waarom

Een mobiele webapp om de menstruatiecyclus bij te houden: mooi, snel in te vullen, en privé. Eerst voor één gebruikster; als het werkt ook voor anderen in het gezin, ieder op de eigen telefoon met een eigen code. De eigenaar van deze repository bouwt de app, maar is niet de gebruikster. Hij is geen programmeur en test vanaf zijn telefoon. Eenvoud gaat boven features.

## Gekozen techniek

| Onderdeel | Keuze | Waarom |
|---|---|---|
| Soort app | Webapp op het beginscherm (PWA) | Werkt als een app, zonder App Store |
| Bouwgereedschap | Vite + gewoon JavaScript, geen framework | Zelfde als Boeken en Kijkwijzer |
| Opslag | IndexedDB via Dexie, als één versleuteld pakket | Blijft op de telefoon, werkt offline |
| Versleuteling | Web Crypto: AES-GCM, sleutel uit de toegangscode (PBKDF2); zonder code een sleutel van het toestel | Zit in de browser, geen extra onderdelen |
| Online zetten | GitHub Pages bij elke push naar `main` | Gratis |

## Waar staat wat

| Bestand | Taak |
|---|---|
| `src/gegevens.js` | Lijst van functies en keuzes, en alle regels voor wijzigen. Iets toevoegen om bij te houden: alleen hier |
| `src/cyclus.js`, `src/inzicht.js`, `src/opvallend.js`, `src/datum.js` | Rekenregels, zonder scherm of opslag |
| `src/kluis.js`, `src/opslag.js`, `src/gezicht.js`, `src/backup.js` | Versleutelen, bewaren, Face ID, back-up |
| `src/zip.js`, `src/zipslot.js`, `src/importeren.js`, `src/symptomen.js` | Exportbestand van een andere app lezen, menstruaties en symptomen herkennen |
| `src/overzicht.js`, `src/pdf.js`, `src/uitwisseling.js` | Exporteren: leesbare PDF en CSV voor een andere app |
| `src/tekstgrootte.js` | Tekstgrootte van de iPhone volgen |
| `src/scherm.js`, `src/code.js`, `src/tekens.js` | Gedeeld gereedschap voor schermen, codevelden, tekeningen |
| `src/schermen/` | Eén bestand per scherm |

Tekst van de gebruikster of uit een back-up gaat altijd door `esc()`. Stijl alleen via `stijl.css`: de beveiliging weigert `style="..."` in HTML.

## Privacyregels (niet van afwijken)

1. **Niets verlaat de telefoon.** Geen verzoeken naar andere adressen: geen statistieken, lettertypen, foutmeldingen of API's van buiten. De Content-Security-Policy in `index.html` dwingt dit af; nooit versoepelen.
2. **Niets leesbaar opslaan.** Alles wat de gebruikster invult of kiest gaat via `src/opslag.js` versleuteld de database in. Dus ook geen datums, keuzes of instellingen in `localStorage` of als los veld. De apps van de eigenaar delen één webadres en kunnen technisch bij elkaars opslag.
3. **Geen persoonlijke gegevens in de repository.** Die is openbaar. Dus geen namen van gezinsleden, echte datums, schermafbeeldingen of back-ups. Testgegevens zijn verzonnen.
4. **Alleen eigen cache aanraken.** Cachenamen beginnen met `cyclus-`; nooit die van de andere apps lezen of opruimen.
5. **Geen medische beloftes.** Voorspellingen heten 'schatting' en zijn niet bedoeld als anticonceptie.

## Werkafspraken

1. **Kleine stappen.** Eén stap is één zichtbaar resultaat om op de telefoon te testen. Volgorde: zie `SPEC.md`.
2. **De eigenaar test zelf.** Geef na elke stap het adres en maximaal drie testhandelingen. Een stap is klaar als hij zegt dat het werkt.
3. **Eerst testen, dan online.** `npm test` en `npm run build` moeten slagen, en bekijk het resultaat in een browser op telefoonformaat, licht en donker.
4. **Data is heilig.** Verandert de vorm van de gegevens, verhoog dan `versie` in `src/gegevens.js`, schrijf een omzetting en test die met oude gegevens.
5. **Gewoon Nederlands**, in de app en in de uitleg. Rustige toon, geen verkleinwoorden of roze clichés.
6. **Spec bijhouden** in dezelfde commit als de wijziging.
7. **Anoniem committen** als `cyclus-app <345948944+wfrd1978@users.noreply.github.com>`, nooit met een werkmailadres.

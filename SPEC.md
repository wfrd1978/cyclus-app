# SPEC — Cyclus

## Doel

Met een paar tikken per dag bijhouden wat zij zelf belangrijk vindt, en zien waar ze in haar cyclus zit.

**Wel:** snel invullen, zelf kiezen wat je bijhoudt, offline, versleuteld.
**Niet:** account, advertenties, premium, meldingen via een server, delen met een partner, medisch advies.
**Mislukt als:** invullen meer dan een halve minuut kost, er iets op het scherm staat dat zij heeft uitgezet, of haar gegevens weg of leesbaar zijn.

## Overwogen manieren

- **Webapp zoals Boeken en Kijkwijzer (gekozen).** Gratis, bekend, vanaf de telefoon te bouwen. Nadeel: deelt één webadres met de andere apps; opgelost met versleuteling.
- **Echte iPhone-app.** Betere afscherming en Face ID, maar vraagt een Mac, een betaald Apple-account en beoordeling door Apple.
- **Webapp met server.** Gegevens op meerdere toestellen, maar dan staan ze niet meer alleen op de telefoon.

## Eerste keer openen

1. **Welkom**: wat de app is. In gewone Safari op de iPhone: eerst uitleg om hem op het beginscherm te zetten, omdat de app daar een eigen opslag heeft.
2. **Kiezen**: een aanvinklijst. Menstruatie staat altijd aan, de rest staat uit. Later aan te passen bij Instellingen; uitzetten verbergt, maar wist niets.
3. **Toegangscode**: minimaal 6 tekens, twee keer invoeren, met de waarschuwing dat niemand de code kan herstellen.

| Groep | Functies |
|---|---|
| Cyclus | Menstruatie (altijd aan), hoeveelheid bloedverlies, vruchtbare dagen |
| Hoe je je voelt | Symptomen, stemming, energie, slaap |
| Lichaam | Temperatuur, gewicht, pil of medicijnen |
| Persoonlijk | Seksuele activiteit, notities |

## Opslag en beveiliging

- Alle gegevens zijn één pakket: `{ versie, functies, dagen }`, versleuteld met AES-GCM (256 bits) en een willekeurige sleutel. Zo verraadt de database ook geen datums of aantallen.
- Die sleutel zit op slot met de toegangscode (PBKDF2-SHA-256, 600.000 rondes). De code zelf wordt nergens bewaard.
- De app gaat op slot bij afsluiten, en na 2 minuten op de achtergrond.
- **Grens:** een code van 6 cijfers is te raden door iemand die een kopie van de versleutelde database heeft. Een langere code met letters is veel sterker; de app zegt dat ook. Ontgrendeld beschermt de code niet tegen kwaadaardige software op hetzelfde webadres of toestel.

## Stappenplan

| Stap | Resultaat om te testen | Status |
|---|---|---|
| 0 | App online en op het beginscherm te zetten | te testen |
| 1 | Eerste keer openen: kiezen wat je bijhoudt, code instellen, ontgrendelen, keuzes aanpassen | te testen |
| 2 | Maandkalender; menstruatie begin en einde vastleggen en corrigeren | |
| 3 | Versleutelde back-up maken en terugzetten. **Vóór die tijd geen echte gegevens invullen** | |
| 4 | Dag invullen: alleen de gekozen functies, met grote tikvlakken | |
| 5 | Schatting van de volgende menstruatie, en van vruchtbare dagen als die aan staan | |
| 6 | Terugblik: eerdere cycli, gemiddelde lengte, patronen | |
| 7 | Klaar voor het gezin: uitleg, neutrale start, controle op toegankelijkheid en veiligheid | |

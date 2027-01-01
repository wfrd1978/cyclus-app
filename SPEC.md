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

1. **Welkom**: wat de app is, met drie ingangen: beginnen, gegevens uit een andere app, of een back-up van Cyclus zelf. Wie van een andere app komt, kiest eerst het bestand (stap 1), dan wat ze bijhoudt, met wat in het bestand zat al aangevinkt (stap 2), en dan een code (stap 3). Pas na stap 3 wordt alles bewaard, meteen versleuteld. In gewone Safari op de iPhone: eerst uitleg om hem op het beginscherm te zetten, omdat de app daar een eigen opslag heeft.
2. **Kiezen**: 'middel', 'uitgebreid' of 'zelf kiezen', met daaronder een aanvinklijst die meeverandert en altijd zelf aan te passen is. Uitgebreid is alles behalve zin in seks en seksuele activiteit. Zonder keuze staat alleen menstruatie aan. Wat uit een andere app komt, blijft aan. Later aan te passen bij Instellingen; uitzetten verbergt, maar wist niets.
3. **Toegangscode**: minimaal 6 tekens, twee keer invoeren, met de waarschuwing dat niemand de code kan herstellen. Of 'Zonder code verder'. Later aan en uit te zetten bij Instellingen; uitzetten vraagt de huidige code.

| Groep | Functies |
|---|---|
| Cyclus | Menstruatie (altijd aan), bloedverlies in vier sterktes en spotting, afscheiding, vruchtbare dagen |
| Hoe je je voelt | Symptomen (ook eigen), stemming, energie, slaap |
| Lichaam | Temperatuur, gewicht, beweging, pil en medicijnen, testen |
| Persoonlijk | Zin in seks, seksuele activiteit, notities |

De lijst is in december 2026 vergeleken met Clue, Flo, drip en Apple Cyclus. Bewust niet: herinneringen (een webapp kan die alleen via een server sturen), koppelingen met horloges, zwangerschapsmodus, delen met een partner, artikelen en een community.

## Invullen

- **Menstruatie: één tik.** De app vult daarna elke dag aan tot de gebruikelijke duur. Eerder gestopt of langer door? Eén tik. De knop past zich aan: 'Vandaag niet meer' als ze net nog ongesteld was, anders 'Vandaag niet'; is ze niet ongesteld, dan start de knop een menstruatie.
- **Snel invullen** staat bovenaan, onder een kleine ring met de uitleg eronder: 'Geen klachten' en haar drie meest gekozen klachten, vier stemmingen, energie, slaap, en tijdens de menstruatie bloedverlies. Alleen wat aan staat. Elk onderdeel heeft een eigen vlak met naam; rust in de opmaak gaat voor alles in één beeld. Wat verder is ingevuld, staat er in één regel onder. 'Meer invullen' toont alle vragen. Staat alleen menstruatie aan, dan staat daar een ingang om te kiezen wat ze nog meer bijhoudt.
- **De rest: één tik per antwoord**, na 'Meer invullen', meteen bewaard. Onderaan staat 'Opslaan', dat bevestigt dat alles bewaard is; wie hem vergeet, verliest niets. De meest gebruikte symptomen staan vooraan.
- **Geen klachten** staat vooraan bij de symptomen en gaat nooit samen met een klacht. Een dag zonder keuze blijft onbekend: de app maakt daar nooit 'geen klachten' van.
- **Gewicht en temperatuur** staan na de eerste keer vast ingevuld met de vorige meting. Die telt pas voor een dag na 'Klopt', plus, min of typen: anders lijkt het of er elke dag is gemeten.
- **Bloedverlies kiezen is ook menstruatie**, behalve spotting: een paar druppels buiten de menstruatie. Dat staat als uitleg onder de keuzes.
- **Eerdere maanden**: in de kalender één tik per menstruatie.

## Overnemen uit een andere app

- Vanaf het welkomstscherm of bij Instellingen: kies het exportbestand (ZIP, CSV, TXT of JSON). Het wordt op de telefoon gelezen en nergens heen gestuurd.
- Heeft de ZIP een wachtwoord, dan vraagt de app erom en pakt hem zelf uit (klassieke versleuteling en AES). Het wachtwoord wordt niet bewaard.
- De app zoekt naar menstruaties en symptomen, laat ze zien en voegt ze pas toe na een tik. Wat al is ingevuld, blijft staan; twee keer overnemen kan geen kwaad.
- Bij twijfel, zoals 03/04/2020 (maart of april?), neemt de app niets over. Voorspellingen tellen niet mee.
- De app leest onder meer de export van 'My Calendar' van SimpleInnovation. Die ZIP bevat `cyclesData`, `dayEntries`, `settings` en `userData`, meestal dubbel: `_device` (toestel) en `_backup`. In `cyclesData` staat een `cycleList` met `cycleStartDate` en `cycleEndDate` (begin en einde van de menstruatie, als 20200428) en `isUserConfirmed`. De app gebruikt de versie met de meeste menstruaties, bij gelijke stand die van het toestel. Onbevestigde menstruaties krijgen een label en zijn uit te zetten.
- In `dayEntries` staat een `entryList` met per dag `entrydatekey`, `flow` (een cijfer) en `symptoms` (tekst). Namen worden vertaald naar de lijst van Cyclus; wat niet voorkomt, wordt een eigen symptoom. Notities en temperatuur stonden niet in de export. `flow` heeft vier niveaus: 1 is licht, 2 gewoon, 3 hevig, 4 heel hevig. Dat is een aanname; de app vult het alvast in en toont per cijfer een paar dagen, zodat het te controleren en te veranderen is. Bij een andere schaal kiest zij zelf. De menstruaties zelf veranderen er niet door.
- `userData` bevat het e-mailadres en wachtwoord van de vorige app leesbaar. De app gebruikt dat niet, toont het niet en raadt aan het exportbestand na afloop te verwijderen.
- Alleen een bestand dat niet wordt herkend, toont zijn opbouw met alle inhoud onleesbaar gemaakt.

## Schattingen

- Cycluslengte is in het begin de middelste waarde van de laatste zes cycli; zonder gegevens 28 dagen, en dat staat erbij. Cycli korter dan 15 of langer dan 60 dagen en uitgesloten cycli tellen niet mee.
- De app toont een periode, geen exacte dag. De marge volgt uit hoe ver eerdere schattingen ernaast zaten (vier van de vijf keer viel het daarbinnen); met weinig cycli uit het verschil tussen de kortste en langste.
- **Leren:** na elke menstruatie rekent de app vier rekenwijzen na op haar eigen cycli en kiest de best passende, als die duidelijk beter is. Terugblik laat zien hoe goed de schattingen waren. Dit helpt vooral bij een cyclus die verschuift; bij een wisselende cyclus wordt vooral de marge eerlijker. Alles gebeurt op de telefoon.
- Eisprong: 14 dagen voor de geschatte menstruatie. Vruchtbaar: van 5 dagen ervoor tot en met 1 dag erna. Alleen zichtbaar als die functie aan staat, altijd met 'geen anticonceptie'.
- De huisarts wordt genoemd als minstens drie van de laatste zes cycli buiten de 21 tot 35 dagen vallen, of als ze meer dan 10 dagen verschillen.

## Opvallende veranderingen

- De app vergelijkt met haar eigen eerdere cycli: langere of kortere cyclus of menstruatie, een langzame verschuiving, uitblijven, heviger bloedverlies, spotting tussendoor, een nieuwe menstruatie binnen 15 dagen na het begin van de vorige menstruatie, en symptomen die vaker voorkomen. Meer dan 8 dagen menstruatie (grens van FIGO) en 90 dagen uitblijven worden altijd genoemd.
- Een nieuw signaal staat op Vandaag tot ze Terugblik opent. Daar blijft het staan zolang het geldt.
- Klachten vergelijkt de app naar verhouding met het aantal ingevulde dagen, zodat vaker invullen niet op vaker klachten lijkt. Ingevuld is elke dag met iets anders dan alleen menstruatie. Een eerdere cyclus met minder dan half zoveel ingevulde dagen telt niet mee.
- Er zijn minstens drie eerdere cycli nodig, en bij klachten twee waarin ze die ook bijhield. Zijn schattingen verborgen, dan zwijgen ook de signalen.
- De toon is rustig: geen diagnose, hooguit een verwijzing naar de huisarts.

## Terugblik

Haar cycli zijn op drie manieren te bekijken, en de app onthoudt haar keuze: een **lijst**, een **grafiek** van de laatste twaalf cycli (tik op een staaf voor details) en een **kalender** met kleine maanden, waarin ze één symptoom of stemming kan uitlichten. In lijst en grafiek kan ze een cyclus laten meetellen of niet.

Onder **Wat je bijhoudt** kiest ze één onderdeel en ziet ze hoe dat samenhangt met haar cyclus, over de laatste twaalf cycli. Alleen wat aan staat en is ingevuld, is te kiezen.

- Keuzes zoals symptomen, stemming, afscheiding, beweging, medicijnen, testen en seks: op welke cyclusdagen, en of het vooral in één fase valt.
- Schalen (energie, slaap, zin in seks): de verdeling per fase. Verschilt een fase minstens een half niveau, met genoeg dagen uit meer dan één cyclus, dan staat dat er in één zin boven. Het gaat om een gemiddelde, en zo staat het er ook.
- Slaap naast dezelfde dag: hoe vaak weinig energie, klachten en losse symptomen voorkomen bij slecht of matig slapen, tegenover goed. Pas vanaf zeven dagen aan beide kanten, en alleen over dagen waarop het andere onderdeel ook is ingevuld. 'Vaker' betekent op minstens een kwart van de dagen meer. Er staat bij dat dit geen oorzaak aanwijst.
- Bloedverlies: de gebruikelijke sterkte per dag van de menstruatie, en spotting apart. Metingen: een lijn en het gemiddelde per fase. Notities: de laatste, met de cyclusdag.
- Fasen: tijdens de menstruatie, de laatste zeven dagen voor de volgende, en alles ertussen. Die week is pas bekend als de volgende menstruatie er is; de app raadt dit niet. Cycli die niet meetellen, doen hier alleen mee voor de menstruatie zelf.

## Exporteren

Vanuit Instellingen en Terugblik. Zij kiest per onderdeel wat erin komt; medicijnen, testen, zin in seks, seksuele activiteit en notities staan eerst uit. Wat ze heeft verborgen, gaat niet mee in het overzicht.

- **Om te lezen**: een opgemaakte PDF over de laatste 6 of 12 cycli of alles, met cijfers, menstruaties, wat opvalt en de inzichten uit Terugblik. De app maakt de PDF zelf, op de telefoon. Letters buiten het West-Europese schrift worden een vraagteken, emoji vallen weg; dat staat er dan bij.
- **Voor een app**: CSV met één regel per dag. Voor **drip** precies in de vorm van gegevensmodel 4 (broncode, december 2026); een onbekende kolom weigert daar het hele bestand. Spotting en afscheiding tellen in drip niet mee voor berekeningen, omdat Cyclus daar niet precies genoeg naar vraagt. Wat drip niet kent, komt in de notitie. Daarnaast een algemene vorm, die Cyclus zelf ook weer kan inlezen.
- Nog niet getest in de echte app drip.

## Ontwerp

Weinig tekst: hooguit een of twee korte zinnen per plek, en niets wat een kop of knop al zegt. Altijd blijven staan: dat het schattingen zijn en geen anticonceptie, wanneer de huisarts in beeld komt, dat niemand een code kan herstellen, dat een export leesbaar is en dat terugzetten of wissen gegevens vervangt.

Alles bestaat uit cirkels: de ring met één stip per dag van de cyclus, de gezichten, de maan voor slaap, de groeiende stip voor bloedverlies. De kleur van het grote vlak vertelt waar je zit: rood is menstruatie, groen vruchtbaar, amber bijna, aubergine rust. Licht en donker volgen de telefoon. De tekstgrootte volgt de iPhone, van 90 tot 200 procent; bij grote letters komen er minder kolommen. Op telefoons smaller dan 360 punten zijn kalenderdagen minstens 44 punten breed.

## Opslag en beveiliging

- Alle gegevens zijn één pakket, versleuteld met AES-GCM (256 bits) en een willekeurige sleutel. De lengte wordt in blokken aangevuld. Zo verraadt de database geen datums, en hooguit ongeveer hoeveel er is ingevuld.
- Die sleutel zit op slot met de toegangscode (PBKDF2-SHA-256, 600.000 rondes). De code zelf wordt nergens bewaard. Bij een andere code krijgen de gegevens ook een nieuwe sleutel, zodat een oude back-up met de oude code niets nieuws opent. Face ID moet daarna opnieuw aan.
- Zonder toegangscode zit de sleutel op slot met een tweede sleutel die de browser op het toestel bewaart en niet als tekst afgeeft. De database blijft onleesbaar, maar de app opent meteen: alleen het slot van de telefoon beschermt dan. Ook een andere app op hetzelfde webadres zou de gegevens technisch kunnen openen. Face ID vervalt; een back-up krijgt een eigen code en een eigen sleutel.
- Optioneel een tweede slot voor Face ID of vingerafdruk (WebAuthn PRF). De telefoon bewaart daarvoor een passkey met de naam 'Cyclus', zonder gegevens; bij Apple kan die via iCloud-sleutelhanger meegaan naar andere eigen apparaten.
- Met een code gaat de app op slot bij afsluiten, en na 2 minuten op de achtergrond. Legt de telefoon de app stil, dan gebeurt dat bij terugkomst. Op de achtergrond is de inhoud verborgen.
- Is Cyclus in twee vensters open, dan overschrijft het ene nooit wat het andere bewaarde; het leest dan eerst opnieuw in.
- De back-up is hetzelfde versleutelde pakket als bestand, te openen met de code van dat moment. Terugzetten vervangt pas iets als de code klopt en alle datums en waarden van de juiste soort zijn.
- Exporteren is de enige manier waarop leesbare gegevens de app verlaten, en alleen als zij dat zelf doet. Het scherm zegt dat er geen slot op zit.
- **Grens:** een code van 6 cijfers is te raden door iemand die een kopie van de versleutelde database of back-up heeft. Een paar woorden is veel sterker; de app zegt dat ook. De code beschermt niet tegen kwaadaardige software op het toestel of op hetzelfde webadres. Alle apps van de eigenaar staan op één adres: een lek in een andere app zou Cyclus kunnen aanpassen, ook als die dicht is, en zo de code opvangen. Alleen een eigen webadres neemt dat weg.

## Stappenplan

| Stap | Resultaat | Status |
|---|---|---|
| 1 | Inrichten, invullen, kalender, schattingen, terugblik, back-up, Face ID | online, te testen op een echte iPhone |
| 2 | Gegevens overnemen uit de vorige app | menstruaties, symptomen en bloedverlies online; ZIP met wachtwoord werkt |
| 3 | Verbeteren na een week gebruik | |
| 4 | Klaar voor meer gebruiksters | |
| 5 | Exporteren (PDF en andere app), keuze middel of uitgebreid, tekstgrootte van de iPhone, smalle telefoons | online, te testen op een echte iPhone |
| Later | Eigen webadres, los van de andere apps van de eigenaar (bijvoorbeeld via Cloudflare Pages). Eerst een back-up maken: de gegevens verhuizen niet vanzelf mee | wacht op de eigenaar |
| Later | Code afschermen: opslagplaats op privé. Pas na de verhuizing, anders gaat de app offline | wacht op de eigenaar |

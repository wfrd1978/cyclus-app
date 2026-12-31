// Instellingen: wat je bijhoudt, schattingen, back-up en beveiliging.
import { deelBestand, maakBackup } from '../backup.js';
import { bezwaarTegenCode, codeFormulier, codeVeld, naamVeld, nieuweCodeVelden } from '../code.js';
import { schrijf } from '../datum.js';
import { ALLE_FUNCTIES, kiesFuncties, verbergEigen } from '../gegevens.js';
import { kanGezicht } from '../gezicht.js';
import * as opslag from '../opslag.js';
import { app, bij, esc, meld, naar, schakel, staat, terugknop, toon, waarde, wijzig } from '../scherm.js';
import { aangevinkt, keuzelijst } from './begin.js';
import { importeren } from './importeren.js';

export async function instellingen() {
  const g = staat.gegevens;
  const [gezicht, kan] = await Promise.all([opslag.gezichtSlot(), kanGezicht()]);
  toon(`
    <section class="scherm">
      ${terugknop}
      <h1 tabindex="-1">Instellingen</h1>
      <h2>Wat je bijhoudt</h2>
      <p class="inleiding">${ALLE_FUNCTIES.filter((f) => g.functies.includes(f.id)).map((f) => f.naam).join(', ')}.</p>
      <button class="knop stil" id="keuzes">Aanpassen</button>
      <h2>Schattingen</h2>
      <div class="lijst">${schakel('pauze', 'Schattingen verbergen', 'Bijvoorbeeld bij zwangerschap, borstvoeding of hormonale anticonceptie', g.pauze)}</div>
      <h2>Back-up</h2>
      <p class="inleiding">Eén versleuteld bestand, alleen te openen met je code. Kies ‘Bewaar in Bestanden’. ${g.backup ? `Laatste back-up: ${schrijf(g.backup, { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'Je hebt nog geen back-up.'}</p>
      <button class="knop" id="backup">Back-up maken</button>
      <button class="knop stil" id="terugzetten">Back-up terugzetten</button>
      <h2>Vorige app</h2>
      <p class="inleiding">Neem je menstruaties over uit het exportbestand van een andere app.</p>
      <button class="knop stil" id="importeren">Gegevens overnemen</button>
      <h2>Beveiliging</h2>
      ${kan || gezicht ? `<div class="lijst">${schakel('gezicht', 'Face ID of vingerafdruk', 'Je code blijft ook werken', Boolean(gezicht))}</div>` : ''}
      <button class="knop stil" id="opslot">Nu op slot</button>
      <button class="knop stil" id="code">Code wijzigen</button>
      <button class="knop stil gevaar" id="wis">Alles wissen</button>
      <p class="versie">Versie van ${__VERSIE__}</p>
    </section>`);
  bij('#terug', 'click', () => naar('dag'));
  bij('#keuzes', 'click', keuzes);
  bij('[value="pauze"]', 'change', (e) => wijzig({ ...staat.gegevens, pauze: e.target.checked }));
  bij('[value="gezicht"]', 'change', async (e) => {
    if (!e.target.checked) await opslag.gezichtUit();
    else if (!(await naar('gezichtAanzetten'))) e.target.checked = false;
  });
  bij('#backup', 'click', async () => {
    const vorige = staat.gegevens;
    // De datum gaat mee in het bestand, zodat ook een teruggezette back-up weet hoe oud hij is.
    wijzig({ ...vorige, backup: staat.nu });
    const gelukt = await deelBestand(await maakBackup(), `cyclus-backup-${staat.nu}.json`).catch(() => false);
    if (!gelukt) return wijzig({ ...staat.gegevens, backup: vorige.backup });
    instellingen();
    meld('Je back-up is gemaakt.');
  });
  bij('#terugzetten', 'click', () => naar('terugzetten', instellingen));
  bij('#importeren', 'click', () => importeren(instellingen));
  bij('#opslot', 'click', () => naar('slot'));
  bij('#code', 'click', codeWijzigen);
  bij('#wis', 'click', () => naar('wissen', 'Alles wat je hebt ingevuld en gekozen verdwijnt van deze telefoon. Dit kun je niet terugdraaien.', instellingen));
}

function keuzes() {
  const g = staat.gegevens;
  const eigen = ALLE_FUNCTIES.flatMap((f) => (g.eigen[f.id] ?? []).filter((e) => !e.weg).map((e) => ({ ...e, functie: f })));
  toon(`
    <section class="scherm">
      ${terugknop}
      <h1 tabindex="-1">Wat wil je bijhouden?</h1>
      <p class="inleiding">Zet je iets uit, dan verdwijnt het uit beeld. Wat je al invulde, blijft bewaard.</p>
      ${keuzelijst(g.functies)}
      ${eigen.length ? `<h2>Zelf toegevoegd</h2><div class="lijst">${eigen.map((e) => `<div class="keuze"><span><b>${esc(e.naam)}</b><small>${e.functie.naam}</small></span><button class="tekstknop" data-weg="${esc(e.id)}" data-functie="${e.functie.id}" aria-label="${esc(e.naam)} verwijderen">Verwijder</button></div>`).join('')}</div>` : ''}
    </section>`);
  bij('#terug', 'click', instellingen);
  app.querySelectorAll('fieldset input').forEach((vak) => vak.addEventListener('change', () => wijzig(kiesFuncties(staat.gegevens, aangevinkt()))));
  app.querySelectorAll('[data-weg]').forEach((knop) =>
    knop.addEventListener('click', () => {
      wijzig(verbergEigen(staat.gegevens, knop.dataset.functie, knop.dataset.weg));
      knop.closest('.keuze').remove();
    })
  );
}

function codeWijzigen() {
  toon(`
    <form class="scherm">
      ${terugknop}
      <h1 tabindex="-1">Code wijzigen</h1>
      <p class="inleiding">Eerder gemaakte back-ups houden de oude code.</p>
      ${naamVeld}
      ${codeVeld('oud', 'Huidige code', 'current-password')}
      ${nieuweCodeVelden('Nieuwe code')}
      <p class="fout" role="alert"></p>
      <button type="submit" class="knop">Code wijzigen</button>
    </form>`);
  bij('#terug', 'click', instellingen);
  codeFormulier(async () => {
    const bezwaar = bezwaarTegenCode();
    if (bezwaar) return bezwaar;
    await opslag.nieuweCode(waarde('oud'), waarde('code'));
    await instellingen();
    meld('Je code is gewijzigd.');
  });
}

// Instellingen: wat je bijhoudt, schattingen, back-up en beveiliging.
import { deelBestand, maakBackup } from '../backup.js';
import { bezwaarTegenCode, codeFormulier, codeVeld, MIN_CODE, naamVeld, nieuweCodeVelden } from '../code.js';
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
      <p class="inleiding">Eén versleuteld bestand, alleen te openen met ${staat.metCode ? 'je code' : 'een code die je erbij kiest'}. Kies ‘Bewaar in Bestanden’. ${g.backup ? `Laatste back-up: ${schrijf(g.backup, { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'Je hebt nog geen back-up.'}</p>
      <button class="knop" id="backup">Back-up maken</button>
      <button class="knop stil" id="terugzetten">Back-up terugzetten</button>
      <h2>Exporteren</h2>
      <p class="inleiding">Een leesbaar overzicht als PDF, of een bestand voor een andere app.</p>
      <button class="knop stil" id="exporteren">Exporteren</button>
      <h2>Uit een andere app</h2>
      <p class="inleiding">Neem je menstruaties en symptomen over uit het exportbestand van een andere app.</p>
      <button class="knop stil" id="importeren">Gegevens overnemen</button>
      <h2>Beveiliging</h2>
      <div class="lijst">
        ${schakel('code', 'Toegangscode', 'Vragen bij het openen van de app', staat.metCode)}
        ${staat.metCode && (kan || gezicht) ? schakel('gezicht', 'Face ID of vingerafdruk', 'Je code blijft ook werken', Boolean(gezicht)) : ''}
      </div>
      ${staat.metCode ? '<button class="knop stil" id="opslot">Nu op slot</button><button class="knop stil" id="code">Code wijzigen</button>' : ''}
      <button class="knop stil gevaar" id="wis">Alles wissen</button>
      <p class="versie">Versie van ${__VERSIE__}</p>
    </section>`);
  bij('#terug', 'click', () => naar('dag'));
  bij('#keuzes', 'click', () => keuzes());
  bij('[value="pauze"]', 'change', (e) => wijzig({ ...staat.gegevens, pauze: e.target.checked }));
  bij('[value="code"]', 'change', (e) => (e.target.checked ? codeAanzetten() : codeUitzetten()));
  bij('[value="gezicht"]', 'change', async (e) => {
    if (!e.target.checked) await opslag.gezichtUit();
    else if (!(await naar('gezichtAanzetten'))) e.target.checked = false;
  });
  bij('#backup', 'click', () => (staat.metCode ? backup().catch(() => meld('De back-up lukte niet. Probeer het nog eens.')) : backupMetCode()));
  bij('#terugzetten', 'click', () => naar('terugzetten', instellingen));
  bij('#importeren', 'click', () => importeren(instellingen));
  bij('#exporteren', 'click', () => naar('exporteren', instellingen));
  bij('#opslot', 'click', () => naar('slot'));
  bij('#code', 'click', codeWijzigen);
  bij('#wis', 'click', () => naar('wissen', 'Alles wat je hebt ingevuld en gekozen verdwijnt van deze telefoon. Dit kun je niet terugdraaien.', instellingen));
}

export function keuzes(terug = instellingen) {
  const g = staat.gegevens;
  const eigen = ALLE_FUNCTIES.flatMap((f) => (g.eigen[f.id] ?? []).filter((e) => !e.weg).map((e) => ({ ...e, functie: f })));
  toon(`
    <section class="scherm">
      ${terugknop}
      <h1 tabindex="-1">Wat wil je bijhouden?</h1>
      <p class="inleiding">Zet je iets uit, dan verdwijnt het uit beeld. Wat je al invulde, blijft bewaard.</p>
      ${keuzelijst(g.functies)}
      ${eigen.length ? `<h2>Zelf toegevoegd</h2><div class="lijst">${eigen.map((e) => `<div class="keuze"><span><b>${esc(e.naam)}</b><small>${e.functie.naam}</small></span><button class="tekstknop" data-weg="${esc(e.id)}" data-functie="${e.functie.id}" aria-label="${esc(e.naam)} verbergen">Verberg</button></div>`).join('')}</div>` : ''}
    </section>`);
  bij('#terug', 'click', terug);
  app.querySelectorAll('fieldset input').forEach((vak) => vak.addEventListener('change', () => wijzig(kiesFuncties(staat.gegevens, aangevinkt()))));
  app.querySelectorAll('[data-weg]').forEach((knop) =>
    knop.addEventListener('click', () => {
      wijzig(verbergEigen(staat.gegevens, knop.dataset.functie, knop.dataset.weg));
      knop.closest('.keuze').remove();
      app.querySelector('h1').focus({ preventScroll: true });
      meld('Verborgen. Voeg je het later weer toe, dan staat alles er nog.');
    })
  );
}

async function backup(eigenCode) {
  const vorige = staat.gegevens;
  // De datum gaat mee in het bestand, zodat ook een teruggezette back-up weet hoe oud hij is.
  const metDatum = { ...vorige, backup: staat.nu };
  wijzig(metDatum);
  // Lukt bewaren niet, dan zou er een oude versie in het bestand komen.
  await opslag.bewaar(metDatum);
  const gelukt = await deelBestand(await maakBackup(eigenCode), `cyclus-backup-${staat.nu}.json`).catch(() => false);
  if (!staat.gegevens) return; // Intussen op slot gegaan.
  if (!gelukt) return wijzig({ ...staat.gegevens, backup: vorige.backup });
  await instellingen();
  meld('Je back-up is gemaakt.');
}

// Eén scherm voor alles met een code: 'oud' vraagt de huidige, 'nieuw' is het label van een nieuwe.
function codeScherm({ titel, uitleg, knop, oud, nieuw, doe }) {
  toon(`
    <form class="scherm">
      ${terugknop}
      <h1 tabindex="-1">${titel}</h1>
      <p class="inleiding">${uitleg}</p>
      ${naamVeld}
      ${oud ? codeVeld('oud', 'Huidige code', 'current-password') : ''}
      ${nieuw ? nieuweCodeVelden(nieuw) : ''}
      <p class="fout" role="alert"></p>
      <button type="submit" class="knop">${knop}</button>
    </form>`);
  bij('#terug', 'click', instellingen);
  codeFormulier(async () => (nieuw && bezwaarTegenCode()) || doe(oud && waarde('oud'), nieuw ? waarde('code') : null));
}

const slotWijzigen = (melding) => async (oud, nieuw) => {
  await opslag.nieuweCode(oud, nieuw);
  staat.metCode = nieuw !== null;
  await instellingen();
  meld(melding);
};

const codeAanzetten = () =>
  codeScherm({
    titel: 'Toegangscode instellen',
    uitleg: `Minimaal ${MIN_CODE} tekens; een paar woorden is het veiligst. Niemand kan de code voor je herstellen, dus bewaar hem goed.`,
    knop: 'Code instellen',
    nieuw: 'Toegangscode',
    doe: slotWijzigen('Je code is ingesteld.'),
  });

const codeUitzetten = () =>
  codeScherm({
    titel: 'Toegangscode uitzetten',
    uitleg: 'De app opent dan meteen, ook zonder Face ID. Wie je ontgrendelde telefoon in handen heeft, kan meelezen. Eerder gemaakte back-ups houden hun code.',
    knop: 'Code uitzetten',
    oud: true,
    doe: slotWijzigen('Je code staat uit.'),
  });

const codeWijzigen = () =>
  codeScherm({
    titel: 'Code wijzigen',
    uitleg: 'Je gegevens krijgen ook een nieuw slot. Face ID of vingerafdruk zet je daarna opnieuw aan. Eerder gemaakte back-ups houden de oude code; verwijder ze als iemand die code kent.',
    knop: 'Code wijzigen',
    oud: true,
    nieuw: 'Nieuwe code',
    doe: slotWijzigen('Je code is gewijzigd.'),
  });

const backupMetCode = () =>
  codeScherm({
    titel: 'Een code voor je back-up',
    uitleg: 'Het bestand gaat van je telefoon af, dus dat zit wel op slot. Zonder deze code is de back-up niet te openen.',
    knop: 'Back-up maken',
    nieuw: 'Code van de back-up',
    doe: (_, code) => backup(code),
  });

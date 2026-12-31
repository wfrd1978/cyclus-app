import '@fontsource-variable/figtree/wght.css';
import './stijl.css';
import { ALLE_FUNCTIES, GROEPEN, kiesFuncties, nieuweGegevens, staatAan } from './gegevens.js';
import { FouteCode } from './kluis.js';
import * as opslag from './opslag.js';
import { ring } from './ring.js';

const app = document.getElementById('app');
const MIN_CODE = 6;
const OP_SLOT_NA = 2 * 60 * 1000;

let gegevens = null; // Alleen gevuld als de app van het slot is.
let gekozen = []; // De keuzes tijdens het inrichten.

function toon(html) {
  app.innerHTML = html;
  scrollTo(0, 0);
  // Voorleessoftware laten weten dat er een nieuw scherm is.
  app.querySelector('h1')?.focus();
}

const bij = (plek, soort, doe) => app.querySelector(plek)?.addEventListener(soort, doe);

function meld(tekst) {
  const melding = document.getElementById('melding');
  melding.textContent = tekst;
  clearTimeout(meld.klok);
  meld.klok = setTimeout(() => (melding.textContent = ''), 3500);
}

// ---------- Eerste keer ----------

function welkom() {
  const opBeginscherm = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const iphone = /iPhone|iPad/.test(navigator.userAgent);
  toon(`
    <section class="scherm welkom">
      ${ring('<p class="woordmerk">Cyclus</p>')}
      <h1 tabindex="-1">Van jou, en van niemand anders</h1>
      <p class="inleiding">Houd bij wat jij belangrijk vindt. Alles blijft versleuteld op deze telefoon. Geen account, geen advertenties.</p>
      ${
        iphone && !opBeginscherm
          ? `<div class="kader">
              <h2>Zet de app eerst op je beginscherm</h2>
              <p>Tik in Safari op de deelknop en kies ‘Zet op beginscherm’. Open Cyclus daarna vanaf je beginscherm. Wat je hier in Safari invult, gaat niet mee.</p>
            </div>
            <button class="knop stil" id="verder">Toch hier verdergaan</button>`
          : '<button class="knop" id="verder">Beginnen</button>'
      }
    </section>`);
  bij('#verder', 'click', kiezen);
}

function keuzelijst(aan) {
  return GROEPEN.map(
    (groep) => `
      <fieldset>
        <legend>${groep.naam}</legend>
        ${groep.functies
          .map(
            (f) => `
          <label class="keuze">
            <span><b>${f.naam}</b><small>${f.uitleg}</small></span>
            <input type="checkbox" value="${f.id}" ${f.altijd || aan.includes(f.id) ? 'checked' : ''} ${f.altijd ? 'disabled' : ''} />
          </label>`
          )
          .join('')}
      </fieldset>`
  ).join('');
}

const aangevinkt = () => [...app.querySelectorAll('.keuze input:checked')].map((vak) => vak.value);

function kiezen() {
  toon(`
    <form class="scherm">
      <p class="stap">Stap 1 van 2</p>
      <h1 tabindex="-1">Wat wil je bijhouden?</h1>
      <p class="inleiding">Wat je niet aanvinkt, zie je nergens terug. Je kunt dit later altijd aanpassen.</p>
      ${keuzelijst(gekozen)}
      <div class="onderaan"><button class="knop">Verder</button></div>
    </form>`);
  bij('form', 'submit', (e) => {
    e.preventDefault();
    gekozen = aangevinkt();
    codeKiezen();
  });
}

const codeVeld = (id, label, soort) => `
  <label class="veld" for="${id}">${label}</label>
  <input id="${id}" type="password" autocomplete="${soort}" autocapitalize="off" autocorrect="off" spellcheck="false" required />`;

// Een vaste naam erbij, zodat de iPhone de code kan bewaren bij Wachtwoorden.
const naamVeld = '<input class="weg" type="text" name="username" autocomplete="username" value="Cyclus" readonly tabindex="-1" aria-hidden="true" />';

function controleer(code, nogEens) {
  if (code.length < MIN_CODE) return `Kies een code van minimaal ${MIN_CODE} tekens.`;
  if (code !== nogEens) return 'De twee codes zijn niet hetzelfde.';
  return '';
}

// Formulier met een code: toont fouten bij het veld en voorkomt dubbel tikken.
function codeFormulier(doe) {
  const fout = app.querySelector('.fout');
  const knop = app.querySelector('form .knop');
  bij('form', 'submit', async (e) => {
    e.preventDefault();
    if (knop.disabled) return;
    knop.disabled = true;
    fout.textContent = '';
    try {
      const bezwaar = await doe();
      if (bezwaar) fout.textContent = bezwaar;
    } catch (probleem) {
      fout.textContent = probleem instanceof FouteCode ? probleem.message : 'Dat lukte niet. Sluit de app, open hem opnieuw en probeer het nog eens.';
      app.querySelector('input:not(.weg)')?.select();
    } finally {
      knop.disabled = false;
    }
  });
}

const waarde = (id) => app.querySelector(`#${id}`).value;

function codeKiezen() {
  toon(`
    <form class="scherm">
      <button type="button" class="terug" id="terug">Terug</button>
      <p class="stap">Stap 2 van 2</p>
      <h1 tabindex="-1">Kies je toegangscode</h1>
      <p class="inleiding">Hiermee gaat de app open. Minimaal ${MIN_CODE} tekens; een paar woorden achter elkaar is veel veiliger dan alleen cijfers.</p>
      ${naamVeld}
      ${codeVeld('code', 'Toegangscode', 'new-password')}
      ${codeVeld('nogeens', 'Nog een keer', 'new-password')}
      <p class="fout" role="alert"></p>
      <div class="kader"><h2>Bewaar je code goed</h2><p>Niemand kan hem voor je herstellen. Vergeet je de code, dan zijn je gegevens niet meer te openen.</p></div>
      <div class="onderaan"><button class="knop">Code instellen</button></div>
    </form>`);
  bij('#terug', 'click', kiezen);
  codeFormulier(async () => {
    const bezwaar = controleer(waarde('code'), waarde('nogeens'));
    if (bezwaar) return bezwaar;
    const nieuw = nieuweGegevens(gekozen);
    await opslag.richtIn(waarde('code'), nieuw);
    gegevens = nieuw;
    // Vraagt de telefoon om de gegevens niet op te ruimen bij weinig ruimte.
    navigator.storage?.persist?.().catch(() => {});
    vandaag();
  });
}

// ---------- Slot ----------

function slot() {
  gegevens = null;
  opslag.vergrendel();
  toon(`
    <form class="scherm slot">
      ${ring('<p class="woordmerk">Cyclus</p>')}
      <h1 class="weg" tabindex="-1">Cyclus is op slot</h1>
      ${naamVeld}
      ${codeVeld('code', 'Toegangscode', 'current-password')}
      <p class="fout" role="alert"></p>
      <button class="knop">Openen</button>
      <button type="button" class="tekstknop" id="vergeten">Code vergeten</button>
    </form>`);
  bij('#vergeten', 'click', () => wissen('Zonder je code zijn je gegevens niet te openen. Je kunt alleen alles wissen en opnieuw beginnen.', slot));
  codeFormulier(async () => {
    gegevens = await opslag.ontgrendel(waarde('code'));
    vandaag();
  });
}

let verborgenSinds = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) verborgenSinds = Date.now();
  else if (gegevens && Date.now() - verborgenSinds > OP_SLOT_NA) slot();
});

// ---------- Van het slot ----------

function vandaag() {
  const datum = new Date().toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
  const aan = ALLE_FUNCTIES.filter((f) => staatAan(gegevens, f.id));
  toon(`
    <section class="scherm">
      <header class="kop">
        <h1 tabindex="-1">${datum}</h1>
        <button class="tekstknop" id="instellingen">Instellingen</button>
      </header>
      ${ring('<p class="ring-tekst">Nog niets<br />ingevuld</p>', 0)}
      <h2>Dit houd je bij</h2>
      <ul class="gekozen">${aan.map((f) => `<li>${f.naam}</li>`).join('')}</ul>
      <p class="kader">De kalender en het invullen komen in de volgende stappen. Vul nog geen echte gegevens in.</p>
    </section>`);
  bij('#instellingen', 'click', instellingen);
}

function instellingen() {
  toon(`
    <section class="scherm">
      <button class="terug" id="terug">Terug</button>
      <h1 tabindex="-1">Instellingen</h1>
      <p class="inleiding">Zet aan wat je wilt bijhouden. Zet je iets uit, dan verdwijnt het uit beeld, maar blijft wat je invulde bewaard.</p>
      ${keuzelijst(gegevens.functies)}
      <h2>Beveiliging</h2>
      <button class="knop stil" id="opslot">Nu op slot</button>
      <button class="knop stil" id="code">Code wijzigen</button>
      <button class="knop stil gevaar" id="wis">Alles wissen</button>
      <p class="versie">Versie van ${__VERSIE__}</p>
    </section>`);
  bij('#terug', 'click', vandaag);
  bij('#opslot', 'click', slot);
  bij('#code', 'click', codeWijzigen);
  bij('#wis', 'click', () => wissen('Alles wat je hebt ingevuld en gekozen verdwijnt van deze telefoon. Dit kun je niet terugdraaien.', instellingen));
  app.querySelectorAll('.keuze input').forEach((vak) =>
    vak.addEventListener('change', async () => {
      gegevens = kiesFuncties(gegevens, aangevinkt());
      try {
        await opslag.bewaar(gegevens);
      } catch {
        meld('Bewaren lukte niet. Probeer het nog eens.');
      }
    })
  );
}

function codeWijzigen() {
  toon(`
    <form class="scherm">
      <button type="button" class="terug" id="terug">Terug</button>
      <h1 tabindex="-1">Code wijzigen</h1>
      ${naamVeld}
      ${codeVeld('oud', 'Huidige code', 'current-password')}
      ${codeVeld('code', 'Nieuwe code', 'new-password')}
      ${codeVeld('nogeens', 'Nieuwe code nog een keer', 'new-password')}
      <p class="fout" role="alert"></p>
      <button class="knop">Code wijzigen</button>
    </form>`);
  bij('#terug', 'click', instellingen);
  codeFormulier(async () => {
    const bezwaar = controleer(waarde('code'), waarde('nogeens'));
    if (bezwaar) return bezwaar;
    await opslag.nieuweCode(waarde('oud'), waarde('code'));
    instellingen();
    meld('Je code is gewijzigd.');
  });
}

function wissen(uitleg, terug) {
  toon(`
    <section class="scherm">
      <button class="terug" id="terug">Terug</button>
      <h1 tabindex="-1">Alles wissen?</h1>
      <p class="inleiding">${uitleg}</p>
      <label class="keuze"><span><b>Ik weet het zeker</b></span><input type="checkbox" id="zeker" /></label>
      <button class="knop gevaar" id="wis" disabled>Alles wissen</button>
    </section>`);
  bij('#terug', 'click', terug);
  bij('#zeker', 'change', (e) => (app.querySelector('#wis').disabled = !e.target.checked));
  bij('#wis', 'click', async () => {
    await opslag.wisAlles();
    gegevens = null;
    gekozen = [];
    welkom();
    meld('Alles is gewist.');
  });
}

// ---------- Nieuwe versie ----------

async function versiesVolgen() {
  if (!import.meta.env.PROD || !navigator.serviceWorker) return;
  const eersteKeer = !navigator.serviceWorker.controller;
  const balk = document.getElementById('nieuw');
  const registratie = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  const kijk = () => (balk.hidden = eersteKeer || !registratie.waiting);
  kijk();
  registratie.addEventListener('updatefound', () => registratie.installing?.addEventListener('statechange', kijk));
  document.addEventListener('visibilitychange', () => !document.hidden && registratie.update().catch(() => {}));
  balk.querySelector('button').addEventListener('click', () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
    registratie.waiting?.postMessage('nu');
  });
}

versiesVolgen().catch(() => {});

opslag
  .isIngericht()
  .then((klaar) => (klaar ? slot() : welkom()))
  .catch(() =>
    toon(`<section class="scherm"><h1 tabindex="-1">De app kan niet bij de opslag</h1><p class="inleiding">Gebruik je een privévenster? Open Cyclus dan vanaf je beginscherm.</p></section>`)
  );

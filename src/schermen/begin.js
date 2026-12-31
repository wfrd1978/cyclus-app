// De eerste keer: welkom, kiezen wat je bijhoudt, een code instellen, of een back-up terugzetten.
import { leesBackup } from '../backup.js';
import { bezwaarTegenCode, codeFormulier, codeVeld, MIN_CODE, naamVeld, nieuweCodeVelden } from '../code.js';
import { GROEPEN, kiesFuncties, nieuweGegevens, PAKKETTEN } from '../gegevens.js';
import { kanGezicht } from '../gezicht.js';
import * as opslag from '../opslag.js';
import { app, bij, meld, naar, schakel, staat, terugknop, toon, waarde } from '../scherm.js';
import { merk } from '../tekens.js';
import { importeren } from './importeren.js';

let gekozen = [];
let pakket = 'zelf';
let overgenomen = null; // Gegevens uit een andere app. Ze worden pas bewaard als de app is ingericht.

export function welkom() {
  gekozen = [];
  pakket = 'zelf';
  overgenomen = null;
  const opBeginscherm = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const eerstInstalleren = /iPhone|iPad/.test(navigator.userAgent) && !opBeginscherm;
  toon(`
    <section class="scherm welkom">
      ${merk()}
      <h1 tabindex="-1">Van jou, en van niemand anders</h1>
      <p class="inleiding">Houd bij wat jij belangrijk vindt. Alles blijft versleuteld op deze telefoon. Geen account, geen advertenties.</p>
      ${
        eerstInstalleren
          ? `<div class="kader">
              <h2>Zet de app eerst op je beginscherm</h2>
              <p>Tik in Safari op de deelknop en kies ‘Zet op beginscherm’. Open Cyclus daarna vanaf je beginscherm. Wat je hier in Safari invult, gaat niet mee.</p>
            </div>`
          : ''
      }
      <button class="knop ${eerstInstalleren ? 'stil' : ''}" id="verder">${eerstInstalleren ? 'Toch hier verdergaan' : 'Beginnen'}</button>
      <h2>Heb je al gegevens?</h2>
      <button class="knop stil" id="overnemen">Uit een andere app<small>Begin met je exportbestand</small></button>
      <button class="knop stil" id="terugzetten">Uit Cyclus zelf<small>Zet een eerdere back-up terug</small></button>
    </section>`);
  bij('#verder', 'click', kiezen);
  bij('#overnemen', 'click', () => {
    importeren(welkom, (gegevens) => {
      overgenomen = gegevens;
      gekozen = gegevens?.functies ?? [];
      kiezen();
    });
  });
  bij('#terugzetten', 'click', () => terugzetten(welkom));
}

export const keuzelijst = (aan) =>
  GROEPEN.map((groep) => `<fieldset><legend>${groep.naam}</legend>${groep.functies.map((f) => schakel(f.id, f.naam, f.uitleg, f.altijd || aan.includes(f.id), f.altijd)).join('')}</fieldset>`).join('');

export const aangevinkt = () => [...app.querySelectorAll('fieldset input:checked')].map((vak) => vak.value);

function kiezen() {
  toon(`
    <form class="scherm">
      ${terugknop}
      <p class="stap">${overgenomen ? 'Stap 2 van 3' : 'Stap 1 van 2'}</p>
      <h1 tabindex="-1">Wat wil je bijhouden?</h1>
      <p class="inleiding">${overgenomen ? 'Wat in je vorige app stond, is al aangevinkt. ' : ''}Wat je niet aanvinkt, zie je nergens terug. Je kunt dit later altijd aanpassen.</p>
      <div class="lijst" role="radiogroup" aria-label="Hoeveel je wilt bijhouden">${Object.entries(PAKKETTEN).map(([id, p]) => `<label class="keuze"><span><b>${p.naam}</b><small>${p.uitleg}</small></span><input type="radio" name="pakket" value="${id}" ${id === pakket ? 'checked' : ''} /></label>`).join('')}</div>
      <h2>Dit houd je bij</h2>
      ${keuzelijst(gekozen)}
      <div class="onderaan"><button type="submit" class="knop">Verder</button></div>
    </form>`);
  bij('#terug', 'click', welkom);
  const vakken = [...app.querySelectorAll('fieldset input:not(:disabled)')];
  app.querySelectorAll('[name="pakket"]').forEach((knop) =>
    knop.addEventListener('change', () => {
      pakket = knop.value;
      if (pakket === 'zelf') return;
      // Wat ze uit een andere app meeneemt, blijft altijd aan.
      const aan = [...PAKKETTEN[pakket].ids, ...(overgenomen?.functies ?? [])];
      for (const vak of vakken) vak.checked = aan.includes(vak.value);
      meld(`Er staan ${aangevinkt().length} onderdelen aan.`);
    })
  );
  // Past ze zelf iets aan, dan is het haar eigen keuze.
  vakken.forEach((vak) =>
    vak.addEventListener('change', () => {
      pakket = 'zelf';
      app.querySelector('[value="zelf"]').checked = true;
    })
  );
  bij('form', 'submit', (e) => {
    e.preventDefault();
    gekozen = aangevinkt();
    codeKiezen();
  });
}

function codeKiezen() {
  toon(`
    <form class="scherm">
      ${terugknop}
      <p class="stap">${overgenomen ? 'Stap 3 van 3' : 'Stap 2 van 2'}</p>
      <h1 tabindex="-1">Kies je toegangscode</h1>
      <p class="inleiding">Hiermee gaat de app open. Minimaal ${MIN_CODE} tekens; een paar woorden achter elkaar is veel veiliger dan alleen cijfers.</p>
      ${naamVeld}
      ${nieuweCodeVelden('Toegangscode')}
      <p class="fout" role="alert"></p>
      <div class="kader"><h2>Bewaar je code goed</h2><p>Niemand kan hem voor je herstellen. Vergeet je de code, dan zijn je gegevens niet meer te openen.</p></div>
      <div class="onderaan"><button type="submit" class="knop">Code instellen</button></div>
      <h2>Liever geen code?</h2>
      <p class="inleiding">Dan opent de app meteen. Wie je ontgrendelde telefoon in handen heeft, kan dan wel meelezen. Je kunt later altijd een code instellen.</p>
      <button type="button" class="knop stil" id="zonder">Zonder code verder</button>
    </form>`);
  bij('#terug', 'click', kiezen);
  codeFormulier(async () => {
    const bezwaar = bezwaarTegenCode();
    if (bezwaar) return bezwaar;
    await inrichten(waarde('code'));
  });
  bij('#zonder', 'click', (e) => {
    e.target.disabled = true;
    inrichten(null).catch(() => {
      e.target.disabled = false;
      meld('Dat lukte niet. Probeer het nog eens.');
    });
  });
}

async function inrichten(code) {
  const nieuw = overgenomen ? kiesFuncties(overgenomen, gekozen) : nieuweGegevens(gekozen);
  await opslag.richtIn(code, nieuw);
  await ingericht(nieuw, code !== null);
}

function klaar() {
  naar('start');
  if (overgenomen) meld('Je gegevens staan erin.');
  overgenomen = null;
}

async function ingericht(gegevens, metCode) {
  staat.gegevens = gegevens;
  staat.metCode = metCode;
  // Vraagt de telefoon om de gegevens niet op te ruimen bij weinig ruimte.
  navigator.storage?.persist?.().catch(() => {});
  if (!metCode || !(await kanGezicht())) return klaar();
  toon(`
    <section class="scherm welkom">
      ${merk()}
      <h1 tabindex="-1">Sneller openen?</h1>
      <p class="inleiding">Met Face ID of je vingerafdruk hoef je je code bijna nooit te typen. De code blijft altijd werken.</p>
      <button class="knop" id="gezicht">Face ID of vingerafdruk gebruiken</button>
      <button class="tekstknop" id="over">Nu niet</button>
    </section>`);
  bij('#over', 'click', klaar);
  bij('#gezicht', 'click', async () => {
    if (await naar('gezichtAanzetten')) klaar();
  });
}

export function terugzetten(terug) {
  toon(`
    <form class="scherm">
      ${terugknop}
      <h1 tabindex="-1">Back-up van Cyclus terugzetten</h1>
      <p class="inleiding">Dit is een bestand dat je eerder met Cyclus maakte; de naam begint met ‘cyclus-backup’. Kies het en vul de code van de back-up in. Met die code opent de app daarna ook.</p>
      ${staat.gegevens ? '<div class="kader"><h2>Dit vervangt wat er nu in staat</h2><p>Alles wat je na deze back-up hebt ingevuld, verdwijnt.</p></div>' : ''}
      <label class="veld" for="bestand">Back-upbestand</label>
      <input id="bestand" type="file" accept="application/json,.json" required />
      ${naamVeld}
      ${codeVeld('code', 'Code van de back-up', 'current-password')}
      <p class="fout" role="alert"></p>
      <button type="submit" class="knop">Terugzetten</button>
    </form>`);
  bij('#terug', 'click', terug);
  // Een verkeerd bestand meteen melden, niet pas na het typen van de code.
  bij('#bestand', 'change', async (e) => {
    const fout = app.querySelector('.fout');
    fout.textContent = '';
    try {
      if (e.target.files[0]) leesBackup(await e.target.files[0].text());
    } catch (probleem) {
      fout.textContent = probleem.message;
    }
  });
  codeFormulier(async () => {
    const bestand = app.querySelector('#bestand').files[0];
    if (!bestand) return 'Kies eerst een bestand.';
    let pakket;
    try {
      pakket = leesBackup(await bestand.text());
    } catch (fout) {
      return fout.message;
    }
    await ingericht(await opslag.zetPakketTerug(pakket, waarde('code')), true);
    meld('Je back-up is teruggezet.');
  });
}

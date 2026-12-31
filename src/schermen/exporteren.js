// Exporteren: een verzorgd overzicht om te lezen, of een bestand voor een andere app. Zij kiest wat erin komt.
import { deelBestand } from '../backup.js';
import { PERSOONLIJK } from '../gegevens.js';
import { metInhoud, maakOverzicht, onderdelen, PERIODEN } from '../overzicht.js';
import { app, bij, meld, schakel, staat, terugknop, toon } from '../scherm.js';
import { APPS, maakCsv } from '../uitwisseling.js';

const SOORTEN = { lezen: 'Om te lezen', app: 'Voor een app' };
let terug;

const kiezer = (naam, keuzes, nu, label) =>
  `<div class="kiezer" role="group" aria-label="${label}">${Object.entries(keuzes).map(([id, tekst]) => `<button type="button" data-${naam}="${id}" aria-pressed="${id === nu}">${tekst}</button>`).join('')}</div>`;

export function exporteren(terugNaar) {
  terug = terugNaar;
  teken('lezen');
}

function teken(soort) {
  const g = staat.gegevens;
  const lezen = soort === 'lezen';
  const lijst = lezen
    ? onderdelen(g, staat.nu)
    : [
        { id: 'menstruatie', naam: 'Menstruatie', aan: true },
        ...metInhoud(g).map((f) => ({ id: f.id, naam: f.naam, uitleg: PERSOONLIJK.includes(f.id) ? 'Persoonlijk, staat daarom uit' : '', aan: !PERSOONLIJK.includes(f.id) })),
      ];
  const leeg = !Object.keys(g.dagen).length;
  toon(`
    <form class="scherm">
      ${terugknop}
      <h1 tabindex="-1">Exporteren</h1>
      ${kiezer('soort', SOORTEN, soort, 'Soort bestand')}
      <p class="inleiding">${lezen ? 'Een opgemaakte PDF met de inzichten die jij kiest. Voor jezelf, of voor je huisarts.' : 'Een bestand met wat je per dag hebt ingevuld, zodat je verder kunt in een andere app.'}</p>
      ${leeg ? '<div class="kader"><p>Er is nog niets om te exporteren. Vul eerst een menstruatie in.</p></div>' : ''}
      ${
        leeg
          ? ''
          : `${
              lezen
                ? `<h2>Welke periode</h2>${kiezer('periode', PERIODEN, '12', 'Periode')}`
                : `<h2>Welke app</h2><div class="lijst">${Object.entries(APPS).map(([id, a], i) => `<label class="keuze"><span><b>${a.naam}</b><small>${a.uitleg}</small></span><input type="radio" name="app" value="${id}" ${i ? '' : 'checked'} /></label>`).join('')}</div><div id="hoe"></div>`
            }
            <h2>Wat erin komt</h2>
            <div class="kader"><h3>Dit bestand is leesbaar</h3><p>Er zit geen slot op, anders dan op je back-up. Bewaar of verstuur het alleen waar je dat vertrouwt.</p></div>
            <div class="lijst" id="delen">${lijst.map((x) => schakel(x.id, x.naam, x.uitleg, x.aan)).join('')}</div>
            <div class="onderaan"><button type="submit" class="knop">${lezen ? 'PDF maken' : 'Bestand maken'}</button></div>`
      }
    </form>`);
  bij('#terug', 'click', terug);
  app.querySelectorAll('[data-soort]').forEach((k) =>
    k.addEventListener('click', () => {
      teken(k.dataset.soort);
      app.querySelector(`[data-soort="${k.dataset.soort}"]`).focus({ preventScroll: true });
    })
  );
  app.querySelectorAll('[data-periode]').forEach((k) => k.addEventListener('click', () => app.querySelectorAll('[data-periode]').forEach((x) => x.setAttribute('aria-pressed', String(x === k)))));
  app.querySelectorAll('[name="app"]').forEach((k) => k.addEventListener('change', uitleg));
  if (!lezen && !leeg) uitleg();
  bij('form', 'submit', (e) => {
    e.preventDefault();
    maak(lezen);
  });
}

const gekozenApp = () => app.querySelector('[name="app"]:checked').value;

function uitleg() {
  app.querySelector('#hoe').innerHTML =
    gekozenApp() === 'drip'
      ? '<div class="kader"><h3>Zo lees je het in</h3><p>Open in drip het menu, kies Settings, dan Data, en tik op Import data. Wat drip niet kent, zoals slaap en energie, komt als tekst in de notitie. Dagen zonder sterkte krijgen ‘medium’, en ‘heel hevig’ wordt ‘heavy’.</p></div>'
      : '';
}

async function maak(lezen) {
  const delen = [...app.querySelectorAll('#delen input:checked')].map((x) => x.value);
  if (!delen.length) return meld('Kies minstens één onderdeel.');
  const g = staat.gegevens;
  try {
    const gelukt = lezen
      ? await deelBestand(maakOverzicht(g, staat.nu, { delen, periode: app.querySelector('[data-periode][aria-pressed="true"]').dataset.periode }), `cyclusoverzicht-${staat.nu}.pdf`, 'application/pdf')
      : await deelBestand(maakCsv(g, delen, gekozenApp()), `cyclus-${gekozenApp()}-${staat.nu}.csv`, 'text/csv');
    if (gelukt && staat.gegevens) meld('Je bestand is gemaakt.');
  } catch {
    meld('Het bestand maken lukte niet. Probeer het nog eens.');
  }
}

// Gegevens uit een andere app overnemen: bestand kiezen, nakijken wat er is gevonden, toevoegen.
import { schrijf } from '../datum.js';
import { beschrijving, neemOver, vindMenstruaties } from '../importeren.js';
import { app, bij, esc, meld, naar, schakel, staat, terugknop, toon, wijzig } from '../scherm.js';
import { alsTekst, leesZip } from '../zip.js';

const MAX = 50_000_000;
const datum = (d) => schrijf(d, { day: 'numeric', month: 'short', year: 'numeric' });
const regel = ({ start, eind, onbevestigd }) =>
  schakel(start, `${datum(start)}${eind ? ` tot en met ${datum(eind)}` : ''}`, [!eind && 'Einde onbekend', onbevestigd && 'Niet bevestigd in je vorige app'].filter(Boolean).join('. '), true);

async function lees(bestand) {
  if (bestand.size > MAX) throw new Error('Dit bestand is te groot.');
  const bytes = new Uint8Array(await bestand.arrayBuffer());
  return bytes[0] === 0x50 && bytes[1] === 0x4b ? leesZip(bytes) : [{ naam: bestand.name, tekst: alsTekst(bytes) }];
}

export function importeren(terug) {
  toon(`
    <section class="scherm">
      ${terugknop}
      <h1 tabindex="-1">Uit een andere app</h1>
      <p class="inleiding">Kies het exportbestand van je vorige app, meestal een ZIP. Het wordt alleen op deze telefoon gelezen. Je ziet eerst wat er is gevonden.</p>
      <label class="veld" for="bestand">Exportbestand</label>
      <input id="bestand" type="file" accept=".zip,.csv,.tsv,.txt,.json,application/zip,text/csv,text/plain,application/json" multiple />
      <p class="fout" role="alert"></p>
    </section>`);
  bij('#terug', 'click', terug);
  bij('#bestand', 'change', async (e) => {
    const fout = app.querySelector('.fout');
    fout.textContent = '';
    try {
      const bestanden = (await Promise.all([...e.target.files].map(lees))).flat();
      if (bestanden.length && fout.isConnected) nakijken(bestanden, terug);
    } catch (reden) {
      // Technische fouten van de browser zijn Engels en helpen niemand verder.
      fout.textContent = reden.constructor === Error ? reden.message : 'Dit bestand is beschadigd of niet te lezen.';
      e.target.value = '';
    }
  });
}

function nakijken(bestanden, terug) {
  const { periodes } = vindMenstruaties(bestanden, staat.nu);
  const nieuw = neemOver(staat.gegevens, periodes, staat.nu);
  const erbij = Object.values(nieuw.dagen).filter((d) => d.menstruatie).length - Object.values(staat.gegevens.dagen).filter((d) => d.menstruatie).length;
  const n = periodes.length;
  toon(`
    <section class="scherm">
      ${terugknop}
      <h1 tabindex="-1">${n ? `${n} ${n === 1 ? 'menstruatie' : 'menstruaties'} gevonden` : 'Geen menstruaties herkend'}</h1>
      ${
        n
          ? `<p class="inleiding">Klopt dit met je vorige app? Zet uit wat niet klopt. Wat je hier al hebt ingevuld, blijft staan. ${periodes.some((p) => !p.eind) ? 'Is het einde onbekend, dan rekent de app met je gebruikelijke duur.' : ''}</p>
             <div class="lijst gevonden">${[...periodes].reverse().map(regel).join('')}</div>
             ${erbij ? '<button class="knop" id="toevoegen">Klopt, voeg toe</button>' : '<p>Deze menstruaties staan er allemaal al in.</p>'}`
          : '<p class="inleiding">Er is niets veranderd. De app kent de indeling van dit bestand nog niet.</p>'
      }
      <h2>${n ? 'De rest van het bestand' : 'Zo kan de app het leren'}</h2>
      <p class="inleiding">${n ? 'Symptomen, stemming en notities worden nog niet overgenomen. ' : ''}Hieronder staat hoe het bestand is opgebouwd: namen van bestanden en kolommen, met elke letter en elk cijfer van de inhoud vervangen. Kijk het na en stuur het naar de maker van deze app.</p>
      <textarea id="opbouw" rows="8" readonly aria-label="Opbouw van het bestand">${esc(beschrijving(bestanden))}</textarea>
      <button class="knop stil" id="kopieer">Kopieer</button>
    </section>`);
  bij('#terug', 'click', () => importeren(terug));
  bij('#toevoegen', 'click', () => {
    const aan = new Set([...app.querySelectorAll('.gevonden input:checked')].map((vak) => vak.value));
    if (!aan.size) return meld('Zet minstens één menstruatie aan.');
    wijzig(neemOver(staat.gegevens, periodes.filter((p) => aan.has(p.start)), staat.nu));
    naar('kalender');
    meld(aan.size === 1 ? 'De menstruatie is toegevoegd.' : `${aan.size} menstruaties zijn toegevoegd.`);
  });
  bij('#kopieer', 'click', async () => {
    const vak = app.querySelector('#opbouw');
    try {
      await navigator.clipboard.writeText(vak.value);
      meld('Gekopieerd.');
    } catch {
      vak.select();
      meld('Kopiëren lukte niet. Kopieer de tekst zelf.');
    }
  });
}

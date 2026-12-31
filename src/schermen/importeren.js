// Gegevens uit een andere app overnemen: bestand kiezen, nakijken wat er is gevonden, toevoegen.
import { schrijf } from '../datum.js';
import { beschrijving, neemOver, vindMenstruaties } from '../importeren.js';
import { app, bij, esc, meld, naar, schakel, staat, terugknop, toon, wijzig } from '../scherm.js';
import { neemSymptomenOver, vindSymptomen } from '../symptomen.js';
import { alsTekst, isZip, leesZip } from '../zip.js';

const MAX = 50_000_000;
const datum = (d) => schrijf(d, { day: 'numeric', month: 'short', year: 'numeric' });
const regel = ({ start, eind, onbevestigd }) =>
  schakel(start, `${datum(start)}${eind ? ` tot en met ${datum(eind)}` : ''}`, [!eind && 'Einde onbekend', onbevestigd && 'Niet bevestigd in je vorige app'].filter(Boolean).join('. '), true);

async function lees(bestand) {
  if (bestand.size > MAX) throw new Error('Dit bestand is te groot.');
  const bytes = new Uint8Array(await bestand.arrayBuffer());
  return isZip(bytes) ? leesZip(bytes) : [{ naam: bestand.name, tekst: alsTekst(bytes) }];
}

export function importeren(terug) {
  toon(`
    <section class="scherm">
      ${terugknop}
      <h1 tabindex="-1">Uit een andere app</h1>
      <p class="inleiding">Kies het exportbestand van je vorige app, meestal een ZIP. Heb je losse bestanden, kies ze dan allemaal tegelijk. Alles wordt alleen op deze telefoon gelezen. Je ziet eerst wat er is gevonden.</p>
      <label class="veld" for="bestand">Exportbestand</label>
      <input id="bestand" type="file" multiple />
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
      // De technische reden staat erbij, zodat een onbekend probleem op te lossen is.
      fout.textContent = reden.constructor === Error ? reden.message : `Dit bestand is beschadigd of niet te lezen. Pak een ZIP eerst uit en kies de losse bestanden. (Reden: ${reden.name}, ${reden.message})`;
      e.target.value = '';
    }
  });
}

const hoeveel = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;
const symptoomregel = (x) => {
  const bron = x.bronnen.filter((b) => b.toLowerCase() !== x.naam.toLowerCase()).join(', ');
  return schakel(esc(x.sleutel), x.naam, `${hoeveel(x.dagen.length, 'dag', 'dagen')}${bron ? `. In je vorige app: ${bron}` : ''}`, true);
};

function nakijken(bestanden, terug) {
  const g = staat.gegevens;
  const { periodes } = vindMenstruaties(bestanden, staat.nu);
  const symptomen = vindSymptomen(bestanden, g, staat.nu);
  const samen = (p, s) => neemSymptomenOver(neemOver(g, p, staat.nu), s);
  const erbij = JSON.stringify(samen(periodes, symptomen)) !== JSON.stringify(g);
  const [n, k] = [periodes.length, symptomen.length];
  const wat = [n && hoeveel(n, 'menstruatie', 'menstruaties'), k && hoeveel(k, 'symptoom', 'symptomen')].filter(Boolean).join(' en ');
  toon(`
    <section class="scherm">
      ${terugknop}
      <h1 tabindex="-1">${wat ? `${wat} gevonden` : 'Niets herkend'}</h1>
      ${
        wat
          ? `<p class="inleiding">Klopt dit met je vorige app? Zet uit wat niet klopt. Wat je hier al hebt ingevuld, blijft staan. ${periodes.some((p) => !p.eind) ? 'Is het einde onbekend, dan rekent de app met je gebruikelijke duur.' : ''}</p>
             ${n ? `<h2>Menstruaties</h2><div class="lijst gevonden" id="periodes">${[...periodes].reverse().map(regel).join('')}</div>` : ''}
             ${k ? `<h2>Symptomen en stemming</h2><div class="lijst gevonden" id="symptomen">${symptomen.map(symptoomregel).join('')}</div>` : ''}
             ${erbij ? '<button class="knop" id="toevoegen">Klopt, voeg toe</button>' : '<p>Dit staat er allemaal al in.</p>'}
             <div class="kader ruim"><h2>Verwijder het exportbestand daarna</h2><p>Je gegevens staan er leesbaar in. Bij sommige apps ook je e-mailadres en wachtwoord.</p></div>`
          : '<p class="inleiding">Er is niets veranderd. De app kent de indeling van dit bestand nog niet.</p>'
      }
      <h2>${wat ? 'De rest van het bestand' : 'Zo kan de app het leren'}</h2>
      <p class="inleiding">${wat ? 'Andere gegevens, zoals bloedverlies en notities, worden nog niet overgenomen. ' : ''}Hieronder staat hoe het bestand is opgebouwd: namen van bestanden en kolommen, met de inhoud onleesbaar gemaakt. Mist er iets? Kijk de tekst na en stuur hem naar de maker van deze app.</p>
      <textarea id="opbouw" rows="8" readonly aria-label="Opbouw van het bestand">${esc(beschrijving(bestanden))}</textarea>
      <button class="knop stil" id="kopieer">Kopieer</button>
    </section>`);
  bij('#terug', 'click', () => importeren(terug));
  bij('#toevoegen', 'click', () => {
    const aan = (vak) => new Set([...app.querySelectorAll(`#${vak} input:checked`)].map((x) => x.value));
    const [dagen, klachten] = [aan('periodes'), aan('symptomen')];
    if (!dagen.size && !klachten.size) return meld('Zet minstens één ding aan.');
    wijzig(samen(periodes.filter((p) => dagen.has(p.start)), symptomen.filter((x) => klachten.has(x.sleutel))));
    naar('kalender');
    meld('Je gegevens zijn overgenomen.');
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

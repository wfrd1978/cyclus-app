// Gegevens uit een andere app overnemen: bestand kiezen, nakijken wat er is gevonden, toevoegen.
import { schrijf } from '../datum.js';
import { nieuweGegevens, optiesVan } from '../gegevens.js';
import { beschrijving, neemOver, vindMenstruaties } from '../importeren.js';
import { app, bij, esc, meld, naar, schakel, staat, terugknop, toon, wijzig } from '../scherm.js';
import { neemBloedverliesOver, neemSymptomenOver, vindBloedverlies, vindSymptomen } from '../symptomen.js';
import { alsTekst, isZip, leesZip } from '../zip.js';
import { WachtwoordNodig } from '../zipslot.js';

const MAX = 50_000_000;
const datum = (d) => schrijf(d, { day: 'numeric', month: 'short', year: 'numeric' });
const regel = ({ start, eind, onbevestigd }) =>
  schakel(start, `${datum(start)}${eind ? ` tot en met ${datum(eind)}` : ''}`, [!eind && 'Einde onbekend', onbevestigd && 'Niet bevestigd in je vorige app'].filter(Boolean).join('. '), true);

async function lees(bestand, wachtwoord) {
  if (bestand.size > MAX) throw new Error('Dit bestand is te groot.');
  const bytes = new Uint8Array(await bestand.arrayBuffer());
  return isZip(bytes) ? leesZip(bytes, wachtwoord) : [{ naam: bestand.name, tekst: alsTekst(bytes) }];
}

// Met 'verder' is dit de eerste stap van het inrichten: er wordt dan nog niets bewaard, maar doorgegeven.
export function importeren(terug, verder = null) {
  toon(`
    <section class="scherm">
      ${terugknop}
      ${
        verder
          ? `<p class="stap">Stap 1 van 3</p>
             <h1 tabindex="-1">Eerst je gegevens</h1>
             <ol class="stappen"><li><b>Je kiest het bestand</b> van je vorige app en kijkt of het klopt.</li><li><b>Je kiest wat je wilt bijhouden.</b> Wat in het bestand zat, is al aangevinkt.</li><li><b>Je kiest een code</b>, of gaat zonder verder. Dan staat alles erin.</li></ol>`
          : '<h1 tabindex="-1">Uit een andere app</h1>'
      }
      <p class="inleiding">${verder ? 'Het bestand is' : 'Kies het exportbestand van je vorige app. Je ziet eerst wat er is gevonden. Het is'} meestal een ZIP. Heb je losse bestanden, kies ze dan allemaal tegelijk. Alles blijft op dit toestel.</p>
      <label class="veld" for="bestand">Exportbestand</label>
      <input id="bestand" type="file" multiple />
      <form id="slot" hidden>
        <label class="veld" for="wachtwoord">Wachtwoord van dit bestand</label>
        <input id="wachtwoord" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" required />
        <label class="keuze los toon"><span>Wachtwoord tonen</span><input type="checkbox" id="tonen" /></label>
        <p class="inleiding">Dit is het wachtwoord dat je bij het exporteren koos of kreeg. Het wordt alleen gebruikt om het bestand te openen en niet bewaard.</p>
        <button type="submit" class="knop">Openen</button>
      </form>
      <p class="fout" role="alert"></p>
    </section>`);
  bij('#terug', 'click', terug);
  const [vak, fout, slot, veld] = ['#bestand', '.fout', '#slot', '#wachtwoord'].map((x) => app.querySelector(x));
  const knop = slot.querySelector('button');
  const probeer = async (wachtwoord) => {
    fout.textContent = '';
    knop.disabled = true;
    try {
      const bestanden = (await Promise.all([...vak.files].map((b) => lees(b, wachtwoord)))).flat();
      if (bestanden.length && vak.isConnected) nakijken(bestanden, terug, verder);
    } catch (reden) {
      if (reden instanceof WachtwoordNodig) {
        slot.hidden = false;
        // De eerste keer is het nog geen fout, maar een vraag.
        if (wachtwoord) fout.textContent = reden.message;
        veld.select();
        return;
      }
      // De technische reden staat erbij, zodat een onbekend probleem op te lossen is.
      fout.textContent = reden.constructor === Error ? reden.message : `Dit bestand is beschadigd of niet te lezen. Pak een ZIP eerst uit en kies de losse bestanden. (Reden: ${reden.name}, ${reden.message})`;
      vak.value = '';
    } finally {
      knop.disabled = false;
    }
  };
  bij('#bestand', 'change', () => {
    slot.hidden = true;
    veld.value = '';
    probeer('');
  });
  bij('#slot', 'submit', (e) => {
    e.preventDefault();
    if (!knop.disabled) probeer(veld.value);
  });
  bij('#tonen', 'change', (e) => (veld.type = e.target.checked ? 'text' : 'password'));
}

const hoeveel = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;
const symptoomregel = (x) => {
  const bron = x.bronnen.filter((b) => b.toLowerCase() !== x.naam.toLowerCase()).join(', ');
  return schakel(esc(x.sleutel), x.naam, `${hoeveel(x.dagen.length, 'dag', 'dagen')}${bron ? `. In je vorige app: ${bron}` : ''}`, true);
};

// Met een paar dagen erbij kan ze het niveau in de vorige app controleren.
const vloedregel = (g) => (x, i) => `
  <label class="keuze" for="vloed-${i}">
    <span><b>${/^\d+$/.test(x.waarde) ? 'Niveau ' : ''}${esc(x.waarde)}</b><small>${hoeveel(x.dagen.length, 'dag', 'dagen')}${x.dagen.length > 2 ? ', zoals' : ':'} ${x.dagen.slice(-2).reverse().map(datum).join(' en ')}</small></span>
    <select id="vloed-${i}" data-vloed="${esc(x.waarde)}"><option value="">Kies</option>${optiesVan(g, 'bloedverlies').map((o) => `<option value="${o.id}" ${o.id === x.voorstel ? 'selected' : ''}>${o.naam}</option>`).join('')}</select>
  </label>`;

// Overnemen voegt alleen toe; er komt dus iets bij, of er verandert niets.
const omvang = (g) => Object.values(g.dagen).flatMap(Object.values).flat().length + g.functies.length;

function nakijken(bestanden, terug, verder) {
  const g = staat.gegevens ?? nieuweGegevens();
  const { periodes } = vindMenstruaties(bestanden, staat.nu);
  const symptomen = vindSymptomen(bestanden, g, staat.nu);
  const vloed = vindBloedverlies(bestanden, staat.nu);
  const samen = (p, s, v) => neemBloedverliesOver(neemSymptomenOver(neemOver(g, p, staat.nu), s), vloed, v);
  const erbij = vloed.some((x) => x.dagen.some((d) => !g.dagen[d]?.bloedverlies)) || omvang(samen(periodes, symptomen, {})) > omvang(g);
  const [n, k] = [periodes.length, symptomen.length];
  const wat = [n && hoeveel(n, 'menstruatie', 'menstruaties'), k && hoeveel(k, 'symptoom', 'symptomen')].filter(Boolean).join(' en ') || (vloed.length ? 'Bloedverlies' : '');
  toon(`
    <section class="scherm">
      ${terugknop}
      ${verder ? '<p class="stap">Stap 1 van 3</p>' : ''}
      <h1 tabindex="-1">${wat ? `${wat} gevonden` : 'Niets herkend'}</h1>
      ${
        wat
          ? `<p class="inleiding">Klopt dit met je vorige app? Zet uit wat niet klopt. Wat je hier al hebt ingevuld, blijft staan. ${periodes.some((p) => !p.eind) ? 'Is het einde onbekend, dan rekent de app met je gebruikelijke duur.' : ''}</p>
             ${n ? `<h2>Menstruaties</h2><div class="lijst gevonden" id="periodes">${[...periodes].reverse().map(regel).join('')}</div>` : ''}
             ${k ? `<h2>Symptomen en stemming</h2><div class="lijst gevonden" id="symptomen">${symptomen.map(symptoomregel).join('')}</div>` : ''}
             ${vloed.length ? `<h2>Bloedverlies</h2><p class="inleiding">${vloed.every((x) => x.voorstel) ? 'De sterkte is al ingevuld, van licht naar hevig. Klopt een niveau niet, kies dan iets anders.' : 'Hoe sterk was elk niveau? Zoek een van de genoemde dagen op in je vorige app en kies wat erbij past. Wat je niet kiest, wordt niet overgenomen.'}</p><div class="lijst gevonden" id="vloed">${vloed.map(vloedregel(g)).join('')}</div>` : ''}
             ${erbij ? `<button class="knop" id="toevoegen">${verder ? 'Klopt, ga verder' : 'Klopt, voeg toe'}</button>` : '<p>Dit staat er allemaal al in.</p>'}
             <div class="kader ruim"><h2>Verwijder het exportbestand daarna</h2><p>Je gegevens staan er leesbaar in. Bij sommige apps ook je e-mailadres en wachtwoord.</p></div>`
          : '<p class="inleiding">Er is niets veranderd. De app kent de indeling van dit bestand nog niet.</p>' +
            (verder ? '<button class="knop" id="zonderbestand">Verder zonder deze gegevens</button>' : '')
      }
      ${
        wat
          ? ''
          : `<h2>Hulp vragen</h2>
             <p class="inleiding">Wil je dit bestand toch kunnen overnemen? Kopieer dan de tekst hieronder en stuur hem naar degene van wie je deze app kreeg. Je hoeft hem niet te begrijpen: er staat alleen in hoe het bestand is opgebouwd. Wat jij hebt ingevuld, is onleesbaar gemaakt.</p>
             <textarea id="opbouw" rows="8" readonly aria-label="Opbouw van het bestand">${esc(beschrijving(bestanden))}</textarea>
             <button class="knop stil" id="kopieer">Kopieer</button>`
      }
    </section>`);
  bij('#terug', 'click', () => importeren(terug, verder));
  bij('#zonderbestand', 'click', () => verder(null));
  bij('#toevoegen', 'click', () => {
    const aan = (vak) => new Set([...app.querySelectorAll(`#${vak} input:checked`)].map((x) => x.value));
    const [dagen, klachten] = [aan('periodes'), aan('symptomen')];
    const sterkte = Object.fromEntries([...app.querySelectorAll('[data-vloed]')].map((x) => [x.dataset.vloed, x.value]));
    if (!dagen.size && !klachten.size && !Object.values(sterkte).some(Boolean)) return meld('Zet minstens één ding aan.');
    const nieuw = samen(periodes.filter((p) => dagen.has(p.start)), symptomen.filter((x) => klachten.has(x.sleutel)), sterkte);
    if (verder) return verder(nieuw);
    wijzig(nieuw);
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

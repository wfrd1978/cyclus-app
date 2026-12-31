// De kalender: terugkijken, vooruitkijken, en in één keer eerdere menstruaties aanvullen.
import { schatting } from '../cyclus.js';
import { dagenInMaand, maand, plus, plusMaand, schrijf, weekdag } from '../datum.js';
import { meerIngevuld, staatAan } from '../gegevens.js';
import { app, naar, staat, toon, ververs } from '../scherm.js';
import { wisselMenstruatie } from './menstruatie.js';

let aanvullen = false;
let maandenTerug = 12;

export function kalender(metAanvullen = false) {
  aanvullen = metAanvullen;
  maandenTerug = 12;
  toon(maak(), 'kalender');
  app.querySelector('.maand.nu').scrollIntoView();
}

function maak() {
  const g = staat.gegevens;
  const nu = maand(staat.nu);
  const vruchtbaar = staatAan(g, 'vruchtbaar');
  const vensters = schatting(g, staat.nu)?.vensters ?? [];
  const soortVan = (d) => {
    if (g.dagen[d]?.menstruatie) return 'men';
    if (vruchtbaar && vensters.some((v) => v.eisprong === d)) return 'eisprong';
    if (vruchtbaar && vensters.some((v) => d >= v.vruchtbaarVan && d <= v.vruchtbaarTot)) return 'vrucht';
    if (d > staat.nu && vensters.some((v) => d >= v.van && d <= v.tot)) return 'straks';
    return '';
  };
  const groepVan = (soort) => (soort === 'eisprong' ? 'vrucht' : soort);
  const naamVan = { men: ', menstruatie', straks: ', menstruatie verwacht', vrucht: ', vruchtbaar naar schatting', eisprong: ', eisprong naar schatting', '': '' };

  const eenMaand = (m) => {
    const eerste = `${m}-01`;
    const vakjes = Array.from({ length: dagenInMaand(m) }, (_, i) => {
      const d = plus(eerste, i);
      const soort = soortVan(d);
      const groep = groepVan(soort);
      const klassen = [soort, groep && groepVan(soortVan(plus(d, -1))) !== groep ? 'begin' : '', groep && groepVan(soortVan(plus(d, 1))) !== groep ? 'eind' : '', d === staat.nu ? 'vandaag' : ''];
      const meer = meerIngevuld(g, d);
      const plek = i === 0 ? ` data-plek="${weekdag(d)}"` : '';
      return `<button class="${klassen.filter(Boolean).join(' ')}" data-kalenderdag="${d}" data-k="${d}"${plek} ${d > staat.nu ? 'disabled' : ''} aria-label="${schrijf(d)}${naamVan[soort]}${meer ? ', meer ingevuld' : ''}">${i + 1}${meer ? '<i></i>' : ''}</button>`;
    });
    return `<section class="maand ${m === nu ? 'nu' : ''}"><h2>${schrijf(eerste, { month: 'long', year: 'numeric' })}</h2><div class="rooster">${vakjes.join('')}</div></section>`;
  };

  return `
    <section class="scherm" id="kalenderscherm">
      <header class="kalenderkop">
        <h1 tabindex="-1">${aanvullen ? 'Tik op de eerste dag' : 'Kalender'}</h1>
        <button class="knop klein ${aanvullen ? '' : 'stil'}" data-k="aanvullen" data-aanvullen>${aanvullen ? 'Klaar' : 'Menstruatie aanvullen'}</button>
        ${aanvullen ? '<p>De app vult de dagen erna in. Tik op een dag om hem aan of uit te zetten.</p>' : ''}
        <div class="weekdagen" aria-hidden="true">${['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map((d) => `<span>${d}</span>`).join('')}</div>
      </header>
      <button class="tekstknop" data-eerder data-k="eerder">Eerdere maanden</button>
      ${Array.from({ length: maandenTerug + 4 }, (_, i) => eenMaand(plusMaand(nu, i - maandenTerug))).join('')}
      ${aanvullen ? '' : `<ul class="legenda"><li class="men">Menstruatie</li><li class="straks">Verwacht</li>${vruchtbaar ? '<li class="vrucht">Vruchtbaar, geschat</li><li class="eisprong">Eisprong, geschat</li><li class="let">Geen anticonceptie</li>' : ''}<li class="ingevuld">Meer ingevuld</li></ul>`}
    </section>`;
}

app.addEventListener('click', (e) => {
  const knop = e.target.closest('#kalenderscherm button');
  if (!knop) return;
  const d = knop.dataset.kalenderdag;
  if (d && !aanvullen) return naar('dag', d);
  if (d) wisselMenstruatie(d, !staat.gegevens.dagen[d]?.menstruatie);
  else if ('aanvullen' in knop.dataset) aanvullen = !aanvullen;
  else {
    // Nieuwe maanden komen erboven; de maand waar ze was blijft in beeld.
    const hoogte = document.body.scrollHeight;
    maandenTerug += 12;
    ververs(maak());
    return scrollBy(0, document.body.scrollHeight - hoogte);
  }
  ververs(maak());
});

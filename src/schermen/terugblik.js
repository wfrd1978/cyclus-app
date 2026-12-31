// Terugblik: hoe lang je cycli zijn, wat wanneer terugkomt, en een overzicht om te delen.
import { cycli, leer, patroon, samenvatting } from '../cyclus.js';
import { dagenInMaand, kort, maand, plus, plusMaand, schrijf, weekdag } from '../datum.js';
import { ALLE_FUNCTIES, optiesVan, staatAan, WEERGAVEN } from '../gegevens.js';
import { markeerGezien, opvallend } from '../opvallend.js';
import { app, esc, meld, naar, staat, toon, ververs, wijzig } from '../scherm.js';
import { lijn, staven, stippenrij } from '../tekens.js';

const PATRONEN = ['symptomen', 'stemming'];

// Alleen voor dit bezoek; de gekozen weergave zelf staat in de gegevens.
let staaf = null;
let uitgelicht = null;
let maanden = 6;

export function terugblik() {
  [staaf, uitgelicht, maanden] = [null, null, 6];
  toon(maak(), 'terugblik');
  wijzig(markeerGezien(staat.gegevens, opvallend(staat.gegevens, staat.nu)));
}

function watOpvalt(g) {
  const lijst = opvallend(g, staat.nu);
  return lijst.length ? `<h2>Wat opvalt</h2>${lijst.map((x) => `<div class="kader"><h3>${esc(x.titel)}</h3><p>${esc(x.tekst)}</p></div>`).join('')}` : '';
}

// Laat zien dat de app leert, en hoe goed dat gaat.
function hoeGoed(g) {
  const { fouten, ernaast, uitleg } = leer(g);
  if (g.pauze || fouten.length < 3) return '';
  const raak = fouten.filter((f) => f <= 1).length;
  const gemiddeld = ernaast.toFixed(1).replace('.', ',').replace(',0', '');
  return `<h2>Hoe goed de schatting past</h2><p class="inleiding">Nagerekend over je laatste ${fouten.length} cycli: ${raak} keer goed of hooguit één dag ernaast, gemiddeld ${gemiddeld} ${gemiddeld === '1' ? 'dag' : 'dagen'} verschil. De app rekent nu met ${uitleg}, en kijkt na elke menstruatie opnieuw wat het best bij je past.</p>`;
}

const cijfer = (waarde, wat) => `<div><b>${waarde}</b><span>${wat}</span></div>`;

function cyclusrij(c) {
  const stralen = Array.from({ length: Math.min(c.lengte, 60) }, (_, i) => (i < c.duur ? 4.2 : 2.6));
  return `
    <button class="cyclus" data-cyclus="${c.start}" data-k="${c.start}" aria-pressed="${!c.uitgesloten}" aria-label="Cyclus vanaf ${schrijf(c.start)}: ${c.lengte} dagen, waarvan ${c.duur} dagen menstruatie">
      <span>${kort(c.start)}</span><b>${c.lengte} dagen</b>
      ${stippenrij(stralen, (i) => (i < c.duur ? 'rood' : 'rust'))}
    </button>`;
}

// ---------- Dezelfde cycli op drie manieren ----------

const lijstweergave = (af) => `
  <p class="inleiding">Was een cyclus anders door ziekte of stress? Tik erop, dan telt hij niet mee.</p>
  <div class="cycli">${af.slice(0, 24).map(cyclusrij).join('')}</div>`;

function grafiekweergave(af, s) {
  const mee = af.slice(0, 12).reverse();
  const c = mee.find((x) => x.start === staaf) ?? mee.at(-1);
  const punten = mee.map((x) => ({ ...x, maand: schrijf(x.start, { month: 'short' }).replace('.', '') }));
  return `
    <figure class="grafiek">
      <ul class="legenda vast"><li class="men">Menstruatie</li><li class="rest">Rest van de cyclus</li></ul>
      <div class="staven">
        ${staven(punten, s.aantal ? s.lengte : null, c.start)}
        <div class="raak">${mee.map((x) => `<button data-staaf="${x.start}" data-k="staaf-${x.start}" aria-pressed="${x === c}" aria-label="Cyclus vanaf ${schrijf(x.start)}: ${x.lengte} dagen"></button>`).join('')}</div>
      </div>
      <figcaption>
        ${s.aantal ? `<span>De streep is je gebruikelijke ${s.lengte} dagen.</span>` : ''}
        <p aria-live="polite"><b>Vanaf ${schrijf(c.start, { day: 'numeric', month: 'long', year: 'numeric' })}</b>${c.lengte} dagen, waarvan ${c.duur} menstruatie${c.uitgesloten ? '. Telt niet mee.' : '.'}</p>
        <button class="tekstknop" data-cyclus="${c.start}" data-k="tel">${c.uitgesloten ? 'Laat weer meetellen' : 'Laat niet meetellen'}</button>
      </figcaption>
    </figure>`;
}

function kalenderweergave(g) {
  const nu = maand(staat.nu);
  const eerste = plusMaand(nu, 1 - maanden);
  // Alleen wat in deze maanden is ingevuld, het meeste vooraan.
  const dagen = Object.keys(g.dagen).filter((d) => maand(d) >= eerste);
  const keuzes = PATRONEN.filter((id) => staatAan(g, id))
    .flatMap((id) => optiesVan(g, id).map((x) => ({ sleutel: `${id}:${x.id}`, naam: x.naam, op: new Set(dagen.filter((d) => g.dagen[d][id]?.includes(x.id))) })))
    .filter((x) => x.op.size)
    .sort((a, b) => b.op.size - a.op.size)
    .slice(0, 12);
  const licht = keuzes.find((x) => x.sleutel === uitgelicht);
  const eenMaand = (m) => {
    const vakjes = Array.from({ length: dagenInMaand(m) }, (_, i) => {
      const d = plus(`${m}-01`, i);
      const klassen = [g.dagen[d]?.menstruatie ? 'men' : '', licht?.op.has(d) ? 'licht' : '', d > staat.nu ? 'straks' : ''].filter(Boolean).join(' ');
      return `<span class="${klassen}"${i === 0 ? ` data-plek="${weekdag(d)}"` : ''}>${i + 1}</span>`;
    });
    const inMaand = (rij) => rij.filter((d) => maand(d) === m).length;
    const naam = schrijf(`${m}-01`, { month: 'long', year: 'numeric' });
    const uitleg = `${naam}: ${inMaand(dagen.filter((d) => g.dagen[d].menstruatie))} dagen menstruatie${licht ? `, ${inMaand([...licht.op])} keer ${licht.naam.toLowerCase()}` : ''}`;
    return `<div class="mini" role="img" aria-label="${esc(uitleg)}"><b>${schrijf(`${m}-01`, { month: 'short', year: 'numeric' })}</b><div>${vakjes.join('')}</div></div>`;
  };
  return `
    ${keuzes.length ? `<p class="inleiding">Tik op een symptoom of stemming om te zien wanneer het voorkwam.</p><div class="chips">${keuzes.map((x) => `<button class="chip" data-licht="${esc(x.sleutel)}" data-k="licht-${esc(x.sleutel)}" aria-pressed="${x === licht}">${esc(x.naam)}</button>`).join('')}</div>` : ''}
    <ul class="legenda vast"><li class="men">Menstruatie</li>${licht ? `<li class="licht">${esc(licht.naam)}</li>` : ''}</ul>
    <div class="jaar">${Array.from({ length: maanden }, (_, i) => eenMaand(plusMaand(eerste, i))).join('')}</div>
    <button class="tekstknop" data-doe="eerder" data-k="eerder">Eerdere maanden</button>`;
}

function jeCycli(g, af, s) {
  const keuze = Object.entries(WEERGAVEN).map(([id, naam]) => `<button data-weergave="${id}" data-k="w-${id}" aria-pressed="${g.weergave === id}">${naam}</button>`);
  const inhoud = { lijst: () => lijstweergave(af), grafiek: () => grafiekweergave(af, s), kalender: () => kalenderweergave(g) }[g.weergave]();
  return `<h2>Je cycli</h2><div class="kiezer" role="group" aria-label="Weergave">${keuze.join('')}</div>${inhoud}`;
}

function patronen(g, lengte) {
  const alle = PATRONEN.filter((id) => staatAan(g, id))
    .flatMap((id) => optiesVan(g, id).map((x) => ({ naam: x.naam, ...patroon(g, id, x.id) })))
    .filter((p) => p.totaal >= 3 && Object.keys(p.perDag).length)
    .sort((a, b) => b.totaal - a.totaal)
    .slice(0, 6);
  if (!alle.length) return '';
  const rijen = alle.map((p) => {
    const hoogste = Math.max(...Object.values(p.perDag));
    const piek = Object.keys(p.perDag).find((d) => p.perDag[d] === hoogste);
    const stralen = Array.from({ length: Math.max(lengte, 28) }, (_, i) => (p.perDag[i + 1] ? 2.4 + (p.perDag[i + 1] / hoogste) * 2.4 : 1.1));
    return `<li><b>${esc(p.naam)}</b><span>${p.totaal} keer, het vaakst op dag ${piek}</span>${stippenrij(stralen, (i) => (p.perDag[i + 1] ? 'sterk' : 'rust'))}</li>`;
  });
  return `<h2>Wat terugkomt</h2><p class="inleiding">Van dag 1 van je cyclus links tot de laatste dag rechts. Hoe groter de stip, hoe vaker.</p><ul class="patronen">${rijen.join('')}</ul>`;
}

function metingen(g) {
  return ALLE_FUNCTIES.filter((f) => f.getal && staatAan(g, f.id))
    .map((f) => {
      const dagen = Object.keys(g.dagen).filter((d) => g.dagen[d][f.id]).sort().slice(-60);
      if (dagen.length < 2) return '';
      const w = dagen.map((d) => g.dagen[d][f.id]);
      const als = (x) => `${x.toFixed(f.getal.cijfers).replace('.', ',')} ${f.getal.eenheid}`;
      return `<h2>${f.naam}</h2><figure>${lijn(w)}<figcaption><span>${kort(dagen[0])} tot ${kort(dagen.at(-1))}</span><span>laagste ${als(Math.min(...w))}, hoogste ${als(Math.max(...w))}, laatste ${als(w.at(-1))}</span></figcaption></figure>`;
    })
    .join('');
}

function maak() {
  const g = staat.gegevens;
  const s = samenvatting(g);
  const af = cycli(g).filter((c) => c.lengte !== null).reverse();
  if (!af.length) {
    return `
      <section class="scherm" id="terugblikscherm">
        <h1 tabindex="-1">Terugblik</h1>
        <p class="inleiding">Na twee menstruaties zie je hier hoe lang je cyclus duurt en wat er terugkomt. Weet je nog wanneer eerdere begonnen? Vul ze dan nu aan.</p>
        <button class="knop" data-doe="aanvullen">Eerdere menstruaties aanvullen</button>
        ${watOpvalt(g)}
        ${metingen(g)}
      </section>`;
  }
  return `
    <section class="scherm" id="terugblikscherm">
      <h1 tabindex="-1">Terugblik</h1>
      <div class="cijfers">
        ${s.aantal ? cijfer(s.lengte, 'dagen duurt je cyclus meestal') : ''}
        ${cijfer(s.duur, 'dagen menstruatie')}
        ${s.aantal > 1 ? cijfer(`${s.kortste}–${s.langste}`, 'kortste en langste') : ''}
      </div>
      ${watOpvalt(g)}
      ${jeCycli(g, af, s)}
      ${hoeGoed(g)}
      ${patronen(g, s.lengte)}
      ${metingen(g)}
      <h2>Naar de huisarts?</h2>
      <p class="inleiding">Deel een kort overzicht van je menstruaties en symptomen. Dit is gewone, leesbare tekst: jij kiest wie het krijgt.</p>
      <button class="knop stil" data-doe="delen">Overzicht delen</button>
    </section>`;
}

export function overzicht(g) {
  const alle = cycli(g).slice(-12);
  const s = samenvatting(g);
  const vanaf = alle[0]?.start ?? '';
  const telling = optiesVan(g, 'symptomen')
    .map((x) => [x.naam, Object.keys(g.dagen).filter((d) => d >= vanaf && g.dagen[d].symptomen?.includes(x.id)).length])
    .filter(([, n]) => n)
    .sort((a, b) => b[1] - a[1]);
  const datum = (d) => schrijf(d, { day: 'numeric', month: 'long', year: 'numeric' });
  return [
    'Overzicht van mijn cyclus',
    '',
    ...(s.aantal ? [`Gebruikelijke cyclus: ${s.lengte} dagen (kortste ${s.kortste}, langste ${s.langste})`] : []),
    `Gebruikelijke menstruatie: ${s.duur} dagen`,
    '',
    'Menstruaties:',
    ...alle.map((c) => `- ${datum(c.start)} tot en met ${datum(plus(c.start, c.duur - 1))}${c.lengte ? `, cyclus van ${c.lengte} dagen` : ''}`),
    ...(staatAan(g, 'symptomen') && telling.length ? ['', 'Symptomen in deze periode:', ...telling.map(([naam, n]) => `- ${naam}: ${n} ${n === 1 ? 'dag' : 'dagen'}`)] : []),
  ].join('\n');
}

async function delen() {
  const text = overzicht(staat.gegevens);
  try {
    if (navigator.share) return await navigator.share({ text });
    await navigator.clipboard.writeText(text);
    meld('Het overzicht staat op je klembord.');
  } catch (fout) {
    if (fout.name !== 'AbortError') meld('Delen lukte niet.');
  }
}

app.addEventListener('click', (e) => {
  const knop = e.target.closest('#terugblikscherm button');
  if (!knop) return;
  const { doe, cyclus, weergave } = knop.dataset;
  if (doe === 'delen') return delen();
  if (doe === 'aanvullen') return naar('kalender', true);
  const g = staat.gegevens;
  if (!cyclus) {
    if (weergave) wijzig({ ...g, weergave });
    else if (knop.dataset.staaf) staaf = knop.dataset.staaf;
    else if (knop.dataset.licht) uitgelicht = uitgelicht === knop.dataset.licht ? null : knop.dataset.licht;
    else if (doe === 'eerder') maanden += 6;
    return ververs(maak());
  }
  const weg = g.uitgesloten.includes(cyclus);
  wijzig({ ...g, uitgesloten: weg ? g.uitgesloten.filter((d) => d !== cyclus) : [...g.uitgesloten, cyclus] });
  ververs(maak());
});

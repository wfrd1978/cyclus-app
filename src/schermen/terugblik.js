// Terugblik: hoe lang je cycli zijn, wat wanneer terugkomt, en een overzicht om te delen.
import { cycli, leer, samenvatting } from '../cyclus.js';
import { dagenInMaand, kort, maand, plus, plusMaand, schrijf, weekdag } from '../datum.js';
import { ALLE_FUNCTIES, optiesVan, staatAan, WEERGAVEN, zichtbareOpties } from '../gegevens.js';
import { dagenInBeeld, FASEN, gemiddeldPerFase, patroon, perFase, verloop, wijktAf } from '../inzicht.js';
import { markeerGezien, opvallend } from '../opvallend.js';
import { app, esc, meld, naar, staat, toon, ververs, wijzig } from '../scherm.js';
import { lijn, staven, stippenrij, teken, verdeling } from '../tekens.js';

const PATRONEN = ['symptomen', 'stemming'];

// Alleen voor dit bezoek; de gekozen weergave zelf staat in de gegevens.
let staaf = null;
let uitgelicht = null;
let maanden = 6;
let bekijk = null;
let meerNotities = false;
let alleCycli = false;
const CYCLI = 6; // De rest staat achter een knop, zodat wat eronder staat vindbaar blijft.

export function terugblik() {
  [staaf, uitgelicht, maanden, bekijk, meerNotities, alleCycli] = [null, null, 6, null, false, false];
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
    <button class="cyclus" data-cyclus="${c.start}" data-k="${c.start}" aria-pressed="${!c.uitgesloten}" aria-label="Cyclus vanaf ${schrijf(c.start)}: ${c.lengte} dagen, waarvan ${c.duur} dagen menstruatie${c.uitgesloten ? ', telt niet mee' : ''}">
      <span>${kort(c.start)}${c.uitgesloten ? ', telt niet mee' : ''}</span><b>${c.lengte} dagen</b>
      ${stippenrij(stralen, (i) => (i < c.duur ? 'rood' : 'rust'))}
    </button>`;
}

// ---------- Dezelfde cycli op drie manieren ----------

const lijstweergave = (af) => `
  <p class="inleiding">Was een cyclus anders door ziekte of stress? Tik erop, dan telt hij niet mee.</p>
  <div class="cycli">${af.slice(0, alleCycli ? undefined : CYCLI).map(cyclusrij).join('')}</div>
  ${!alleCycli && af.length > CYCLI ? '<button class="tekstknop" data-doe="ouder" data-k="ouder">Oudere cycli</button>' : ''}`;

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
    .flatMap((id) => zichtbareOpties(g, id).map((x) => ({ sleutel: `${id}:${x.id}`, naam: x.naam, op: new Set(dagen.filter((d) => g.dagen[d][id]?.includes(x.id))) })))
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

// ---------- Wat ze bijhoudt, en hoe dat samenhangt met haar cyclus ----------

const DEEL = { tijdens: 'tijdens je menstruatie', tussen: 'tussen je menstruaties in', ervoor: 'in de week voor je menstruatie' };
const ANDERS = {
  energie: (deel, hoger) => `Je energie is ${deel} gemiddeld ${hoger ? 'hoger' : 'lager'} dan op andere dagen.`,
  slaap: (deel, hoger) => `Je slaapt ${deel} gemiddeld ${hoger ? 'beter' : 'slechter'} dan op andere dagen.`,
  zin: (deel, hoger) => `Je hebt ${deel} gemiddeld ${hoger ? 'meer' : 'minder'} zin in seks dan op andere dagen.`,
};
const NOTITIES = 5;
const dagen = (n) => `${n} ${n === 1 ? 'dag' : 'dagen'}`;
const metJaar = (d) => schrijf(d, { day: 'numeric', month: 'short', year: 'numeric' });

// Per keuze een rij stippen: van dag 1 van de cyclus tot de laatste.
function keuzes(g, f, beeld, lengte) {
  const alle = zichtbareOpties(g, f.id).map((x) => ({ naam: x.naam, ...patroon(beeld, f.id, x.id) })).filter((p) => p.totaal).sort((a, b) => b.totaal - a.totaal);
  // Komt iets ook na de gebruikelijke lengte voor, dan loopt de rij door.
  const lang = Math.max(28, lengte, ...alle.flatMap((p) => Object.keys(p.perDag).map(Number)).filter((nr) => nr <= 60));
  const rijen = alle.map((p) => {
    const nrs = Object.keys(p.perDag);
    const hoogste = Math.max(...Object.values(p.perDag));
    const wanneer = p.vooral ? `vooral ${DEEL[p.vooral]}` : p.piek ? `het vaakst op dag ${p.piek}` : `laatst op ${metJaar(p.laatst)}`;
    const stralen = Array.from({ length: lang }, (_, i) => (p.perDag[i + 1] ? 2.4 + (p.perDag[i + 1] / hoogste) * 2.4 : 1.1));
    return `<li><b>${esc(p.naam)}</b><span>${dagen(p.totaal)}, ${wanneer}</span>${nrs.length ? stippenrij(stralen, (i) => (p.perDag[i + 1] ? 'sterk' : 'rust')) : ''}</li>`;
  });
  const uitleg = alle.some((p) => Object.keys(p.perDag).length) ? '<p class="inleiding">Links dag 1 van je cyclus, rechts de laatste dag. Hoe groter de stip, hoe vaker.</p>' : '';
  if (!alle.length) return '<p class="inleiding">Wat hier stond, heb je verborgen.</p>';
  return `${uitleg}<ul class="patronen">${rijen.join('')}</ul>`;
}

// Een schaal: per fase hoe de dagen verdeeld zijn.
function schaal(g, f, beeld) {
  const niveaus = optiesVan(g, f.id);
  const ids = niveaus.map((x) => x.id);
  const rijen = perFase(beeld, f.id, ids).map((r) => ({ ...r, n: r.aantallen.reduce((a, b) => a + b, 0) }));
  const anders = wijktAf(beeld, f.id, ids);
  // Drie niveaus gebruiken de uitersten van dezelfde kleurenreeks.
  const plek = (rij) => (rij.length === 3 ? [rij[0], 0, rij[1], rij[2]] : rij);
  const trap = ids.length === 3 ? [1, 3, 4] : [1, 2, 3, 4];
  const wat = (r) => r.aantallen.map((n, i) => (n ? `${n} ${niveaus[i].naam.toLowerCase()}` : '')).filter(Boolean).join(', ');
  return `
    ${anders ? `<p class="vondst">${ANDERS[f.id](DEEL[anders.fase], anders.hoger)}</p>` : ''}
    <figure>
      <ul class="legenda vast">${niveaus.map((x, i) => `<li class="trap${trap[i]}">${x.naam}</li>`).join('')}</ul>
      <ul class="schaal">${rijen.filter((r) => r.n).map((r) => `<li><b>${r.fase ? FASEN[r.fase] : 'Alle dagen'}</b>${verdeling(plek(r.aantallen))}<span>${dagen(r.n)}: ${wat(r)}</span></li>`).join('')}</ul>
    </figure>
    ${rijen.slice(1).some((r) => r.n) ? '' : NOGNIET}`;
}
const NOGNIET = '<p class="inleiding">Na je volgende menstruatie zie je hier ook hoe dit per deel van je cyclus verschilt.</p>';

function bloedverlies(g, f, beeld) {
  const sterktes = optiesVan(g, f.id).filter((x) => x.id !== 'spotting');
  const naam = (id) => sterktes.find((x) => x.id === id).naam;
  const v = verloop(beeld, sterktes.map((x) => x.id));
  const spotting = patroon(beeld, f.id, 'spotting');
  return `
    ${v.hevigst ? `<p class="vondst">Je bloedverlies is meestal het hevigst op dag ${v.hevigst}.</p>` : ''}
    ${v.rij.length ? `<figure><ol class="plaatjes n${v.rij.length} verloop">${v.rij.slice(0, 12).map((x) => `<li class="plaatje">${teken('maat', { id: x.niveau })}<b>Dag ${x.nr}</b><span>${naam(x.niveau)}</span></li>`).join('')}</ol><figcaption>De gebruikelijke sterkte per dag, over ${v.menstruaties} ${v.menstruaties === 1 ? 'menstruatie' : 'menstruaties'}.</figcaption></figure>` : ''}
    ${spotting.totaal ? `<p class="los"><b>Spotting</b> ${dagen(spotting.totaal)}, laatst op ${metJaar(spotting.laatst)}.</p>` : ''}`;
}

function meting(g, f, beeld) {
  const rij = beeld.filter((x) => x.inhoud[f.id]).slice(-60);
  const w = rij.map((x) => x.inhoud[f.id]);
  const als = (x) => `${x.toFixed(f.getal.cijfers).replace('.', ',')} ${f.getal.eenheid}`;
  const fasen = gemiddeldPerFase(beeld, f.id);
  return `
    <figure>${w.length > 1 ? lijn(w) : ''}<figcaption><span>${w.length > 1 ? `${metJaar(rij[0].dag)} tot ${metJaar(rij.at(-1).dag)}` : metJaar(rij[0].dag)}</span><span>${w.length > 1 ? `laagste ${als(Math.min(...w))}, hoogste ${als(Math.max(...w))}, laatste ${als(w.at(-1))}` : als(w[0])}</span></figcaption></figure>
    ${fasen.length ? `<dl class="fasen">${fasen.map((x) => `<div><dt>${FASEN[x.fase]}</dt><dd>${als(x.gemiddeld)}</dd></div>`).join('')}</dl><p class="los">Gemiddeld per deel van je cyclus.</p>` : ''}`;
}

function notities(f, beeld) {
  const alle = beeld.filter((x) => x.inhoud[f.id]).reverse();
  const rest = alle.length - NOTITIES;
  return `
    <ul class="patronen">${alle.slice(0, meerNotities ? undefined : NOTITIES).map((x) => `<li><button class="notitie" data-naardag="${x.dag}"><b>${metJaar(x.dag)}</b><span>${x.nr ? `Dag ${x.nr} van je cyclus` : ''}</span>${esc(x.inhoud[f.id])}</button></li>`).join('')}</ul>
    ${rest > 0 && !meerNotities ? `<button class="tekstknop" data-doe="notities" data-k="notities">Nog ${rest} ${rest === 1 ? 'notitie' : 'notities'}</button>` : ''}`;
}

function watJeBijhoudt(g, s) {
  const beeld = dagenInBeeld(g);
  const aan = ALLE_FUNCTIES.filter((f) => staatAan(g, f.id) && (f.opties || f.getal || f.tekst));
  const met = aan.filter((f) => beeld.some((x) => x.inhoud[f.id]));
  if (!met.length) return '';
  const zonder = aan.filter((f) => !met.includes(f));
  const f = met.find((x) => x.id === bekijk) ?? met.find((x) => x.id === 'symptomen') ?? met[0];
  const inhoud = f.id === 'bloedverlies' ? bloedverlies(g, f, beeld) : f.tekst ? notities(f, beeld) : f.getal ? meting(g, f, beeld) : ANDERS[f.id] ? schaal(g, f, beeld) : keuzes(g, f, beeld, s.lengte);
  return `
    <h2>Wat je bijhoudt</h2>
    <p class="inleiding">Kies wat je wilt bekijken. Je ziet hooguit je laatste twaalf cycli.</p>
    <div class="chips" role="group" aria-label="Wat je wilt bekijken">${met.map((x) => `<button class="chip" data-bekijk="${x.id}" data-k="b-${x.id}" aria-pressed="${x === f}">${x.naam}</button>`).join('')}</div>
    <div class="bekijk"><h3>${f.naam}</h3>${inhoud}</div>
    ${zonder.length ? `<p class="los">Nog niets ingevuld bij: ${zonder.map((x) => x.naam.toLowerCase()).join(', ')}.</p>` : ''}`;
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
        ${watJeBijhoudt(g, s)}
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
      ${watJeBijhoudt(g, s)}
      ${hoeGoed(g)}
      <h2>Naar de huisarts?</h2>
      <p class="inleiding">Deel een kort overzicht van je menstruaties en symptomen. Dit is gewone, leesbare tekst: jij kiest wie het krijgt.</p>
      <button class="knop stil" data-doe="delen">Overzicht delen</button>
    </section>`;
}

function overzicht(g) {
  const alle = cycli(g).slice(-12);
  const s = samenvatting(g);
  const vanaf = alle[0]?.start ?? '';
  const telling = zichtbareOpties(g, 'symptomen')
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
  const { doe, cyclus, weergave, naardag } = knop.dataset;
  if (doe === 'delen') return delen();
  if (doe === 'aanvullen') return naar('kalender', true);
  if (naardag) return naar('dag', naardag);
  const g = staat.gegevens;
  if (!cyclus) {
    if (weergave) wijzig({ ...g, weergave });
    else if (knop.dataset.staaf) staaf = knop.dataset.staaf;
    else if (knop.dataset.licht) uitgelicht = uitgelicht === knop.dataset.licht ? null : knop.dataset.licht;
    else if (doe === 'eerder') maanden += 6;
    else if (knop.dataset.bekijk) bekijk = knop.dataset.bekijk;
    else if (doe === 'ouder') alleCycli = true;
    else if (doe === 'notities') meerNotities = true;
    return ververs(maak());
  }
  const weg = g.uitgesloten.includes(cyclus);
  wijzig({ ...g, uitgesloten: weg ? g.uitgesloten.filter((d) => d !== cyclus) : [...g.uitgesloten, cyclus] });
  ververs(maak());
});

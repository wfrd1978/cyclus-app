// Het hoofdscherm: waar je in je cyclus zit, en alles van één dag invullen. Elke tik wordt meteen bewaard.
import { cycli, gebruikelijkeDuur, menstruatieknop, periodes, ringVan, schatting, toestand } from '../cyclus.js';
import { plus, schrijf, verschil, weekdag } from '../datum.js';
import { ALLE_FUNCTIES, isAlleen, kies, meerIngevuld, optiesVan, snelleKeuzes, staatAan, voegEigenToe, zetWaarde } from '../gegevens.js';
import { opvallend } from '../opvallend.js';
import * as opslag from '../opslag.js';
import { app, esc, meld, naar, staat, toon, ververs, wijzig } from '../scherm.js';
import { ring, teken } from '../tekens.js';
import { wisselMenstruatie } from './menstruatie.js';

const EERST = 8; // Zoveel keuzes meteen in beeld; de rest achter 'Meer'.
const BACKUP_NA = 30;

let dag;
let open = new Set(); // Welke lijsten helemaal uitgeklapt zijn.
let alles = false; // Alle vragen in beeld, in plaats van alleen snel invullen.

export function dagscherm(gekozen = staat.nu) {
  dag = gekozen;
  open = new Set();
  alles = false;
  toon(maak(), 'dag');
}

const dagen = (n) => `${n} ${n === 1 ? 'dag' : 'dagen'}`;
const nogeens = () => ververs(maak());

// ---------- De ring met uitleg ----------

// De ring staat klein naast de tekst, zodat invullen zonder scrollen in beeld is. 'krap' laat weg wat ook elders staat.
function held(g, krap) {
  const nu = staat.nu;
  const isNu = dag === nu;
  const t = toestand(g, dag, nu);
  const s = schatting(g, nu);
  const { soort } = t;

  if (soort === 'leeg') {
    const eerder = periodes(g).length > 0; // Een dag vóór de eerste vastgelegde menstruatie.
    return `
      <div class="held" data-soort="rust">
        ${ring(ringVan(g, dag, nu).stippen, `<p class="ring-vraag">${eerder ? 'Begon je menstruatie op deze dag?' : 'Wanneer begon je laatste menstruatie?'}</p>`)}
        <button class="knop licht" data-doe="begin" data-k="begin">${isNu ? 'Vandaag' : 'Op deze dag'}</button>
        <button class="tekstknop" data-doe="kalender">Kies een dag in de kalender</button>
      </div>`;
  }

  let onder = 'van je cyclus';
  if (soort === 'menstruatie') onder = 'van je menstruatie';
  else if (isNu && t.nog > 0) onder = `nog ongeveer ${dagen(t.nog)} tot je menstruatie`;
  else if (isNu && t.nog === 0) onder = 'je menstruatie begint ongeveer vandaag';
  else if (isNu && t.nog < -45) onder = 'sinds je laatste menstruatie';
  else if (isNu && t.nog < 0) onder = `${dagen(-t.nog)} later dan geschat`;

  const regels = [];
  // Met bloedverlies erbij is er geen plek voor de volgende; die staat in de kalender.
  if (isNu && s && t.nog >= 0 && !(krap && soort === 'menstruatie')) {
    const [van, tot] = [plus(s.volgende, -s.marge), plus(s.volgende, s.marge)];
    const zelfde = van.slice(0, 7) === tot.slice(0, 7); // 23 en 29 januari, in plaats van twee keer de maand.
    regels.push(`${soort === 'menstruatie' ? 'Volgende menstruatie' : 'Verwacht'} tussen ${schrijf(van, zelfde ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} en ${schrijf(tot, { day: 'numeric', month: 'long' })}`);
    if (!s.aantal) regels.push(`Uitgaand van 28 dagen${cycli(g).length > 1 ? '; je eigen cycli tellen nog niet mee' : ''}.`);
  }
  if (soort === 'vruchtbaar') regels.unshift('Naar schatting vruchtbaar. Geen anticonceptie.');

  const bloedt = soort === 'menstruatie';
  if (bloedt && isNu && g.lopend) regels.push(`De app vult vanzelf ${gebruikelijkeDuur(g)} dagen in.`);
  const { stippen } = ringVan(g, dag, nu);
  if (soort !== 'vruchtbaar' && stippen.some((x) => x.soort === 'vrucht')) regels.push('Groen: geschat vruchtbaar. Geen anticonceptie.');
  const knop = menstruatieknop(g, dag, nu);

  const titel = /^(van|sinds) /.test(onder) ? `Dag ${t.dag} ${onder}` : onder[0].toUpperCase() + onder.slice(1);
  return `
    <div class="held smal" data-soort="${soort}">
      ${ring(stippen, `<p class="ring-dag">dag</p><p class="ring-getal">${t.dag}</p>`)}
      <div>
        <p class="held-titel">${titel}</p>
        <button class="knop ${bloedt ? 'glas' : 'licht'}" data-doe="${knop.doe}" data-k="begin">${knop.tekst}</button>
      </div>
      ${regels.length ? `<div class="held-uitleg">${regels.map((r) => `<p class="held-regel">${r}</p>`).join('')}</div>` : ''}
    </div>`;
}

// ---------- De week ----------

function week(g) {
  const eind = verschil(dag, staat.nu) <= 6 ? staat.nu : plus(dag, 3);
  return `<div class="week">${Array.from({ length: 7 }, (_, i) => plus(eind, i - 6))
    .map((d) => {
      const inhoud = g.dagen[d];
      return `<button data-dag="${d}" data-k="${d}" ${d === dag ? 'aria-current="date"' : ''} aria-label="${schrijf(d)}${inhoud?.menstruatie ? ', menstruatie' : meerIngevuld(g, d) ? ', ingevuld' : ''}">
        <small>${['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'][weekdag(d)]}</small><b>${Number(d.slice(8))}</b><i class="${inhoud?.menstruatie ? 'rood' : meerIngevuld(g, d) ? 'iets' : ''}"></i>
      </button>`;
    })
    .join('')}</div>`;
}

// ---------- Snel invullen ----------

const SNEL = { symptomen: 3, stemming: 4, energie: 4, slaap: 4 }; // Zoveel keuzes per rij; meer past niet zonder scrollen.
const MET_NAAM = ['energie', 'slaap']; // Aan 'Goed' of 'Laag' alleen zie je niet waar het over gaat.

function snelleRijen(g) {
  const bloedt = Boolean(g.dagen[dag]?.menstruatie);
  return [
    bloedt && staatAan(g, 'bloedverlies') && { f: functieVan('bloedverlies'), opties: optiesVan(g, 'bloedverlies').filter((x) => x.id !== 'spotting') },
    ...Object.entries(SNEL).map(([id, n]) => staatAan(g, id) && { f: functieVan(id), opties: snelleKeuzes(g, dag, id, n) }),
  ].filter(Boolean);
}

function snel(g, rijen, vragen) {
  const over = vragen.filter((f) => g.dagen[dag]?.[f.id] && !rijen.some((r) => r.f === f));
  return `
    <section class="snel" aria-labelledby="k-snel">
      <h2 class="weg" id="k-snel">Snel invullen</h2>
      ${rijen.map(({ f, opties }) => `${MET_NAAM.includes(f.id) ? `<h3 aria-hidden="true">${f.naam}</h3>` : ''}<div class="${f.vorm ? 'plaatjes' : 'chips'}" role="group" aria-label="${f.naam}">${opties.map((x, i) => keuzeknop(g, f, x, i)).join('')}</div>`).join('')}
      ${over.length ? `<p class="hulp">Ook ingevuld: ${over.map((f) => f.naam.toLowerCase()).join(', ')}.</p>` : ''}
    </section>
    <button class="tekstknop meer" data-doe="alles">Meer invullen</button>`;
}

// ---------- De vragen ----------

function keuzeknop(g, f, x, i) {
  const aan = g.dagen[dag]?.[f.id]?.includes(x.id) ?? false;
  const vast = `data-functie="${f.id}" data-keuze="${esc(x.id)}" data-k="${f.id}-${esc(x.id)}" aria-pressed="${aan}"`;
  return f.vorm ? `<button class="plaatje" ${vast}>${teken(f.vorm, x, i)}<span>${esc(x.naam)}</span></button>` : `<button class="chip" ${vast}>${esc(x.naam)}</button>`;
}

function vraag(g, f) {
  const inhoud = g.dagen[dag]?.[f.id];
  if (f.getal) return getalVraag(g, f, inhoud);
  if (f.tekst) {
    return `<div class="vraag"><h2><label for="v-${f.id}">${f.naam}</label></h2><textarea id="v-${f.id}" data-tekst="${f.id}" data-k="${f.id}" rows="3" maxlength="2000" placeholder="Hoe was je dag?">${esc(inhoud ?? '')}</textarea></div>`;
  }
  const aan = inhoud ?? [];
  let opties = optiesVan(g, f.id).filter((x) => !x.weg || aan.includes(x.id));
  let meer = '';
  if (opties.length > EERST + 1) {
    // Wat ze het meest gebruikt staat vooraan; bij gelijke stand de vaste volgorde.
    const telling = {};
    for (const d of Object.values(g.dagen)) for (const x of d[f.id] ?? []) telling[x] = (telling[x] ?? 0) + 1;
    const vooraan = [...opties].filter((x) => !x.alleen).sort((a, b) => (telling[b.id] ?? 0) - (telling[a.id] ?? 0)).slice(0, EERST);
    if (!open.has(f.id)) {
      meer = `<button class="chip rand" data-meer="${f.id}">Meer</button>`;
      opties = opties.filter((x) => x.alleen || vooraan.includes(x) || aan.includes(x.id));
    }
  }
  if (f.eigen && !meer) meer = `<button class="chip rand" data-eigen="${f.id}">Zelf toevoegen</button>`;
  const knoppen = opties.map((x, i) => keuzeknop(g, f, x, i));
  return `<div class="vraag" role="group" aria-labelledby="k-${f.id}"${f.hulp ? ` aria-describedby="u-${f.id}"` : ''}><h2 id="k-${f.id}">${f.naam}</h2><div class="${f.vorm ? `plaatjes n${opties.length}` : 'chips'}">${knoppen.join('')}${meer}</div>${f.hulp ? `<p class="hulp" id="u-${f.id}">${f.hulp}</p>` : ''}</div>`;
}

const alsGetal = (w, f) => w.toFixed(f.getal.cijfers).replace('.', ',');

function vorigeMeting(g, id) {
  const eerder = Object.keys(g.dagen).filter((d) => d < dag && g.dagen[d][id]).sort().at(-1);
  return eerder ? { dag: eerder, waarde: g.dagen[eerder][id] } : null;
}

// De vorige meting staat vast ingevuld, maar telt pas voor deze dag na een tik: anders lijkt het of er elke dag is gemeten.
function getalVraag(g, f, inhoud) {
  const vorige = inhoud ? null : vorigeMeting(g, f.id);
  const getal = inhoud ?? vorige?.waarde;
  return `
    <div class="vraag getal${vorige ? ' voorstel' : ''}">
      <h2><label for="v-${f.id}">${f.naam}</label></h2>
      <div class="teller">
        <button data-stap="-1" data-functie="${f.id}" data-k="${f.id}-min" aria-label="${f.naam} lager">−</button>
        <span><input id="v-${f.id}" data-getal="${f.id}" data-k="${f.id}" inputmode="decimal" autocomplete="off" value="${getal ? alsGetal(getal, f) : ''}" placeholder="${f.getal.begin ? alsGetal(f.getal.begin, f) : '–'}"${vorige ? ` aria-describedby="s-${f.id}"` : ''} /> ${f.getal.eenheid}</span>
        <button data-stap="1" data-functie="${f.id}" data-k="${f.id}-plus" aria-label="${f.naam} hoger">+</button>
      </div>
      ${vorige ? `<div class="vorige"><p id="s-${f.id}">Van ${schrijf(vorige.dag, { day: 'numeric', month: 'long' })}, nog niet bewaard.</p><button class="chip" data-neem="${f.id}" aria-label="${f.naam} klopt">Klopt</button></div>` : ''}
    </div>`;
}

const functieVan = (id) => ALLE_FUNCTIES.find((f) => f.id === id);

function maak() {
  const g = staat.gegevens;
  const vragen = ALLE_FUNCTIES.filter((f) => staatAan(g, f.id) && (f.opties || f.getal || f.tekst));
  const rijen = snelleRijen(g);
  const aantal = Object.keys(g.dagen).length;
  const nieuws = dag === staat.nu ? opvallend(g, staat.nu).filter((x) => !g.gezien.includes(x.id)) : [];
  const backupNodig = aantal > 6 && dag === staat.nu && (!g.backup || verschil(g.backup, staat.nu) > BACKUP_NA);
  return `
    <section class="scherm dag" id="dagscherm">
      <header class="kop">
        <h1 tabindex="-1">${schrijf(dag)}</h1>
        ${dag === staat.nu ? '' : '<button class="tekstknop" data-doe="vandaag">Naar vandaag</button>'}
        <button class="rond" data-doe="instellingen" aria-label="Instellingen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M18 7h2M4 17h2M11 17h9" /><circle cx="15.5" cy="7" r="2.5" /><circle cx="8.5" cy="17" r="2.5" /></svg></button>
      </header>
      ${week(g)}
      ${held(g, rijen.length > 0)}
      ${rijen.length && !alles ? snel(g, rijen, vragen) : ''}
      ${vragen.length ? '' : '<button class="tip" data-doe="keuzes"><b>Wil je meer bijhouden?</b><span>Zoals bloedverlies, klachten en stemming.</span><u>Kies wat je bijhoudt</u></button>'}
      ${nieuws.length ? `<button class="tip" data-doe="terugblik"><b>${esc(nieuws[0].titel)}</b><span>${esc(nieuws[0].tekst)}${nieuws.length > 1 ? ` En nog ${nieuws.length - 1}.` : ''}</span><u>Bekijk in je terugblik</u></button>` : ''}
      ${backupNodig ? `<button class="tip" data-doe="backup"><b>Maak een back-up</b><span>${g.backup ? 'De laatste is meer dan een maand oud.' : 'Zo raak je niets kwijt.'}</span></button>` : ''}
      ${rijen.length && !alles ? '' : vragen.map((f) => vraag(g, f)).join('')}
      ${vragen.length ? '<div class="opslaan"><button class="knop" data-doe="opslaan" data-k="opslaan">Opslaan</button></div>' : ''}
    </section>`;
}

// ---------- Tikken en typen: één luisteraar voor het hele scherm ----------

const doen = {
  begin: () => wisselMenstruatie(dag, true),
  stop: () => wisselMenstruatie(dag, false),
  kalender: () => naar('kalender', true),
  instellingen: () => naar('instellingen'),
  backup: () => naar('instellingen'),
  keuzes: () => naar('keuzes', () => naar('dag')),
  terugblik: () => naar('terugblik'),
  vandaag: () => dagscherm(),
  opslaan,
  alles: () => {
    alles = true;
    nogeens();
    app.querySelector('.vraag :is(button, input, textarea)')?.focus({ preventScroll: true });
  },
};

// Alles is al bewaard; dit controleert het en laat het zien.
async function opslaan() {
  const fout = app.querySelector('[aria-invalid="true"]');
  if (fout) {
    fout.focus();
    return meld(`Dit getal bij ${functieVan(fout.dataset.getal).naam.toLowerCase()} kan niet kloppen.`);
  }
  const wat = dag === staat.nu ? 'Vandaag' : schrijf(dag);
  try {
    await opslag.bewaar(staat.gegevens);
  } catch {
    return meld('Bewaren lukte niet. Probeer het nog eens.');
  }
  const knop = app.querySelector('[data-doe="opslaan"]');
  if (knop) knop.textContent = 'Opgeslagen ✓';
  const niet = [...app.querySelectorAll('.voorstel [data-getal]')].map((x) => functieVan(x.dataset.getal).naam.toLowerCase());
  meld(`${wat} is opgeslagen${niet.length ? `, zonder ${niet.join(' en ')}` : ''}.`);
}

app.addEventListener('click', (e) => {
  const knop = e.target.closest('#dagscherm button');
  if (!knop) return;
  const { doe, functie, keuze, stap, meer, eigen, neem } = knop.dataset;
  if (doe) {
    doen[doe]();
    if (doe === 'begin' || doe === 'stop') nogeens();
  } else if (knop.dataset.dag) {
    dag = knop.dataset.dag;
    nogeens();
  } else if (keuze) {
    const was = staat.gegevens.dagen[dag]?.menstruatie;
    const had = staat.gegevens.dagen[dag]?.[functie] ?? [];
    wijzig(kies(staat.gegevens, dag, functie, keuze, staat.nu));
    if (was && !staat.gegevens.dagen[dag]?.menstruatie) meld('Deze dag telt nu niet meer als menstruatie.');
    if (isAlleen(functie, keuze) && had.some((x) => x !== keuze)) meld('De klachten van deze dag zijn weggehaald.');
    nogeens();
  } else if (stap) tel(functieVan(functie), Number(stap));
  else if (neem) {
    wijzig(zetWaarde(staat.gegevens, dag, neem, vorigeMeting(staat.gegevens, neem).waarde));
    nogeens();
    app.querySelector(`[data-k="${neem}-plus"]`).focus({ preventScroll: true });
    meld(`${functieVan(neem).naam} is bewaard.`);
  }
  else if (meer) {
    open.add(meer);
    nogeens();
  } else if (eigen) eigenInvoeren(knop, eigen);
});

function tel(f, kant) {
  const g = staat.gegevens;
  const nu = g.dagen[dag]?.[f.id];
  const vanaf = nu ?? vorigeMeting(g, f.id)?.waarde;
  if (!vanaf && !f.getal.begin) return app.querySelector(`[data-getal="${f.id}"]`).focus();
  // Zonder eerdere meting begint de eerste tik bij een gangbare waarde.
  const nieuw = vanaf ? Number((vanaf + kant * f.getal.stap).toFixed(f.getal.cijfers)) : f.getal.begin;
  if (nieuw < f.getal.van || nieuw > f.getal.tot) return;
  wijzig(zetWaarde(g, dag, f.id, nieuw));
  nogeens();
}

app.addEventListener('input', (e) => {
  const { tekst, getal } = e.target.dataset;
  if (tekst || getal) app.querySelector('[data-doe="opslaan"]').textContent = 'Opslaan';
  if (tekst) wijzig(zetWaarde(staat.gegevens, dag, tekst, e.target.value));
  if (getal) {
    const f = functieVan(getal);
    const vak = e.target.closest('.voorstel');
    vak?.classList.remove('voorstel');
    vak?.querySelector('.vorige').remove();
    const ruw = e.target.value.trim().replace(',', '.');
    const w = Number(ruw);
    const goed = ruw === '' || (w >= f.getal.van && w <= f.getal.tot);
    e.target.setAttribute('aria-invalid', String(!goed));
    // Halverwege het typen is een getal vaak nog ongeldig: dan blijft staan wat er stond.
    if (goed) wijzig(zetWaarde(staat.gegevens, dag, getal, ruw === '' ? null : Number(w.toFixed(f.getal.cijfers))));
  }
});

// Tikt ze in een vooraf ingevuld getal, dan vervangt typen het hele getal.
app.addEventListener('focusin', (e) => e.target.matches('.voorstel input') && e.target.select());

function eigenInvoeren(knop, id) {
  knop.outerHTML = `<form class="eigen"><input aria-label="Naam" maxlength="40" autocomplete="off" required /><button type="submit">Voeg toe</button></form>`;
  const form = app.querySelector('.eigen');
  form.querySelector('input').focus();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const naam = form.querySelector('input').value;
    const g = voegEigenToe(staat.gegevens, id, naam);
    const optie = optiesVan(g, id).find((x) => x.naam.toLowerCase() === naam.trim().toLowerCase());
    if (!optie) return;
    // Meteen aanzetten: daarvoor voegde ze het toe.
    wijzig(g.dagen[dag]?.[id]?.includes(optie.id) ? g : kies(g, dag, id, optie.id, staat.nu));
    nogeens();
    app.querySelector(`[data-k="${CSS.escape(`${id}-${optie.id}`)}"]`)?.focus({ preventScroll: true });
  });
}

// Wat de app kan bijhouden, en alle regels voor het wijzigen van de gegevens. Elke functie geeft
// nieuwe gegevens terug en laat de oude ongemoeid. Eén lijst stuurt het keuzescherm én het invulscherm.
// Verander nooit een bestaand id: dat staat in de gegevens van gebruiksters.
import { gebruikelijkeDuur, periodes } from './cyclus.js';
import { plus, verschil } from './datum.js';

const o = (id, naam, paar) => ({ id, naam, paar });

export const GROEPEN = [
  {
    naam: 'Cyclus',
    functies: [
      { id: 'menstruatie', naam: 'Menstruatie', uitleg: 'Kalender en schatting van de volgende', altijd: true },
      {
        id: 'bloedverlies', naam: 'Bloedverlies', uitleg: 'Van spotting tot heel hevig', een: true, vorm: 'maat',
        hulp: 'Spotting is een paar druppels of vlekjes buiten je menstruatie. Het telt niet als menstruatie.',
        opties: [o('spotting', 'Spotting'), o('licht', 'Licht'), o('gemiddeld', 'Gewoon'), o('hevig', 'Hevig'), o('zeer-hevig', 'Heel hevig')],
      },
      {
        id: 'afscheiding', naam: 'Afscheiding', uitleg: 'Verandert mee met je cyclus', een: true,
        opties: [o('droog', 'Droog'), o('plakkerig', 'Plakkerig'), o('romig', 'Romig'), o('waterig', 'Waterig'), o('eiwit', 'Als eiwit'), o('anders', 'Anders dan normaal')],
      },
      { id: 'vruchtbaar', naam: 'Vruchtbare dagen', uitleg: 'Een schatting, geen anticonceptie' },
    ],
  },
  {
    naam: 'Hoe je je voelt',
    functies: [
      {
        id: 'symptomen', naam: 'Symptomen', uitleg: 'Zoals buikkrampen; ook eigen symptomen', eigen: true,
        opties: [
          { ...o('geen', 'Geen klachten'), alleen: true }, // Gaat niet samen met een klacht. Zonder keuze is een dag onbekend.
          o('buikkrampen', 'Buikkrampen'), o('hoofdpijn', 'Hoofdpijn'), o('rugpijn', 'Rugpijn'), o('vermoeid', 'Vermoeid'),
          o('opgeblazen', 'Opgeblazen'), o('borsten', 'Gevoelige borsten'), o('puistjes', 'Puistjes'), o('trek', 'Veel trek'),
          o('migraine', 'Migraine'), o('misselijk', 'Misselijk'), o('duizelig', 'Duizelig'), o('spierpijn', 'Spierpijn'),
          o('diarree', 'Diarree'), o('verstopping', 'Verstopping'), o('geen-trek', 'Weinig trek'), o('opvliegers', 'Opvliegers'),
          o('vocht', 'Vocht vasthouden'), o('eisprongpijn', 'Pijn bij de eisprong'),
        ],
      },
      {
        id: 'stemming', naam: 'Stemming', uitleg: 'Meer dan één mag', vorm: 'gezicht',
        opties: [
          o('blij', 'Blij'), o('rustig', 'Rustig'), o('gevoelig', 'Gevoelig'), o('onzeker', 'Onzeker'),
          o('prikkelbaar', 'Prikkelbaar'), o('gespannen', 'Gespannen'), o('somber', 'Somber'), o('verdrietig', 'Verdrietig'),
        ],
      },
      { id: 'energie', naam: 'Energie', uitleg: 'Van leeg tot vol', een: true, vorm: 'vulling', opties: [o('leeg', 'Leeg'), o('laag', 'Laag'), o('gewoon', 'Gewoon'), o('vol', 'Vol')] },
      { id: 'slaap', naam: 'Slaap', uitleg: 'Hoe goed je sliep', een: true, vorm: 'maan', opties: [o('slecht', 'Slecht'), o('matig', 'Matig'), o('goed', 'Goed'), o('heerlijk', 'Heerlijk')] },
    ],
  },
  {
    naam: 'Lichaam',
    functies: [
      { id: 'temperatuur', naam: 'Temperatuur', uitleg: 'Meting bij het wakker worden', getal: { eenheid: '°C', stap: 0.05, cijfers: 2, van: 34, tot: 42, begin: 36.5 } },
      { id: 'gewicht', naam: 'Gewicht', uitleg: 'In kilo’s', getal: { eenheid: 'kg', stap: 0.1, cijfers: 1, van: 20, tot: 300 } },
      {
        id: 'beweging', naam: 'Beweging', uitleg: 'Van wandelen tot sporten', eigen: true,
        opties: [o('wandelen', 'Wandelen'), o('fietsen', 'Fietsen'), o('hardlopen', 'Hardlopen'), o('kracht', 'Kracht'), o('yoga', 'Yoga'), o('zwemmen', 'Zwemmen')],
      },
      { id: 'medicijnen', naam: 'Pil en medicijnen', uitleg: 'Afvinken wat je hebt genomen', eigen: true, opties: [o('pil', 'Anticonceptiepil'), o('pijnstiller', 'Pijnstiller')] },
      {
        id: 'testen', naam: 'Testen', uitleg: 'Ovulatie- en zwangerschapstest',
        opties: [o('ov-pos', 'Ovulatietest positief', 'ov'), o('ov-neg', 'Ovulatietest negatief', 'ov'), o('zw-pos', 'Zwangerschapstest positief', 'zw'), o('zw-neg', 'Zwangerschapstest negatief', 'zw')],
      },
    ],
  },
  {
    naam: 'Persoonlijk',
    functies: [
      { id: 'zin', naam: 'Zin in seks', uitleg: 'Alleen zichtbaar als je dit aanzet', een: true, opties: [o('weinig', 'Weinig'), o('gewoon', 'Gewoon'), o('veel', 'Veel')] },
      { id: 'seks', naam: 'Seksuele activiteit', uitleg: 'Alleen zichtbaar als je dit aanzet', opties: [o('beschermd', 'Met condoom', 'seks'), o('onbeschermd', 'Zonder condoom', 'seks'), o('solo', 'Solo')] },
      { id: 'notities', naam: 'Notities', uitleg: 'Een paar woorden over je dag', tekst: true },
    ],
  },
];

export const ALLE_FUNCTIES = GROEPEN.flatMap((g) => g.functies);
// Gaat niet vanzelf mee in een bestand om te delen.
export const PERSOONLIJK = ['medicijnen', 'testen', 'zin', 'seks', 'notities'];
// Een snelle start bij de eerste keer. Daarna is alles nog aan te passen.
export const PAKKETTEN = {
  middel: { naam: 'Middel', uitleg: 'Bloedverlies, symptomen, stemming, energie en notities', ids: ['bloedverlies', 'symptomen', 'stemming', 'energie', 'notities'] },
  uitgebreid: { naam: 'Uitgebreid', uitleg: 'Alles, behalve zin in seks en seksuele activiteit', ids: ALLE_FUNCTIES.map((f) => f.id).filter((id) => !['zin', 'seks'].includes(id)) },
  zelf: { naam: 'Zelf kiezen', uitleg: 'Vink hieronder aan wat je wilt', ids: [] },
};
const functie = (id) => ALLE_FUNCTIES.find((f) => f.id === id);
export const isAlleen = (id, keuze) => Boolean(functie(id).opties.find((x) => x.id === keuze)?.alleen);

// In vaste volgorde, zonder dubbele of onbekende, en met wat altijd aan staat.
const opgeschoond = (ids) => ALLE_FUNCTIES.filter((f) => f.altijd || ids.includes(f.id)).map((f) => f.id);

export const nieuweGegevens = (ids = []) => ({
  versie: 3,
  functies: opgeschoond(ids),
  dagen: {},
  eigen: {}, // eigen symptomen, medicijnen en beweging, per functie
  uitgesloten: [], // begindagen van cycli die niet meetellen
  lopend: null, // begindag van een menstruatie die vanzelf per dag wordt aangevuld
  pauze: false, // geen schattingen tonen
  backup: null, // dag van de laatste back-up
  gezien: [], // opvallende veranderingen die al onder de aandacht zijn gebracht
  weergave: 'lijst', // hoe ze haar cycli in de terugblik wil zien
});
export const WEERGAVEN = { lijst: 'Lijst', grafiek: 'Grafiek', kalender: 'Kalender' };

// Zet gegevens van een oudere versie van de app om, stap voor stap.
export function omzetten(oud) {
  let g = oud;
  if (g?.versie === 1) g = { ...g, versie: 2, gezien: [] };
  if (g?.versie === 2) g = { ...g, versie: 3, weergave: 'lijst' };
  return g;
}

export const kiesFuncties = (g, ids) => ({ ...g, functies: opgeschoond(ids) });
export const staatAan = (g, id) => g.functies.includes(id);

export const optiesVan = (g, id) => [...functie(id).opties, ...(g.eigen[id] ?? []).map((e) => ({ ...e, eigen: true }))];

// Wat ze zelf heeft verborgen, hoort nergens meer in beeld.
export const zichtbareOpties = (g, id) => optiesVan(g, id).filter((x) => !x.weg);
// Is er op deze dag meer ingevuld dan menstruatie? Wat uit staat telt niet, want dat ziet ze nergens terug.
export const meerIngevuld = (g, dag) => Object.keys(g.dagen[dag] ?? {}).some((id) => id !== 'menstruatie' && staatAan(g, id));

// Voor snel invullen: wat ze op andere dagen het meest koos, plus wat deze dag al aan staat. De dag zelf telt niet mee
// en de volgorde is vast, zodat er niets verspringt terwijl ze tikt.
export function snelleKeuzes(g, dag, id, n) {
  const telling = {};
  for (const [d, inhoud] of Object.entries(g.dagen)) if (d !== dag) for (const x of inhoud[id] ?? []) telling[x] = (telling[x] ?? 0) + 1;
  const vaakst = zichtbareOpties(g, id).filter((x) => !x.alleen).sort((a, b) => (telling[b.id] ?? 0) - (telling[a.id] ?? 0)).slice(0, n).map((x) => x.id);
  const aan = g.dagen[dag]?.[id] ?? [];
  return optiesVan(g, id).filter((x) => x.alleen || vaakst.includes(x.id) || aan.includes(x.id));
}

export function voegEigenToe(g, id, tekst) {
  const naam = tekst.trim().slice(0, 40);
  const zelfde = optiesVan(g, id).find((x) => x.naam.toLowerCase() === naam.toLowerCase());
  if (!naam || (zelfde && !zelfde.weg)) return g;
  const lijst = g.eigen[id] ?? [];
  const nieuw = zelfde ? lijst.map((e) => (e.id === zelfde.id ? { id: e.id, naam } : e)) : [...lijst, { id: `e-${crypto.randomUUID()}`, naam }];
  return { ...g, eigen: { ...g.eigen, [id]: nieuw } };
}

// Verborgen in plaats van gewist: eerdere dagen blijven zo kloppen.
export const verbergEigen = (g, id, eigenId) => ({ ...g, eigen: { ...g.eigen, [id]: g.eigen[id].map((e) => (e.id === eigenId ? { ...e, weg: true } : e)) } });

export function zetWaarde(g, dag, id, waarde) {
  const { [id]: _, ...rest } = g.dagen[dag] ?? {};
  const leeg = waarde == null || waarde === '' || waarde === false || (Array.isArray(waarde) && !waarde.length);
  const nieuw = leeg ? rest : { ...rest, [id]: waarde };
  const { [dag]: __, ...dagen } = g.dagen;
  if (Object.keys(nieuw).length) dagen[dag] = nieuw;
  return { ...g, dagen };
}

// Eén tik op een keuze: aan of uit.
export function kies(g, dag, id, keuze, nu) {
  const f = functie(id);
  const paar = f.opties.find((x) => x.id === keuze)?.paar;
  const had = g.dagen[dag]?.[id] ?? [];
  if (had.includes(keuze)) return zetWaarde(g, dag, id, had.filter((x) => x !== keuze));
  const blijft = f.een || isAlleen(id, keuze) ? [] : had.filter((x) => !isAlleen(id, x)).filter((x) => !paar || f.opties.find((y) => y.id === x)?.paar !== paar);
  const nieuw = zetWaarde(g, dag, id, [...blijft, keuze]);
  // Bloedverlies kiezen is meteen ook menstruatie; spotting juist niet.
  return id === 'bloedverlies' ? zetMenstruatie(nieuw, dag, keuze !== 'spotting', nu) : nieuw;
}

const heeft = (g, dag) => Boolean(g.dagen[dag]?.menstruatie);

export function zetMenstruatie(g, dag, aan, nu) {
  if (dag > nu || heeft(g, dag) === aan) return g;
  if (!aan) {
    let uit = zetWaarde(g, dag, 'menstruatie', null);
    if (!uit.dagen[dag]?.bloedverlies?.includes('spotting')) uit = zetWaarde(uit, dag, 'bloedverlies', null);
    if (!g.lopend || dag < g.lopend) return uit;
    // Begon ze toch een dag later, dan loopt de menstruatie vanaf die dag gewoon door.
    return { ...uit, lopend: dag === g.lopend && heeft(uit, plus(dag, 1)) ? plus(dag, 1) : null };
  }
  // Dichtbij een menstruatie hoort deze dag daarbij; één dag ertussen mag, net als in 'periodes'.
  if ([-2, -1, 1, 2].some((n) => heeft(g, plus(dag, n)))) return hervat(zetWaarde(g, dag, 'menstruatie', true), nu);
  // Een nieuw begin: vul de gebruikelijke duur in, zodat één tik genoeg is.
  // Vult ze een oudere maand aan, dan blijft een menstruatie van nu gewoon meelopen.
  const nieuw = vul(zetWaarde({ ...g, lopend: dag }, dag, 'menstruatie', true), dag, nu);
  return { ...nieuw, lopend: nieuw.lopend ?? g.lopend };
}

// Zet ze vandaag weer aan na een vergissing, dan loopt de menstruatie door tot de gebruikelijke duur.
function hervat(g, nu) {
  const { start, eind } = periodes(g).at(-1);
  return !g.lopend && eind === nu && verschil(start, nu) + 1 < gebruikelijkeDuur(g) ? { ...g, lopend: start } : g;
}

// Vult aan na de laatste dag die al aan staat, zodat een dag die ze uitzette uit blijft.
function vul(g, vanaf, nu) {
  const duur = gebruikelijkeDuur(g);
  let nieuw = g;
  for (let dag = plus(vanaf, 1); dag <= nu && verschil(g.lopend, dag) < duur; dag = plus(dag, 1)) {
    if (!g.dagen[dag]?.bloedverlies?.includes('spotting')) nieuw = zetWaarde(nieuw, dag, 'menstruatie', true);
  }
  return { ...nieuw, lopend: verschil(g.lopend, nu) + 1 < duur ? g.lopend : null };
}

// Bij het openen op een nieuwe dag: een lopende menstruatie schuift vanzelf mee.
export const bijwerken = (g, nu) => (g.lopend && g.lopend <= nu ? vul(g, periodes(g).findLast((p) => p.eind >= g.lopend)?.eind ?? g.lopend, nu) : g);

// Een teruggezette back-up moet helemaal kloppen voordat hij iets vervangt: ook de datums, en de soort van elke waarde.
export function controleer(oud) {
  const g = omzetten(oud);
  const object = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  const tekst = (x) => typeof x === 'string';
  const teksten = (x) => Array.isArray(x) && x.every(tekst);
  const datum = (x) => tekst(x) && /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x)) && plus(x, 0) === x;
  const past = (id, w) => {
    const f = ALLE_FUNCTIES.find((x) => x.id === id);
    if (id === 'menstruatie') return w === true;
    if (f?.getal) return Number.isFinite(w) && w >= f.getal.van && w <= f.getal.tot;
    if (f?.tekst) return tekst(w);
    return Boolean(f?.opties) && teksten(w);
  };
  const goed =
    object(g) && g.versie === 3 && tekst(g.weergave) && Object.hasOwn(WEERGAVEN, g.weergave) && typeof g.pauze === 'boolean' &&
    teksten(g.gezien) && teksten(g.functies) && Array.isArray(g.uitgesloten) && g.uitgesloten.every(datum) &&
    [g.lopend, g.backup].every((d) => d === null || datum(d)) && object(g.eigen) && object(g.dagen) &&
    Object.entries(g.eigen).every(([id, lijst]) => ALLE_FUNCTIES.find((f) => f.id === id)?.eigen && Array.isArray(lijst) && lijst.every((e) => object(e) && tekst(e.id) && tekst(e.naam))) &&
    Object.entries(g.dagen).every(([dag, inhoud]) => datum(dag) && object(inhoud) && Object.entries(inhoud).every(([id, w]) => past(id, w)));
  if (!goed) throw new Error('Onbekende vorm van de gegevens.');
  return kiesFuncties(g, g.functies);
}

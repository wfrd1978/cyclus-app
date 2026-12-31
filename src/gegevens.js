// Wat de app kan bijhouden, en alle regels voor het wijzigen van de gegevens. Elke functie geeft
// nieuwe gegevens terug en laat de oude ongemoeid. Eén lijst stuurt het keuzescherm én het invulscherm.
// Verander nooit een bestaand id: dat staat in de gegevens van gebruiksters.
import { gebruikelijkeDuur } from './cyclus.js';
import { plus, verschil } from './datum.js';

const o = (id, naam, paar) => ({ id, naam, paar });

export const GROEPEN = [
  {
    naam: 'Cyclus',
    functies: [
      { id: 'menstruatie', naam: 'Menstruatie', uitleg: 'Kalender en schatting van de volgende', altijd: true },
      {
        id: 'bloedverlies', naam: 'Bloedverlies', uitleg: 'Van spotting tot heel hevig', basis: true, een: true, vorm: 'maat',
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
        id: 'symptomen', naam: 'Symptomen', uitleg: 'Zoals buikkrampen; ook eigen symptomen', basis: true, eigen: true,
        opties: [
          o('buikkrampen', 'Buikkrampen'), o('hoofdpijn', 'Hoofdpijn'), o('rugpijn', 'Rugpijn'), o('vermoeid', 'Vermoeid'),
          o('opgeblazen', 'Opgeblazen'), o('borsten', 'Gevoelige borsten'), o('puistjes', 'Puistjes'), o('trek', 'Veel trek'),
          o('migraine', 'Migraine'), o('misselijk', 'Misselijk'), o('duizelig', 'Duizelig'), o('spierpijn', 'Spierpijn'),
          o('diarree', 'Diarree'), o('verstopping', 'Verstopping'), o('geen-trek', 'Weinig trek'), o('opvliegers', 'Opvliegers'),
          o('vocht', 'Vocht vasthouden'), o('eisprongpijn', 'Pijn bij de eisprong'),
        ],
      },
      {
        id: 'stemming', naam: 'Stemming', uitleg: 'Meer dan één mag', basis: true, vorm: 'gezicht',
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
const functie = (id) => ALLE_FUNCTIES.find((f) => f.id === id);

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
  const blijft = f.een ? [] : had.filter((x) => !paar || f.opties.find((y) => y.id === x)?.paar !== paar);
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
    return g.lopend && dag >= g.lopend ? { ...uit, lopend: null } : uit;
  }
  // Dichtbij een menstruatie hoort deze dag daarbij; één dag ertussen mag, net als in 'periodes'.
  if ([-2, -1, 1, 2].some((n) => heeft(g, plus(dag, n)))) return zetWaarde(g, dag, 'menstruatie', true);
  // Een nieuw begin: vul de gebruikelijke duur in, zodat één tik genoeg is.
  // Vult ze een oudere maand aan, dan blijft een menstruatie van nu gewoon meelopen.
  const nieuw = vul({ ...g, lopend: dag }, nu);
  return { ...nieuw, lopend: nieuw.lopend ?? g.lopend };
}

function vul(g, nu) {
  const duur = gebruikelijkeDuur(g);
  let nieuw = g;
  let dag = g.lopend;
  for (let i = 0; i < duur && dag <= nu; i++, dag = plus(dag, 1)) nieuw = zetWaarde(nieuw, dag, 'menstruatie', true);
  return { ...nieuw, lopend: verschil(g.lopend, nu) + 1 < duur ? g.lopend : null };
}

// Bij het openen op een nieuwe dag: een lopende menstruatie schuift vanzelf mee.
export const bijwerken = (g, nu) => (g.lopend && g.lopend <= nu ? vul(g, nu) : g);

// Een teruggezette back-up moet de juiste vorm hebben voordat hij iets vervangt.
export function controleer(oud) {
  const g = omzetten(oud);
  const object = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  const goed =
    object(g) && g.versie === 3 && Object.hasOwn(WEERGAVEN, g.weergave) && Array.isArray(g.gezien) && Array.isArray(g.functies) && Array.isArray(g.uitgesloten) && object(g.eigen) && object(g.dagen) &&
    Object.values(g.eigen).every(Array.isArray) &&
    Object.entries(g.dagen).every(([dag, inhoud]) => /^\d{4}-\d\d-\d\d$/.test(dag) && object(inhoud));
  if (!goed) throw new Error('Onbekende vorm van de gegevens.');
  return kiesFuncties(g, g.functies);
}

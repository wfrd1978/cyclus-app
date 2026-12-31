// Symptomen, stemmingen en bloedverlies uit de export van een andere app: herkennen, vertalen en toevoegen.
import { isAlleen, kiesFuncties, optiesVan, voegEigenToe } from './gegevens.js';
import { datumSoort, tabellenVan } from './importeren.js';

const KOLOM = /symptom|klacht|mood|stemming/i;
const DATUM = /date|datum|^day|^dag/i;

// De eerste regel die past telt; daarom staan de bijzondere gevallen vóór de algemene.
const WOORDEN = [
  ['symptomen', 'eisprongpijn', /ovulationpain|mittelschmerz/],
  ['symptomen', 'migraine', /migraine/],
  ['symptomen', 'hoofdpijn', /headache/],
  ['symptomen', 'rugpijn', /back(ache|pain)/],
  ['symptomen', 'borsten', /breast/],
  ['symptomen', 'spierpijn', /muscle|bodyache|legcramp/],
  ['symptomen', 'buikkrampen', /cramp|abdominalpain|stomachache|buikpijn/],
  ['symptomen', 'vermoeid', /fatigue|tired|exhaust/],
  ['symptomen', 'opgeblazen', /bloat/],
  ['symptomen', 'puistjes', /acne|pimple|breakout/],
  ['symptomen', 'geen-trek', /(no|low|loss|lossof|poor|decreased)appetite/],
  ['symptomen', 'trek', /appetite|craving|hungry/],
  ['symptomen', 'misselijk', /nause/],
  ['symptomen', 'duizelig', /dizz/],
  ['symptomen', 'diarree', /diarr/],
  ['symptomen', 'verstopping', /constipat/],
  ['symptomen', 'opvliegers', /hotfl[au]sh/],
  ['symptomen', 'vocht', /waterretention/],
  ['stemming', 'verdrietig', /^(sad|sadness|unhappy|tearful)$/],
  ['stemming', 'blij', /^(happy|happiness|joyful|cheerful)$/],
  ['stemming', 'rustig', /^(calm|relaxed|peaceful)$/],
  ['stemming', 'gevoelig', /^(sensitive|emotional)$/],
  ['stemming', 'onzeker', /^insecure$/],
  ['stemming', 'prikkelbaar', /^(irritab|irritated)/],
  ['stemming', 'gespannen', /^(stress|anxi|nervous|tense)/],
  ['stemming', 'somber', /^(depress|gloomy)/],
];
// Komt niet voor in de lijst van Cyclus: wordt een eigen symptoom, met een Nederlandse naam als dat kan.
const VERTALING = {
  insomnia: 'Slapeloosheid', fever: 'Koorts', chills: 'Rillingen', itching: 'Jeuk', gas: 'Winderig', moodswings: 'Stemmingswisselingen',
  jointpain: 'Gewrichtspijn', hairloss: 'Haaruitval', dryskin: 'Droge huid', angry: 'Boos', pelvicpain: 'Bekkenpijn', vomiting: 'Overgeven',
};

const kaal = (t) => t.normalize('NFD').toLowerCase().replace(/[^\p{L}]/gu, '');
// 'lowerBackPain' en 'lower_back_pain' worden 'Lower back pain'.
const leesbaar = (t) => {
  const w = t.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').replace(/[_-]+/g, ' ').trim().toLowerCase();
  return w.charAt(0).toUpperCase() + w.slice(1);
};

// Eén tekst met komma's, een lijst, of een lijst als tekst: apps doen het allemaal anders.
function losseNamen(w) {
  if (typeof w === 'string' && /^\s*[[{]/.test(w)) {
    try {
      return losseNamen(JSON.parse(w));
    } catch {
      return [];
    }
  }
  if (Array.isArray(w)) return w.flatMap((x) => losseNamen(x && typeof x === 'object' ? (x.name ?? x.type ?? x.id ?? '') : x));
  if (w && typeof w === 'object') return Object.keys(w).filter((k) => w[k]);
  if (typeof w !== 'string') return [];
  // Een cijfer erachter is de sterkte; die houdt Cyclus niet bij.
  return w.split(/[,;|#\n]+/).map((x) => x.replace(/[\s:=]*\d*\s*$/, '').trim()).filter((x) => /\p{L}/u.test(x));
}

function plaats(g, bron) {
  const k = kaal(bron);
  for (const functie of ['symptomen', 'stemming']) {
    const zelfde = optiesVan(g, functie).find((x) => kaal(x.naam) === k);
    if (zelfde) return { functie, id: zelfde.weg ? null : zelfde.id, naam: zelfde.naam };
  }
  const [functie, id] = WOORDEN.find(([, , past]) => past.test(k)) ?? [];
  if (id) return { functie, id, naam: optiesVan(g, functie).find((x) => x.id === id).naam };
  return { functie: 'symptomen', id: null, naam: (VERTALING[k] ?? leesbaar(bron)).slice(0, 40).trim() };
}

// De tabel met per dag een waarde in een passende kolom; van dubbele tabellen die met de meeste dagen.
function perDag(bestanden, kolom, lees, nu) {
  let beste = [];
  for (const { rijen } of tabellenVan(bestanden)) {
    const kolommen = [...new Set(rijen.flatMap(Object.keys))];
    const datumKolom = kolommen.find((k) => DATUM.test(k));
    const passend = kolommen.filter((k) => kolom.test(k) && k !== datumKolom);
    const lezer = datumKolom && passend.length && datumSoort(rijen.map((r) => r[datumKolom]));
    if (!lezer) continue;
    const gevonden = rijen
      .map((r) => ({ dag: lezer(r[datumKolom]), waarden: passend.flatMap((k) => lees(r[k])) }))
      .filter((r) => r.dag && r.dag <= nu && r.dag > '1950' && r.waarden.length);
    if (gevonden.length > beste.length) beste = gevonden;
  }
  return beste;
}

export function vindSymptomen(bestanden, g, nu) {
  const lijst = new Map();
  for (const { dag, waarden } of perDag(bestanden, KOLOM, losseNamen, nu)) {
    for (const bron of waarden) {
      const p = plaats(g, bron);
      const sleutel = `${p.functie}-${p.id ?? kaal(p.naam)}`;
      const regel = lijst.get(sleutel) ?? { ...p, sleutel, bronnen: new Set(), dagen: new Set() };
      regel.bronnen.add(leesbaar(bron));
      regel.dagen.add(dag);
      lijst.set(sleutel, regel);
    }
  }
  return [...lijst.values()].map((r) => ({ ...r, bronnen: [...r.bronnen], dagen: [...r.dagen].sort() })).sort((a, b) => b.dagen.length - a.dagen.length);
}

// Zet de functie aan, maakt eigen symptomen aan en vult de dagen aan. Wat er al staat, blijft staan.
export function neemSymptomenOver(g, lijst) {
  let nieuw = g;
  // Eén kopie vooraf: per waarde alles kopiëren duurt bij jaren aan gegevens te lang.
  const alles = { ...g.dagen };
  for (const { functie, id, naam, dagen } of lijst) {
    if (!nieuw.functies.includes(functie)) nieuw = kiesFuncties(nieuw, [...nieuw.functies, functie]);
    if (!id) nieuw = voegEigenToe(nieuw, functie, naam);
    const keuze = id ?? optiesVan(nieuw, functie).find((x) => x.naam.toLowerCase() === naam.toLowerCase()).id;
    for (const dag of dagen) {
      const had = alles[dag]?.[functie] ?? [];
      if (had.includes(keuze) || (had.length && isAlleen(functie, keuze))) continue;
      alles[dag] = { ...alles[dag], [functie]: [...had.filter((x) => !isAlleen(functie, x)), keuze] };
    }
  }
  return { ...nieuw, dagen: alles };
}

// ---------- Bloedverlies ----------

const VLOED = /^(flow|bleeding|vloed|bloedverlies)/i;
const STERKTE = [
  ['spotting', /spot/],
  ['zeer-hevig', /veryheavy|heelhevig/],
  ['hevig', /heavy|hevig/],
  ['gemiddeld', /medium|moderate|normal|gewoon|gemiddeld/],
  ['licht', /light|licht/],
];
// Vier niveaus in cijfers, zoals in My Calendar: 1 is het lichtst, 4 het hevigst.
const CIJFERS = { 1: 'licht', 2: 'gemiddeld', 3: 'hevig', 4: 'zeer-hevig' };
const leesVloed = (w) => (w == null || typeof w === 'object' || /^\s*(0|false|no|none|geen|null)?\s*$/i.test(String(w)) ? [] : [String(w).trim().slice(0, 40)]);

// Per niveau de dagen. Met een voorstel als het woord bekend is, of als alle niveaus cijfers van 1 tot en met 4 zijn.
export function vindBloedverlies(bestanden, nu) {
  const niveaus = new Map();
  for (const { dag, waarden } of perDag(bestanden, VLOED, leesVloed, nu)) {
    const w = waarden[0];
    niveaus.set(w, [...(niveaus.get(w) ?? []), dag]);
  }
  const cijfers = [...niveaus.keys()].every((w) => CIJFERS[w]);
  const voorstel = (w) => (cijfers ? CIJFERS[w] : (STERKTE.find(([, past]) => past.test(kaal(w)))?.[0] ?? ''));
  return [...niveaus]
    .map(([waarde, dagen]) => ({ waarde, dagen: dagen.sort(), voorstel: voorstel(waarde) }))
    .sort((a, b) => a.waarde.localeCompare(b.waarde, 'nl', { numeric: true }));
}

// 'keuzes': per niveau de sterkte in Cyclus. Verandert niets aan de menstruaties zelf: die komen uit de vorige app.
export function neemBloedverliesOver(g, niveaus, keuzes) {
  let nieuw = g;
  const alles = { ...g.dagen };
  for (const { waarde, dagen } of niveaus) {
    if (!keuzes[waarde]) continue;
    if (!nieuw.functies.includes('bloedverlies')) nieuw = kiesFuncties(nieuw, [...nieuw.functies, 'bloedverlies']);
    for (const dag of dagen) if (!alles[dag]?.bloedverlies) alles[dag] = { ...alles[dag], bloedverlies: [keuzes[waarde]] };
  }
  return nieuw === g && Object.keys(alles).every((d) => alles[d] === g.dagen[d]) ? g : { ...nieuw, dagen: alles };
}

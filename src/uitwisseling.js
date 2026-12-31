// Gegevens meenemen naar een andere app, als CSV: één regel per dag. Voor drip precies in de vorm die drip inleest,
// en anders een algemene vorm met gangbare Engelse kolomnamen.
import { ALLE_FUNCTIES, isAlleen, optiesVan } from './gegevens.js';

export const APPS = {
  drip: { naam: 'drip', uitleg: 'Gratis app voor iPhone en Android die je gegevens ook op je telefoon houdt' },
  algemeen: { naam: 'Een andere app', uitleg: 'Algemeen CSV-bestand. Kijk of je nieuwe app dat kan inlezen' },
};

const cel = (w) => (/[",;\n\r\t]/.test(w) ? `"${w.replaceAll('"', '""')}"` : w);
const csv = (kolommen, rijen) => [kolommen, ...rijen.map((r) => kolommen.map((k) => String(r[k] ?? '')))].map((r) => r.map(cel).join(',')).join('\r\n') + '\r\n';
const naamVan = (g, id, keuze) => optiesVan(g, id).find((x) => x.id === keuze)?.naam ?? keuze;
const functieVan = (id) => ALLE_FUNCTIES.find((f) => f.id === id);

// Per dag alleen wat ze heeft gekozen om mee te nemen.
const dagenMet = (g, delen) =>
  Object.keys(g.dagen)
    .sort()
    .map((dag) => ({ dag, w: Object.fromEntries(Object.entries(g.dagen[dag]).filter(([id]) => delen.includes(id))) }))
    .filter(({ w }) => Object.keys(w).length);

// ---------- Algemeen ----------

const KOLOMMEN = {
  menstruatie: 'menstruation', bloedverlies: 'flow', afscheiding: 'discharge', symptomen: 'symptoms', stemming: 'mood', energie: 'energy', slaap: 'sleep',
  temperatuur: 'temperature', gewicht: 'weight', beweging: 'exercise', medicijnen: 'medication', testen: 'tests', zin: 'desire', seks: 'sex', notities: 'notes',
};
// Een rekenblad ziet een cel met dit begin als formule. Een aanhalingsteken ervoor maakt er gewone tekst van.
const veilig = (tekst) => (/^[=+@\-\t\r]/.test(tekst) ? `'${tekst}` : tekst);

function algemeen(g, delen) {
  const kolommen = Object.keys(KOLOMMEN).filter((id) => delen.includes(id));
  const waarde = (id, w) => (w === true ? 'yes' : typeof w === 'number' ? w : veilig(Array.isArray(w) ? w.map((x) => naamVan(g, id, x)).join(', ') : w));
  const rijen = dagenMet(g, delen).map(({ dag, w }) => ({ date: dag, ...Object.fromEntries(Object.entries(w).map(([id, x]) => [KOLOMMEN[id], waarde(id, x)])) }));
  return '\ufeff' + csv(['date', ...kolommen.map((id) => KOLOMMEN[id])], rijen); // Het begin helpt Excel de accenten goed te lezen.
}

// ---------- drip ----------

const STERKTE = { spotting: 0, licht: 1, gemiddeld: 2, hevig: 3, 'zeer-hevig': 3 };
const PIJN = { buikkrampen: 'cramps', eisprongpijn: 'ovulationPain', hoofdpijn: 'headache', rugpijn: 'backache', misselijk: 'nausea', borsten: 'tenderBreasts', migraine: 'migraine' };
const STEMMING = { blij: 'happy', verdrietig: 'sad', gespannen: 'stressed', rustig: 'balanced' };
// Gevoel, structuur en de waarde die drip daaruit afleidt.
const SLIJM = { droog: [0, 0, 0], plakkerig: [1, 1, 3], romig: [1, 1, 3], waterig: [3, 0, 4], eiwit: [3, 2, 4] };
const DRIP = [
  'date', 'temperature.value', 'temperature.exclude', 'bleeding.value', 'bleeding.exclude', 'mucus.feeling', 'mucus.texture', 'mucus.value', 'mucus.exclude', 'note.value', 'desire.value',
  'sex.solo', 'sex.partner', 'sex.condom', 'sex.note', ...Object.values(PIJN).map((x) => `pain.${x}`), 'pain.other', 'pain.note', ...Object.values(STEMMING).map((x) => `mood.${x}`), 'mood.fatigue', 'mood.other', 'mood.note',
];

function dripDag(g, dag, w) {
  const r = { date: dag };
  const extra = []; // Wat drip niet kent, komt als tekst in de notitie.
  const overig = (functie, rij) => rij.map((x) => naamVan(g, functie, x)).join(', ');
  const sterkte = w.bloedverlies?.[0];
  if (w.menstruatie || sterkte) {
    r['bleeding.value'] = STERKTE[sterkte] ?? STERKTE.gemiddeld;
    r['bleeding.exclude'] = !w.menstruatie; // Spotting begint in drip anders een nieuwe cyclus.
  }
  if (w.temperatuur) Object.assign(r, { 'temperature.value': w.temperatuur, 'temperature.exclude': false });
  const slijm = SLIJM[w.afscheiding?.[0]];
  // Drip berekent hier vruchtbaarheid mee. De keuzes van Cyclus zijn daar niet precies genoeg voor, dus dit telt niet mee.
  if (slijm) Object.assign(r, { 'mucus.feeling': slijm[0], 'mucus.texture': slijm[1], 'mucus.value': slijm[2], 'mucus.exclude': true });
  else if (w.afscheiding) extra.push(`Afscheiding: ${overig('afscheiding', w.afscheiding)}`);
  if (w.zin) r['desire.value'] = ['weinig', 'gewoon', 'veel'].indexOf(w.zin[0]);
  if (w.seks) {
    if (w.seks.includes('solo')) r['sex.solo'] = true;
    if (w.seks.some((x) => x !== 'solo')) r['sex.partner'] = true;
    if (w.seks.includes('beschermd')) r['sex.condom'] = true;
    if (w.seks.includes('onbeschermd')) r['sex.note'] = 'Zonder condoom';
  }
  const verdeel = (functie, tabel, groep) => {
    const rest = (w[functie] ?? []).filter((x) => {
      if (isAlleen(functie, x)) return !extra.push(naamVan(g, functie, x)); // Geen klachten is geen pijn.
      if (functie === 'symptomen' && x === 'vermoeid') return !(r['mood.fatigue'] = true);
      return tabel[x] ? !(r[`${groep}.${tabel[x]}`] = true) : true;
    });
    if (rest.length) Object.assign(r, { [`${groep}.other`]: true, [`${groep}.note`]: overig(functie, rest) });
  };
  verdeel('symptomen', PIJN, 'pain');
  verdeel('stemming', STEMMING, 'mood');
  for (const id of ['energie', 'slaap', 'beweging', 'medicijnen', 'testen']) if (w[id]) extra.push(`${functieVan(id).naam}: ${overig(id, w[id])}`);
  if (w.gewicht) extra.push(`Gewicht: ${String(w.gewicht).replace('.', ',')} kg`);
  const notitie = [w.notities, ...extra].filter(Boolean).join('\n');
  if (notitie) r['note.value'] = notitie;
  return r;
}

export const maakCsv = (g, delen, app) => (app === 'drip' ? csv(DRIP, dagenMet(g, delen).map(({ dag, w }) => dripDag(g, dag, w))) : algemeen(g, delen));

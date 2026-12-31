// Het leesbare overzicht: welke onderdelen er zijn, wat erin komt te staan, en hoe dat op papier komt.
import { cycli, samenvatting } from './cyclus.js';
import { plus, schrijf } from './datum.js';
import { ALLE_FUNCTIES, optiesVan, PERSOONLIJK, staatAan, zichtbareOpties } from './gegevens.js';
import { DEEL, dagenInBeeld, FASEN, gemiddeldPerFase, isSchaal, patroon, perFase, verloop, wijktAf, zinOver } from './inzicht.js';
import { opvallend } from './opvallend.js';
import { A4, breedte, kentAlles, nieuwDocument, regels } from './pdf.js';

export const PERIODEN = { 6: 'Half jaar', 12: 'Jaar', alles: 'Alles' };
const VOORAF = ['bloedverlies', 'symptomen']; // Naast de cyclus zelf: hier vraagt een huisarts meestal naar.

const lang = (d) => schrijf(d, { day: 'numeric', month: 'long', year: 'numeric' });
const kortMetJaar = (d) => schrijf(d, { day: 'numeric', month: 'short', year: 'numeric' });
const dagen = (n) => `${n} ${n === 1 ? 'dag' : 'dagen'}`;

// Alleen onderdelen waar iets in staat. 'aan' is het voorstel: persoonlijke zaken kiest ze zelf.
export function onderdelen(g, nu) {
  const alle = cycli(g);
  return [
    alle.length > 1 && { id: 'cijfers', naam: 'Je cyclus in cijfers', uitleg: 'Gebruikelijke lengte en duur', aan: true },
    alle.length && { id: 'cycli', naam: 'Je menstruaties', uitleg: 'Elke menstruatie met datum en lengte', aan: true },
    opvallend(g, nu).length && { id: 'opvalt', naam: 'Wat opvalt', uitleg: 'Veranderingen die de app ziet', aan: true },
    ...metInhoud(g).map((f) => ({ id: f.id, naam: f.naam, uitleg: PERSOONLIJK.includes(f.id) ? 'Persoonlijk, staat daarom uit' : '', aan: VOORAF.includes(f.id) })),
  ].filter(Boolean);
}

export const metInhoud = (g) =>
  ALLE_FUNCTIES.filter((f) => (f.opties || f.getal || f.tekst) && staatAan(g, f.id) && Object.values(g.dagen).some((d) => (f.opties ? zichtbareOpties(g, f.id).some((x) => d[f.id]?.includes(x.id)) : d[f.id])));

// ---------- Papier ----------

const INKT = '#2a2036';
const ZACHT = '#645972';
const ROOD = '#b8323a';
const RUST = '#d3cbdd';
const LIJN = '#dcd6e4';
const AUBERGINE = '#3d2a55';
const TRAP = ['#b9a3d3', '#9072b5', '#674894', '#3d2a55'];
const KANT = 48;
const BREED = A4.breed - 2 * KANT;
const ONDER = A4.hoog - 56;

function papier(titel) {
  const doc = nieuwDocument(titel);
  let y = 0;
  const p = {
    doc,
    get y() { return y; },
    omlaag: (n) => (y += n),
    // Begint een nieuwe pagina als er geen plek meer is voor wat bij elkaar hoort.
    ruimte(n) {
      if (doc.paginas.length && y + n <= ONDER) return;
      doc.nieuwePagina();
      y = 52;
    },
    alinea(tekst, { x = KANT, b = BREED, maat = 10, vet = false, hex = INKT, regel = maat * 1.4 } = {}) {
      for (const r of regels(tekst, maat, b, vet)) {
        p.ruimte(regel);
        y += regel;
        doc.tekst(x, y - regel * 0.25, r, { maat, vet, hex });
      }
    },
    // 'daarna' is de hoogte van het eerste stuk eronder: een kop staat nooit los onderaan.
    kop(tekst, daarna = 60) {
      p.ruimte(44 + daarna);
      y += 24;
      p.alinea(tekst, { maat: 14, vet: true });
      y += 6;
    },
    rechts: (x, yy, tekst, stijl) => doc.tekst(x - breedte(tekst, stijl.maat, stijl.vet), yy, tekst, stijl),
  };
  return p;
}

function kopblok(p, nu, periode) {
  p.ruimte(0);
  const { doc } = p;
  doc.vlak(0, 0, A4.breed, 128, AUBERGINE);
  // De ring van de app, als herkenning.
  for (let i = 0; i < 28; i++) {
    const hoek = (i / 28) * 2 * Math.PI - Math.PI / 2;
    doc.stip(A4.breed - KANT - 38 + Math.cos(hoek) * 38, 64 + Math.sin(hoek) * 38, 2.9, i < 5 ? '#ff9a93' : '#8f80a5');
  }
  doc.tekst(KANT, 62, 'Je cyclusoverzicht', { maat: 26, vet: true, hex: '#ffffff' });
  doc.tekst(KANT, 84, periode, { maat: 11, hex: '#ffffff' });
  doc.tekst(KANT, 100, `Gemaakt op ${lang(nu)} met Cyclus`, { maat: 11, hex: '#d9cfe6' });
  p.omlaag(128 - p.y + 4);
}

function cijfers(p, s) {
  const vak = BREED / 3;
  const rij = [
    s.aantal && [dagen(s.lengte), 'duurt je cyclus meestal'],
    [dagen(s.duur), 'duurt je menstruatie meestal'],
    s.aantal > 1 && [`${s.kortste} tot ${s.langste}`, 'dagen: kortste en langste cyclus'],
  ].filter(Boolean);
  p.kop('Je cyclus in cijfers', 44);
  rij.forEach(([groot, klein], i) => {
    p.doc.tekst(KANT + i * vak, p.y + 22, groot, { maat: 22, vet: true, hex: INKT });
    p.doc.tekst(KANT + i * vak, p.y + 37, klein, { maat: 9, hex: ZACHT });
  });
  p.omlaag(42);
  if (s.aantal) p.alinea(`Berekend over ${s.aantal === 1 ? 'je laatste hele cyclus' : `je laatste ${s.aantal} hele cycli`}.`, { maat: 9, hex: ZACHT });
}

function legenda(p, delen) {
  let x = KANT;
  p.ruimte(18);
  for (const [naam, hex] of delen) {
    p.doc.stip(x + 4, p.y + 7, 3.6, hex);
    p.doc.tekst(x + 12, p.y + 10, naam, { maat: 9, hex: ZACHT });
    x += 26 + breedte(naam, 9);
  }
  p.omlaag(18);
}

function menstruaties(p, alle) {
  const links = 150;
  const vak = BREED - links - 74;
  const hele = alle.map((c) => c.lengte ?? c.duur);
  const stap = Math.min(7, vak / Math.min(60, Math.max(28, ...hele)));
  p.kop('Je menstruaties');
  legenda(p, [['Menstruatie', ROOD], ['Rest van de cyclus', RUST]]);
  for (const c of [...alle].reverse()) {
    p.ruimte(32);
    p.doc.lijn([[KANT, p.y], [KANT + BREED, p.y]], LIJN, 0.6);
    const tot = plus(c.start, c.duur - 1);
    p.doc.tekst(KANT, p.y + 14, kortMetJaar(c.start), { maat: 10, vet: true, hex: INKT });
    p.doc.tekst(KANT, p.y + 26, `${c.duur > 1 ? `tot en met ${schrijf(tot, { day: 'numeric', month: 'short' })}, ` : ''}${dagen(c.duur)}`, { maat: 9, hex: ZACHT });
    for (let i = 0; i < Math.min(60, c.lengte ?? c.duur); i++) p.doc.stip(KANT + links + (i + 0.5) * stap, p.y + 16, stap * (i < c.duur ? 0.42 : 0.28), i < c.duur ? ROOD : RUST);
    p.rechts(KANT + BREED, p.y + 14, c.lengte ? dagen(c.lengte) : 'loopt nog', { maat: 10, vet: Boolean(c.lengte), hex: c.lengte ? INKT : ZACHT });
    if (c.uitgesloten) p.rechts(KANT + BREED, p.y + 26, 'telt niet mee', { maat: 9, hex: ZACHT });
    p.omlaag(32);
  }
}

function opvalt(p, lijst) {
  p.kop('Wat opvalt');
  for (const x of lijst) {
    p.ruimte(40);
    p.alinea(x.titel, { vet: true });
    p.alinea(x.tekst, { hex: ZACHT });
    p.omlaag(6);
  }
}

// Wanneer iets voorkomt, in woorden.
export const wanneer = (x) => (x.vooral ? `vooral ${DEEL[x.vooral]}` : x.piek ? `het vaakst op dag ${x.piek}` : `laatst op ${kortMetJaar(x.laatst)}`);

function keuzes(p, g, f, beeld, lengte) {
  const alle = zichtbareOpties(g, f.id).map((x) => ({ naam: x.naam, ...patroon(beeld, f.id, x.id) })).filter((x) => x.totaal).sort((a, b) => b.totaal - a.totaal);
  if (!alle.length) return leeg(p, f);
  const tot = Math.max(28, lengte, ...alle.flatMap((x) => Object.keys(x.perDag).map(Number)).filter((nr) => nr <= 60));
  const links = 210;
  const stap = (BREED - links) / tot;
  const met = alle.some((x) => Object.keys(x.perDag).length);
  p.kop(f.naam, 50);
  if (met) p.alinea('Elke rij loopt van dag 1 van je cyclus tot de laatste dag. Hoe groter de stip, hoe vaker.', { maat: 9, hex: ZACHT });
  p.omlaag(4);
  for (const x of alle) {
    const naam = regels(x.naam, 10, links - 16, true);
    const h = 20 + naam.length * 13;
    p.ruimte(h);
    p.doc.lijn([[KANT, p.y], [KANT + BREED, p.y]], LIJN, 0.6);
    naam.forEach((r, i) => p.doc.tekst(KANT, p.y + 14 + i * 13, r, { maat: 10, vet: true, hex: INKT }));
    p.doc.tekst(KANT, p.y + 13 + naam.length * 13, `${dagen(x.totaal)}, ${wanneer(x)}`, { maat: 9, hex: ZACHT });
    const hoogste = Math.max(...Object.values(x.perDag));
    if (Object.keys(x.perDag).length) for (let i = 0; i < tot; i++) p.doc.stip(KANT + links + (i + 0.5) * stap, p.y + h / 2, stap * (x.perDag[i + 1] ? 0.24 + (x.perDag[i + 1] / hoogste) * 0.22 : 0.11), x.perDag[i + 1] ? AUBERGINE : RUST);
    p.omlaag(h);
  }
}

const leeg = (p, f) => {
  p.kop(f.naam, 14);
  p.alinea('In deze periode is hier niets ingevuld.', { hex: ZACHT });
};

function schaal(p, g, f, beeld) {
  const niveaus = optiesVan(g, f.id);
  const ids = niveaus.map((x) => x.id);
  const kleuren = ids.length === 3 ? [TRAP[0], TRAP[2], TRAP[3]] : TRAP;
  const rijen = perFase(beeld, f.id, ids).map((r) => ({ ...r, n: r.aantallen.reduce((a, b) => a + b, 0) })).filter((r) => r.n);
  if (!rijen.length) return leeg(p, f);
  const anders = wijktAf(beeld, f.id, ids);
  p.kop(f.naam, 90);
  if (anders) p.alinea(zinOver(f.id, anders), { maat: 11, vet: true });
  p.omlaag(3);
  legenda(p, niveaus.map((x, i) => [x.naam, kleuren[i]]));
  for (const r of rijen) {
    p.ruimte(34);
    p.doc.tekst(KANT, p.y + 12, r.fase ? FASEN[r.fase] : 'Alle dagen', { maat: 10, vet: !r.fase, hex: INKT });
    p.doc.tekst(KANT, p.y + 24, `${dagen(r.n)}: ${r.aantallen.map((n, i) => (n ? `${n} ${niveaus[i].naam.toLowerCase()}` : '')).filter(Boolean).join(', ')}`, { maat: 8.5, hex: ZACHT });
    let x = KANT + 210;
    r.aantallen.forEach((n, i) => {
      const b = (n / r.n) * (BREED - 210);
      if (n) p.doc.vlak(x, p.y + 7, Math.max(0.5, b - 1.5), 12, kleuren[i]);
      x += b;
    });
    p.omlaag(34);
  }
}

const MATEN = { licht: 4, gemiddeld: 6.5, hevig: 9, 'zeer-hevig': 11.5 };
function bloedverlies(p, g, f, beeld) {
  const sterktes = optiesVan(g, f.id).filter((x) => x.id !== 'spotting');
  const v = verloop(beeld, sterktes.map((x) => x.id));
  const spotting = patroon(beeld, f.id, 'spotting');
  if (!v.rij.length && !spotting.totaal) return leeg(p, f);
  p.kop(f.naam, 90);
  if (v.hevigst) p.alinea(`Je bloedverlies is meestal het hevigst op dag ${v.hevigst}.`, { maat: 11, vet: true });
  if (v.rij.length) {
    const rij = v.rij.slice(0, 9);
    const vak = BREED / 9;
    p.ruimte(66);
    rij.forEach((x, i) => {
      const midden = KANT + (i + 0.5) * vak;
      const naam = sterktes.find((y) => y.id === x.niveau).naam;
      p.doc.stip(midden, p.y + 18, MATEN[x.niveau], ROOD);
      p.doc.tekst(midden - breedte(`Dag ${x.nr}`, 9, true) / 2, p.y + 44, `Dag ${x.nr}`, { maat: 9, vet: true, hex: INKT });
      p.doc.tekst(midden - breedte(naam, 9) / 2, p.y + 56, naam, { maat: 9, hex: ZACHT });
    });
    p.omlaag(64);
    p.alinea(`De gebruikelijke sterkte per dag, over ${v.menstruaties} ${v.menstruaties === 1 ? 'menstruatie' : 'menstruaties'}.`, { maat: 9, hex: ZACHT });
  }
  if (spotting.totaal) p.alinea(`Spotting: ${dagen(spotting.totaal)}, laatst op ${kortMetJaar(spotting.laatst)}.`);
}

function meting(p, f, beeld) {
  const rij = beeld.filter((x) => x.inhoud[f.id]);
  if (!rij.length) return leeg(p, f);
  const w = rij.map((x) => x.inhoud[f.id]);
  const als = (x) => `${x.toFixed(f.getal.cijfers).replace('.', ',')} ${f.getal.eenheid}`;
  const [laag, hoog] = [Math.min(...w), Math.max(...w)];
  p.kop(f.naam, 110);
  if (w.length > 1) {
    p.ruimte(96);
    const begin = rij[0].dag;
    const duur = Date.parse(rij.at(-1).dag) - Date.parse(begin);
    const punten = rij.map((x, i) => [KANT + 4 + ((Date.parse(x.dag) - Date.parse(begin)) / duur) * (BREED - 8), p.y + 66 - ((w[i] - laag) / (hoog - laag || 1)) * 54]);
    p.doc.lijn(punten, AUBERGINE, 1.4);
    p.doc.stip(...punten.at(-1), 3, AUBERGINE);
    p.doc.tekst(KANT, p.y + 86, kortMetJaar(begin), { maat: 9, hex: ZACHT });
    p.rechts(KANT + BREED, p.y + 86, kortMetJaar(rij.at(-1).dag), { maat: 9, hex: ZACHT });
    p.omlaag(92);
  }
  p.alinea(w.length > 1 ? `${w.length} metingen: laagste ${als(laag)}, hoogste ${als(hoog)}, laatste ${als(w.at(-1))}.` : `Eén meting: ${als(w[0])} op ${kortMetJaar(rij[0].dag)}.`);
  const fasen = gemiddeldPerFase(beeld, f.id);
  if (fasen.length) p.alinea(`Gemiddeld ${fasen.map((x) => `${DEEL[x.fase]} ${als(x.gemiddeld)}`).join(', ')}.`);
}

function notities(p, f, beeld) {
  const alle = beeld.filter((x) => x.inhoud[f.id]).reverse();
  if (!alle.length) return leeg(p, f);
  p.kop(f.naam);
  for (const x of alle) {
    p.ruimte(34);
    p.alinea(`${kortMetJaar(x.dag)}${x.nr ? `, dag ${x.nr} van je cyclus` : ''}`, { maat: 9, vet: true, hex: ZACHT });
    p.alinea(x.inhoud[f.id]);
    p.omlaag(7);
  }
}

// Geeft de PDF als bytes. 'periode' is een sleutel van PERIODEN, 'delen' zijn id's uit 'onderdelen'.
export function maakOverzicht(g, nu, { delen, periode }) {
  const aantal = periode === 'alles' ? Infinity : Number(periode);
  const alle = cycli(g).slice(-aantal);
  const beeld = dagenInBeeld(g, aantal);
  const eerste = [alle[0]?.start, beeld[0]?.dag].filter(Boolean).sort()[0] ?? nu;
  const s = samenvatting(g);
  const p = papier('Cyclusoverzicht');
  const gekozen = metInhoud(g).filter((f) => delen.includes(f.id));
  kopblok(p, nu, `Van ${lang(eerste)} tot en met ${lang(nu)}`);
  if (delen.includes('cijfers')) cijfers(p, s);
  if (delen.includes('opvalt')) opvalt(p, opvallend(g, nu));
  if (delen.includes('cycli')) menstruaties(p, alle);
  for (const f of gekozen) {
    if (f.id === 'bloedverlies') bloedverlies(p, g, f, beeld);
    else if (f.tekst) notities(p, f, beeld);
    else if (f.getal) meting(p, f, beeld);
    else if (isSchaal(f.id)) schaal(p, g, f, beeld);
    else keuzes(p, g, f, beeld, s.lengte);
  }
  const teksten = gekozen.flatMap((f) => (f.tekst ? beeld.map((x) => x.inhoud[f.id] ?? '') : (g.eigen[f.id] ?? []).map((x) => x.naam)));
  if (!teksten.every(kentAlles)) {
    p.omlaag(12);
    p.alinea('Letters die dit bestand niet kent, staan er als vraagteken; emoji zijn weggelaten.', { maat: 9, hex: ZACHT });
  }
  const n = p.doc.paginas.length;
  for (let i = 0; i < n; i++) {
    p.doc.opPagina(i, () => {
      p.doc.tekst(KANT, A4.hoog - 28, 'Gebaseerd op wat zelf is ingevuld. Geen medisch advies.', { maat: 8, hex: ZACHT });
      p.rechts(KANT + BREED, A4.hoog - 28, `Pagina ${i + 1} van ${n}`, { maat: 8, hex: ZACHT });
    });
  }
  return p.doc.klaar();
}

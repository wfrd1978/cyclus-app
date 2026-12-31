// Alle rekenregels rond de cyclus. Geen scherm en geen opslag, zodat alles goed te testen is.
import { plus, verschil } from './datum.js';

const STANDAARD_LENGTE = 28;
const STANDAARD_DUUR = 5;
const TERUG = 6; // De laatste zes cycli tellen mee.
const KORTST = 15;
const LANGST = 60; // Langer is waarschijnlijk een vergeten maand.

export const midden = (getallen) => {
  const rij = [...getallen].sort((a, b) => a - b);
  const half = rij.length / 2;
  return Math.round(rij.length % 2 ? rij[Math.floor(half)] : (rij[half - 1] + rij[half]) / 2);
};

// Aaneengesloten menstruaties. Eén dag ertussen zonder bloeding hoort er nog bij.
export function periodes(g) {
  const uit = [];
  for (const dag of Object.keys(g.dagen).filter((d) => g.dagen[d].menstruatie).sort()) {
    const laatste = uit.at(-1);
    if (laatste && verschil(laatste.eind, dag) <= 2) laatste.eind = dag;
    else uit.push({ start: dag, eind: dag });
  }
  return uit;
}

export function cycli(g) {
  return periodes(g).map((p, i, alle) => {
    const lengte = alle[i + 1] ? verschil(p.start, alle[i + 1].start) : null;
    return {
      ...p,
      lengte,
      duur: verschil(p.start, p.eind) + 1,
      uitgesloten: g.uitgesloten.includes(p.start),
      telt: lengte !== null && lengte >= KORTST && lengte <= LANGST && !g.uitgesloten.includes(p.start),
    };
  });
}

export function gebruikelijkeDuur(g) {
  const af = cycli(g).filter((c) => c.lengte !== null && !c.uitgesloten).slice(-TERUG);
  return af.length ? midden(af.map((c) => c.duur)) : STANDAARD_DUUR;
}

// Middelste waarde in plaats van gemiddelde: één rare maand trekt de schatting zo niet scheef.
export function samenvatting(g) {
  const mee = cycli(g).filter((c) => c.telt).slice(-TERUG).map((c) => c.lengte);
  return {
    aantal: mee.length,
    lengte: mee.length ? midden(mee) : STANDAARD_LENGTE,
    duur: gebruikelijkeDuur(g),
    kortste: mee.length ? Math.min(...mee) : null,
    langste: mee.length ? Math.max(...mee) : null,
  };
}

// ---------- Leren van de eigen cycli ----------

// De gewone rekenwijze staat vooraan. De andere passen beter bij een cyclus die verschuift of juist heel vast is.
const gewogen = (rij) => {
  let [som, gewicht] = [0, 0];
  rij.forEach((l, i) => {
    const w = 0.7 ** (rij.length - 1 - i);
    som += l * w;
    gewicht += w;
  });
  return Math.round(som / gewicht);
};
const REKENWIJZEN = [
  { uitleg: 'je laatste zes cycli', reken: (rij) => midden(rij.slice(-TERUG)) },
  { uitleg: 'je laatste drie cycli', reken: (rij) => midden(rij.slice(-3)) },
  { uitleg: 'je laatste twaalf cycli', reken: (rij) => midden(rij.slice(-12)) },
  { uitleg: 'al je cycli, waarbij de nieuwste het zwaarst tellen', reken: gewogen },
];
const EERST = 3; // Vanaf de vierde cyclus is er genoeg om een schatting na te rekenen.
const GENOEG = 4; // Zoveel nagerekende schattingen voordat de app van rekenwijze wisselt.
const gemiddeld = (rij) => rij.reduce((a, b) => a + b, 0) / rij.length;

// Rekent terug: wat had elke rekenwijze voorspeld, met alleen wat toen bekend was, en hoeveel dagen zat dat ernaast?
export function leer(g) {
  const lengtes = cycli(g).filter((c) => c.telt).map((c) => c.lengte);
  if (!lengtes.length) return { lengte: STANDAARD_LENGTE, fouten: [], uitleg: '' };
  const toetsen = lengtes.map((_, i) => i).slice(EERST).slice(-12);
  const met = REKENWIJZEN.map((r) => ({ ...r, fouten: toetsen.map((i) => Math.abs(r.reken(lengtes.slice(0, i)) - lengtes[i])) }));
  let beste = met[0];
  if (toetsen.length >= GENOEG) {
    // Alleen wisselen als het duidelijk beter is, anders springt de schatting heen en weer door toeval.
    for (const m of met.slice(1)) if (gemiddeld(m.fouten) < gemiddeld(met[0].fouten) * 0.85 && gemiddeld(m.fouten) < gemiddeld(beste.fouten)) beste = m;
  }
  return { lengte: beste.reken(lengtes), fouten: beste.fouten, uitleg: beste.uitleg, ernaast: beste.fouten.length ? gemiddeld(beste.fouten) : null };
}

// De marge volgt uit hoe ver eerdere schattingen ernaast zaten: vier van de vijf keer viel het daarbinnen.
function margeVan(s, fouten) {
  if (s.aantal < 2) return 3;
  if (fouten.length < EERST) return Math.max(1, Math.ceil((s.langste - s.kortste) / 2));
  return Math.max(1, [...fouten].sort((a, b) => a - b)[Math.ceil(fouten.length * 0.8) - 1]);
}

const venster = (start, duur) => ({
  van: start,
  tot: plus(start, duur - 1),
  eisprong: plus(start, -14),
  vruchtbaarVan: plus(start, -19),
  vruchtbaarTot: plus(start, -13),
});

export function schatting(g, nu) {
  const laatste = periodes(g).at(-1);
  if (!laatste || g.pauze) return null;
  const geleerd = leer(g);
  const s = { ...samenvatting(g), lengte: geleerd.lengte };
  const volgende = plus(laatste.start, s.lengte);
  // Is ze over de schatting heen, dan schuiven de maanden daarna mee op.
  const eerste = volgende < nu ? nu : volgende;
  return {
    ...s,
    volgende,
    marge: margeVan(s, geleerd.fouten),
    vensters: [venster(volgende, s.duur), venster(plus(eerste, s.lengte), s.duur), venster(plus(eerste, 2 * s.lengte), s.duur)],
  };
}

// De cyclus waar een dag in valt, met het (geschatte) begin van de volgende.
function cyclusOp(g, dag, nu) {
  const alle = cycli(g);
  const i = alle.findLastIndex((c) => c.start <= dag);
  if (i < 0) return null;
  const s = schatting(g, nu);
  return { ...alle[i], volgende: alle[i + 1]?.start ?? s?.volgende ?? null, af: Boolean(alle[i + 1]) };
}

const isVruchtbaar = (g, c, dag) => {
  if (!g.functies.includes('vruchtbaar') || g.pauze || !c.volgende) return false;
  const v = venster(c.volgende, 1);
  return dag >= v.vruchtbaarVan && dag <= v.vruchtbaarTot && dag > c.eind;
};

export function toestand(g, dag, nu) {
  const c = cyclusOp(g, dag, nu);
  if (!c) return { soort: 'leeg' };
  const nog = c.volgende ? verschil(dag, c.volgende) : null;
  const basis = { dag: verschil(c.start, dag) + 1, nog, af: c.af };
  if (g.dagen[dag]?.menstruatie) return { ...basis, soort: 'menstruatie' };
  if (isVruchtbaar(g, c, dag)) return { ...basis, soort: 'vruchtbaar' };
  return { ...basis, soort: nog !== null && nog <= 5 ? 'bijna' : 'rust' };
}

// De knop onder de ring. 'Niet meer' klopt alleen als ze net nog ongesteld was; één dag ertussen telt mee, zoals in 'periodes'.
export function menstruatieknop(g, dag, nu) {
  const was = (n) => Boolean(g.dagen[plus(dag, -n)]?.menstruatie);
  const isNu = dag === nu;
  const wanneer = isNu ? 'Vandaag' : 'Deze dag';
  if (was(0)) return { doe: 'stop', tekst: `${wanneer} niet${isNu && (was(1) || was(2)) ? ' meer' : ''}` };
  if (was(1)) return { doe: 'begin', tekst: `${wanneer} ook menstruatie` };
  if (was(2)) return { doe: 'begin', tekst: `${wanneer} weer menstruatie` };
  return { doe: 'begin', tekst: isNu ? 'Menstruatie begonnen' : 'Menstruatie begon deze dag' };
}

// Eén stip per dag van de cyclus, voor de ring op het dagscherm.
export function ringVan(g, dag, nu) {
  const c = cyclusOp(g, dag, nu);
  if (!c) return { stippen: Array.from({ length: STANDAARD_LENGTE }, () => ({ soort: 'straks' })) };
  const totNu = verschil(c.start, nu) + 1;
  const lengte = c.af ? c.lengte : Math.max(totNu, c.volgende ? verschil(c.start, c.volgende) : STANDAARD_LENGTE);
  // Een heel lange periode zonder menstruatie past niet meer in een ring; toon dan de laatste dagen.
  const over = Math.max(0, lengte - LANGST);
  return {
    stippen: Array.from({ length: lengte - over }, (_, i) => {
      const d = plus(c.start, i + over);
      const soort = g.dagen[d]?.menstruatie ? 'rood' : isVruchtbaar(g, c, d) ? 'vrucht' : d <= nu ? 'voorbij' : 'straks';
      return { soort, straks: d > nu, gekozen: d === dag };
    }),
  };
}

// Reden om de huisarts te noemen: cycli die vaker buiten de 21 tot 35 dagen vallen, of sterk wisselen.
export function valtOp(g) {
  const mee = cycli(g).filter((c) => c.telt).slice(-TERUG).map((c) => c.lengte);
  return mee.length >= 3 && (mee.filter((l) => l < 21 || l > 35).length >= 3 || Math.max(...mee) - Math.min(...mee) > 10);
}

// Op welke cyclusdagen een symptoom of stemming voorkomt, over alle cycli heen.
export function patroon(g, functie, keuze) {
  const starts = periodes(g).map((p) => p.start);
  const perDag = {};
  let totaal = 0;
  for (const [dag, inhoud] of Object.entries(g.dagen)) {
    if (!inhoud[functie]?.includes(keuze)) continue;
    totaal++;
    const start = starts.findLast((s) => s <= dag);
    if (!start) continue;
    const nr = verschil(start, dag) + 1;
    perDag[nr] = (perDag[nr] ?? 0) + 1;
  }
  return { totaal, perDag };
}

// Hoe alles wat ze bijhoudt samenhangt met haar cyclus. Alleen rekenregels, geen scherm.
import { cycli, midden } from './cyclus.js';
import { plus, verschil } from './datum.js';

export const FASEN = { tijdens: 'Tijdens je menstruatie', tussen: 'Tussen je menstruaties', ervoor: 'In de week ervoor' };
export const DEEL = { tijdens: 'tijdens je menstruatie', tussen: 'tussen je menstruaties in', ervoor: 'in de week voor je menstruatie' };
const ZINNEN = {
  energie: (deel, hoger) => `Je energie is ${deel} gemiddeld ${hoger ? 'hoger' : 'lager'} dan op andere dagen.`,
  slaap: (deel, hoger) => `Je slaapt ${deel} gemiddeld ${hoger ? 'beter' : 'slechter'} dan op andere dagen.`,
  zin: (deel, hoger) => `Je hebt ${deel} gemiddeld ${hoger ? 'meer' : 'minder'} zin in seks dan op andere dagen.`,
};
export const isSchaal = (id) => id in ZINNEN;
export const zinOver = (id, { fase, hoger }) => ZINNEN[id](DEEL[fase], hoger);
const CYCLI = 12; // Ongeveer een jaar: ouder zegt minder over hoe het nu gaat.
const WEEK = 7;

// De dagen die meetellen, elk met de cyclusdag en de fase. De week vóór een menstruatie is pas bekend als die er
// is; tot dan, en bij een cyclus die niet meetelt, heeft een dag buiten de menstruatie geen fase.
export function dagenInBeeld(g, aantal = CYCLI) {
  const alle = cycli(g).slice(-aantal);
  const vanaf = alle.length === aantal ? alle[0].start : ''; // Met minder cycli telt alles mee, ook van vóór de eerste.
  return Object.keys(g.dagen)
    .filter((d) => d >= vanaf)
    .sort()
    .map((dag) => {
      const c = alle.findLast((x) => x.start <= dag);
      if (!c) return { dag, inhoud: g.dagen[dag], nr: null, fase: null, cyclus: null, heel: false };
      let fase = null;
      if (dag <= c.eind) fase = 'tijdens';
      else if (c.telt) fase = verschil(dag, plus(c.start, c.lengte)) <= WEEK ? 'ervoor' : 'tussen';
      return { dag, inhoud: g.dagen[dag], nr: verschil(c.start, dag) + 1, fase, cyclus: c.start, heel: c.telt };
    });
}

// Op welke cyclusdagen een keuze voorkomt, en of dat vooral in één fase is.
const VOORAL = { tijdens: 0.6, ervoor: 0.6, tussen: 0.8 }; // 'Tussen' is de langste fase, dus daar is meer voor nodig.
export function patroon(dagen, functie, keuze) {
  const mee = dagen.filter((x) => x.inhoud[functie]?.includes(keuze));
  const perDag = {};
  for (const { nr } of mee) if (nr) perDag[nr] = (perDag[nr] ?? 0) + 1;
  // Alleen hele cycli: van een lopende cyclus is tot nu toe alleen de menstruatie bekend, en dat zou scheef trekken.
  // Maar wat er in de lopende menstruatie gebeurt, mag de uitspraak niet tegenspreken.
  const [metFase, bekend] = [mee.filter((x) => x.heel), mee.filter((x) => x.fase)];
  const deel = (rij, f) => rij.filter((x) => x.fase === f).length / rij.length;
  const vooral = Object.keys(VOORAL).find((f) => metFase.length >= 3 && deel(metFase, f) >= VOORAL[f] && deel(bekend, f) >= VOORAL[f]) ?? null;
  // Een dag noemen we alleen als hij er echt uitspringt.
  const [een, twee] = Object.entries(perDag).sort((a, b) => b[1] - a[1]);
  const piek = een && een[1] >= 3 && een[1] >= 1.5 * (twee?.[1] ?? 0) ? Number(een[0]) : null;
  return { totaal: mee.length, perDag, vooral, piek, laatst: mee.at(-1)?.dag ?? null };
}

// Een schaal, zoals energie: per fase hoe vaak elk niveau is gekozen.
export function perFase(dagen, functie, niveaus) {
  const tel = (rij) => niveaus.map((n) => rij.filter((x) => x.inhoud[functie].includes(n)).length);
  const mee = dagen.filter((x) => x.inhoud[functie]);
  return [{ fase: null, aantallen: tel(mee) }, ...Object.keys(FASEN).map((fase) => ({ fase, aantallen: tel(mee.filter((x) => x.fase === fase)) }))];
}

// De fase waarin een schaal het duidelijkst afwijkt van de andere dagen. Alleen bij genoeg dagen, uit meer dan één cyclus.
const GENOEG = 4;
const DUIDELIJK = 0.5; // Een half niveau.
export function wijktAf(dagen, functie, niveaus) {
  const mee = dagen.filter((x) => x.fase && x.inhoud[functie]).map((x) => ({ ...x, w: niveaus.indexOf(x.inhoud[functie][0]) }));
  const gemiddeld = (rij) => rij.reduce((som, x) => som + x.w, 0) / rij.length;
  let uit = null;
  // De week ervoor eerst: bij gelijke stand zegt die het meest.
  for (const fase of ['ervoor', 'tijdens', 'tussen']) {
    const [hier, elders] = [mee.filter((x) => x.fase === fase), mee.filter((x) => x.fase !== fase)];
    if (hier.length < GENOEG || elders.length < GENOEG || new Set(hier.map((x) => x.cyclus)).size < 2) continue;
    const anders = gemiddeld(hier) - gemiddeld(elders);
    if (Math.abs(anders) >= DUIDELIJK && Math.abs(anders) > Math.abs(uit?.anders ?? 0) + 0.01) uit = { fase, anders };
  }
  return uit && { fase: uit.fase, hoger: uit.anders > 0 };
}

// Een meting, zoals temperatuur: het gemiddelde per fase, als er genoeg is om te vergelijken.
export function gemiddeldPerFase(dagen, functie) {
  const uit = Object.keys(FASEN)
    .map((fase) => [fase, dagen.filter((x) => x.fase === fase && x.inhoud[functie]).map((x) => x.inhoud[functie])])
    .filter(([, w]) => w.length >= 3)
    .map(([fase, w]) => ({ fase, gemiddeld: w.reduce((a, b) => a + b, 0) / w.length }));
  return uit.length > 1 ? uit : [];
}

// Bloedverlies per dag van de menstruatie: de middelste sterkte, en welke dag het hevigst is.
export function verloop(dagen, niveaus) {
  const mee = dagen.filter((x) => x.fase === 'tijdens' && niveaus.includes(x.inhoud.bloedverlies?.[0]));
  const menstruaties = new Set(mee.map((x) => x.cyclus)).size;
  const perDag = new Map();
  for (const x of mee) perDag.set(x.nr, [...(perDag.get(x.nr) ?? []), niveaus.indexOf(x.inhoud.bloedverlies[0])]);
  const rij = [...perDag].sort(([a], [b]) => a - b).map(([nr, w]) => ({ nr, niveau: niveaus[midden(w)], som: w.reduce((a, b) => a + b, 0) / w.length }));
  // Eén keer een zware dag 6 zegt niets over hoe het meestal gaat.
  const vaker = rij.filter((x) => perDag.get(x.nr).length > 1);
  const top = Math.max(...vaker.map((x) => x.som));
  const hevigst = vaker.filter((x) => x.som === top);
  return { rij: rij.map(({ nr, niveau }) => ({ nr, niveau })), hevigst: vaker.length > 1 && hevigst.length === 1 ? hevigst[0].nr : null, menstruaties };
}

// Of slecht slapen samenvalt met weinig energie of klachten op dezelfde dag. Per onderdeel tellen alleen dagen waarop
// dat ook is ingevuld: niets invullen is geen 'geen klachten'.
const NACHTEN = 7; // Zoveel slechte en zoveel goede nachten zijn minstens nodig.
const VAKER = 0.25; // Op een kwart van de dagen meer: kleiner kan toeval zijn.
const SLECHT = ['slecht', 'matig'];
export function bijSlaap(dagen, symptomen, { energie = true } = {}) {
  const vergelijk = (soort, functie, raak) => {
    const mee = dagen.filter((x) => x.inhoud.slaap && x.inhoud[functie]);
    const tel = (rij) => ({ n: rij.filter((x) => raak(x.inhoud[functie])).length, van: rij.length });
    const slecht = tel(mee.filter((x) => SLECHT.includes(x.inhoud.slaap[0])));
    const goed = tel(mee.filter((x) => !SLECHT.includes(x.inhoud.slaap[0])));
    if (slecht.van < NACHTEN || goed.van < NACHTEN) return null;
    const meer = slecht.n / slecht.van - goed.n / goed.van;
    return { soort, slecht, goed, meer, vaker: slecht.n >= 3 && meer >= VAKER };
  };
  const klachten = vergelijk('klachten', 'symptomen', (w) => !w.includes('geen'));
  return [
    energie && vergelijk('energie', 'energie', (w) => w.includes('leeg') || w.includes('laag')),
    // Wie nooit 'Geen klachten' kiest, heeft op elke ingevulde dag een klacht. Dan zegt dit niets.
    klachten && klachten.slecht.n + klachten.goed.n < klachten.slecht.van + klachten.goed.van && klachten,
    ...symptomen.map((id) => vergelijk(id, 'symptomen', (w) => w.includes(id))).filter((x) => x?.vaker).sort((a, b) => b.meer - a.meer).slice(0, 3),
  ].filter(Boolean);
}

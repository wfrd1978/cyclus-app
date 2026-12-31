// Hoe alles wat ze bijhoudt samenhangt met haar cyclus. Alleen rekenregels, geen scherm.
import { cycli, midden } from './cyclus.js';
import { plus, verschil } from './datum.js';

export const FASEN = { tijdens: 'Tijdens je menstruatie', tussen: 'Tussen je menstruaties', ervoor: 'In de week ervoor' };
const CYCLI = 12; // Ongeveer een jaar: ouder zegt minder over hoe het nu gaat.
const WEEK = 7;

// De dagen die meetellen, elk met de cyclusdag en de fase. De week vóór een menstruatie is pas bekend als die er
// is; tot dan, en bij een cyclus die niet meetelt, heeft een dag buiten de menstruatie geen fase.
export function dagenInBeeld(g) {
  const alle = cycli(g).slice(-CYCLI);
  const vanaf = alle[0]?.start ?? '';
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
  const metFase = mee.filter((x) => x.heel);
  const vooral = Object.keys(VOORAL).find((f) => metFase.length >= 3 && metFase.filter((x) => x.fase === f).length / metFase.length >= VOORAL[f]) ?? null;
  return { totaal: mee.length, perDag, vooral, laatst: mee.at(-1)?.dag ?? null };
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
  const top = Math.max(...rij.map((x) => x.som));
  const hevigst = rij.filter((x) => x.som === top);
  return { rij: rij.map(({ nr, niveau }) => ({ nr, niveau })), hevigst: menstruaties > 1 && rij.length > 1 && hevigst.length === 1 ? hevigst[0].nr : null, menstruaties };
}

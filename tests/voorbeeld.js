// Verzonnen gegevens van ruim een jaar, elke keer hetzelfde.
import { plus } from '../src/datum.js';
import { ALLE_FUNCTIES, nieuweGegevens } from '../src/gegevens.js';

export function voorbeeld() {
  const g = nieuweGegevens(ALLE_FUNCTIES.map((f) => f.id));
  g.eigen = { symptomen: [{ id: 'e-1', naam: 'Slapeloosheid' }, { id: 'e-2', naam: 'Verborgen', weg: true }] };
  let z = 7;
  const kans = (n) => (z = (z * 16807) % 2147483647) / 2147483647 < n;
  const een = (...a) => a[(z = (z * 16807) % 2147483647) % a.length];
  let start = '2019-01-04';
  for (const lengte of [28, 29, 27, 30, 28, 26, 29, 31, 28, 27, 29, 28, 30, 12]) {
    const zet = (n, inhoud) => (g.dagen[plus(start, n)] = { ...g.dagen[plus(start, n)], ...inhoud });
    for (let n = 0; n < lengte; n++) {
      const voor = n > lengte - 8;
      if (n < 5) zet(n, { menstruatie: true, ...(kans(0.9) ? { bloedverlies: [['gemiddeld', 'zeer-hevig', 'hevig', 'gemiddeld', 'licht'][n]] } : {}) });
      if (kans(0.8)) zet(n, { energie: [een(...(voor ? ['leeg', 'laag'] : ['laag', 'gewoon', 'vol']))], slaap: [een('matig', 'goed', 'heerlijk')], temperatuur: Number((36.4 + (n > lengte - 13 ? 0.3 : 0) + (z % 15) / 100).toFixed(2)) });
      if (n < 3 || (voor && kans(0.4))) zet(n, { symptomen: n < 3 ? ['buikkrampen', 'rugpijn'] : ['puistjes', 'trek', 'e-1'] });
      if (kans(0.5)) zet(n, { stemming: [een(...(voor ? ['prikkelbaar', 'gevoelig'] : ['blij', 'rustig']))], afscheiding: [n < lengte / 2 ? 'plakkerig' : 'eiwit'] });
      if (n === 15) zet(n, { bloedverlies: ['spotting'], symptomen: ['e-2'] });
      if (n === 10) zet(n, { notities: 'Lekker gewandeld, "even" eruit;\n=1+1', gewicht: 61.5, seks: ['beschermd'], zin: ['veel'], medicijnen: ['pijnstiller'], beweging: ['yoga'], testen: ['ov-pos'] });
    }
    start = plus(start, lengte);
  }
  return { g, nu: plus(start, -1) };
}

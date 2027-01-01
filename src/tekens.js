// Alle tekeningen. Het hele ontwerp is opgebouwd uit cirkels: de ring, de gezichten, de maan, de druppelmaat.
const svg = (inhoud, vak = 48) => `<svg viewBox="0 0 ${vak} ${vak}" aria-hidden="true">${inhoud}</svg>`;

export function ring(stippen, midden, klasse = '') {
  const n = stippen.length;
  const maat = Math.min(8.5, (Math.PI * 128 * 0.58) / n);
  const punten = stippen.map(({ soort, straks, gekozen }, i) => {
    const hoek = (i / n) * 2 * Math.PI - Math.PI / 2;
    const [x, y] = [Math.cos(hoek), Math.sin(hoek)].map((v) => (150 + 128 * v).toFixed(1));
    const groot = gekozen ? `<circle cx="${x}" cy="${y}" r="${(maat + 8).toFixed(1)}" class="nu" />` : '';
    return `${groot}<circle cx="${x}" cy="${y}" r="${(gekozen ? maat + 2.5 : maat).toFixed(1)}" class="${soort}${straks ? ' later' : ''}" />`;
  });
  return `<div class="ring ${klasse}">${svg(punten.join(''), 300)}<div class="ring-midden">${midden}</div></div>`;
}

export const merk = () => ring(Array.from({ length: 28 }, (_, i) => ({ soort: i < 5 ? 'rood' : 'straks' })), '<p class="woordmerk">Cyclus</p>', 'merk');

const ogen = '<circle cx="17" cy="21" r="2.4" class="vol" /><circle cx="31" cy="21" r="2.4" class="vol" />';
const dicht = '<path d="M13.5 21.5q3.5 3 7 0M27.5 21.5q3.5 3 7 0" />';
const traan = '<path d="M33 27c2.2 3 2.2 5.5 0 5.5s-2.2-2.5 0-5.5z" class="vol" />';
const GEZICHTEN = {
  blij: `${ogen}<path d="M14.5 28q9.5 10 19 0" />`,
  rustig: `${dicht}<path d="M18 30.5q6 3.5 12 0" />`,
  gevoelig: `${ogen}<path d="M19 31.5q5 2.5 9 0" />${traan}`,
  onzeker: `${ogen}<path d="M27 14.5q4-2.5 7 .5M17.5 33q6-4.5 13-1.5" />`,
  prikkelbaar: `${ogen}<path d="M12.5 15l7 3M35.5 15l-7 3M17.5 32.5h13" />`,
  gespannen: `${ogen}<path d="M14.5 32l3.8-3 3.8 3 3.8-3 3.8 3 3.8-3" />`,
  somber: `<path d="M13.5 20.5h7M27.5 20.5h7M17 33.5q7-5 14 0" />`,
  verdrietig: `${dicht}<path d="M16 34q8-8 16 0" />${traan}`,
};
const gezicht = (id) => svg(`<circle cx="24" cy="24" r="22" class="vlak" /><g class="lijn">${GEZICHTEN[id]}</g>`);

// Bloedverlies: een stip die groeit.
const MATEN = { spotting: 3, licht: 6.5, gemiddeld: 10, hevig: 13.5, 'zeer-hevig': 17 };
const maat = (id) => svg(`<circle cx="24" cy="24" r="22" class="vlak" /><circle cx="24" cy="24" r="${MATEN[id]}" class="bloed" />`);
// Energie: een cirkel die volloopt.
const vulling = (i) => {
  const y = [40, 31, 21, 4][i];
  const half = Math.sqrt(18 ** 2 - (y - 24) ** 2) || 0;
  const vol = i === 3 ? '<circle cx="24" cy="24" r="18" class="vol" />' : `<path d="M${24 - half} ${y}A18 18 0 ${y < 24 ? 1 : 0} 0 ${24 + half} ${y}Z" class="vol" />`;
  return svg(`<circle cx="24" cy="24" r="22" class="vlak" />${vol}`);
};
// Slaap: van smalle sikkel tot volle maan.
const maan = (i) => svg(`<circle cx="24" cy="24" r="22" class="vlak" />${i === 3 ? '<circle cx="24" cy="24" r="16" class="vol" />' : `<path d="M24 8A16 16 0 0 1 24 40A${[18, 60, 24][i]} ${[18, 60, 24][i]} 0 0 ${i === 2 ? 1 : 0} 24 8Z" class="vol" />`}`);

export const teken = (vorm, optie, i) => ({ gezicht: () => gezicht(optie.id), maat: () => maat(optie.id), vulling: () => vulling(i), maan: () => maan(i) })[vorm]();

// Eén rij stippen: een cyclus, of hoe vaak iets op elke cyclusdag voorkwam.
export function stippenrij(stralen, klasseVan) {
  const breed = stralen.length * 10;
  return `<svg class="rij" viewBox="0 0 ${breed} 10" aria-hidden="true">${stralen.map((r, i) => `<circle cx="${i * 10 + 5}" cy="5" r="${r.toFixed(1)}" class="${klasseVan(i)}" />`).join('')}</svg>`;
}

// Verdeling van een schaal over de volle breedte: van licht (laag) naar donker (hoog).
// Hoe vaak iets voorkomt, als gevuld deel van een balk.
export const aandeel = (deel, slecht) =>
  `<svg class="aandeel" viewBox="0 0 350 8" preserveAspectRatio="none" aria-hidden="true"><rect width="350" height="8" class="baan" /><rect width="${(deel * 350).toFixed(1)}" height="8" class="trap${slecht ? 4 : 2}" /></svg>`;

export function verdeling(aantallen) {
  const totaal = aantallen.reduce((a, b) => a + b, 0);
  const breed = 350;
  const delen = aantallen.map((n, i) => ({ n, i })).filter((x) => x.n);
  const ruimte = breed - (delen.length - 1) * 2;
  let x = 0;
  const vakken = delen.map(({ n, i }) => {
    const b = (n / totaal) * ruimte;
    const vak = `<rect x="${x.toFixed(1)}" width="${b.toFixed(1)}" height="16" class="trap${i + 1}" />`;
    x += b + 2;
    return vak;
  });
  return `<svg class="verdeling" viewBox="0 0 ${breed} 16" preserveAspectRatio="none" aria-hidden="true">${vakken.join('')}</svg>`;
}

export function lijn(waarden) {
  const [laag, hoog] = [Math.min(...waarden), Math.max(...waarden)];
  const punt = (w, i) => [8 + (i / Math.max(1, waarden.length - 1)) * 284, 62 - ((w - laag) / (hoog - laag || 1)) * 50];
  const [x, y] = punt(waarden.at(-1), waarden.length - 1);
  return `<svg class="lijntje" viewBox="0 0 300 72" aria-hidden="true"><polyline points="${waarden.map((w, i) => punt(w, i).map((v) => v.toFixed(1)).join()).join(' ')}" /><circle cx="${x}" cy="${y.toFixed(1)}" r="5" /></svg>`;
}

// Staafgrafiek van cycluslengtes: onderaan de menstruatie, daarboven de rest. Een streep geeft de gebruikelijke lengte.
const HOOGST = 60; // Een vergeten maand mag de rest niet platdrukken; het getal erboven blijft wel echt.
export function staven(cycli, gebruikelijk, gekozen) {
  const [breed, grond, hoog] = [350, 196, 168];
  const top = Math.max(35, ...cycli.map((c) => Math.min(c.lengte, HOOGST)));
  const vak = breed / cycli.length;
  const dik = Math.min(24, vak * 0.62);
  const y = (dagen) => grond - (Math.min(dagen, HOOGST) / top) * hoog;
  const delen = cycli.map((c, i) => {
    const x = i * vak + (vak - dik) / 2;
    const midden = (i * vak + vak / 2).toFixed(1);
    const [boven, naad] = [y(c.lengte), y(c.duur)];
    const rond = Math.min(4, dik / 2);
    const klasse = [c.uitgesloten ? 'uit' : '', c.start === gekozen ? 'gekozen' : ''].join(' ').trim();
    return {
      staaf: `<g class="${klasse}"><path class="rust" d="M${x} ${naad - 2}V${boven + rond}q0 ${-rond} ${rond} ${-rond}H${x + dik - rond}q${rond} 0 ${rond} ${rond}V${naad - 2}Z" /><rect class="rood" x="${x}" y="${naad}" width="${dik}" height="${grond - naad}" /></g>`,
      tekst: `<g class="${klasse}"><text x="${midden}" y="${boven - 7}">${c.lengte}</text><text x="${midden}" y="${grond + 18}">${c.maand}</text></g>`,
    };
  });
  const lijnY = gebruikelijk ? y(gebruikelijk).toFixed(1) : null;
  const streep = lijnY ? `<path class="streep" d="M0 ${lijnY}H${breed}" />` : '';
  return `<svg viewBox="0 0 ${breed} 220" aria-hidden="true">${delen.map((d) => d.staaf).join('')}${streep}${delen.map((d) => d.tekst).join('')}</svg>`;
}

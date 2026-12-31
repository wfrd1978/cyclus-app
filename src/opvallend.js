// Wat er anders is dan zij gewend is. Vergeleken met haar eigen eerdere cycli, en met een paar ruime
// grenzen (volgens FIGO is een menstruatie van meer dan 8 dagen lang). Het blijft een signaal, geen oordeel.
import { cycli, midden, schatting, valtOp } from './cyclus.js';
import { plus, verschil } from './datum.js';
import { zichtbareOpties, staatAan } from './gegevens.js';

const HUISARTS = 'Maak je je zorgen, overleg dan met je huisarts.';
const VERGELIJK = 6;
const dagen = (n) => `${n} ${n === 1 ? 'dag' : 'dagen'}`;

// Elk signaal heeft een vaste naam met de begindag erin: zo komt het één keer onder de aandacht.
export function opvallend(g, nu) {
  const alle = cycli(g);
  if (!alle.length || g.pauze) return [];
  return [...overMenstruatie(alle, nu), ...overUitblijven(g, alle, nu), ...overLengte(g, alle), ...overKlachten(g, alle, nu)];
}

function overMenstruatie(alle, nu) {
  const c = alle.at(-1);
  if (c.uitgesloten) return [];
  const id = `duur-${c.start}`;
  if (c.duur > 8) return [{ id, titel: 'Een lange menstruatie', tekst: `Je menstruatie duurt ${dagen(c.duur)}. Langer dan 8 dagen is lang. Is dat nieuw voor je of gebeurt het vaker, overleg dan met je huisarts.` }];
  const eerder = alle.slice(0, -1).filter((x) => !x.uitgesloten).slice(-VERGELIJK).map((x) => x.duur);
  if (eerder.length < 3) return [];
  const anders = c.duur - midden(eerder);
  if (anders >= 3) return [{ id, titel: 'Je menstruatie duurt langer', tekst: `${dagen(c.duur)}, terwijl ${midden(eerder)} voor jou gebruikelijk is.` }];
  if (anders <= -3 && verschil(c.eind, nu) > 2) return [{ id, titel: 'Je menstruatie was korter', tekst: `${dagen(c.duur)}, terwijl ${midden(eerder)} voor jou gebruikelijk is.` }];
  return [];
}

function overUitblijven(g, alle, nu) {
  const { start } = alle.at(-1);
  const sinds = verschil(start, nu);
  if (sinds >= 90) return [{ id: `weg-${start}`, titel: 'Al drie maanden geen menstruatie', tekst: 'Ben je vergeten iets in te vullen, vul dat dan aan. Klopt het wel, overleg dan met je huisarts.' }];
  const s = schatting(g, nu);
  const later = verschil(s.volgende, nu);
  if (s.aantal < 3 || later < Math.max(7, s.marge + 3)) return [];
  return [{ id: `laat-${start}`, titel: 'Je menstruatie is later dan anders', tekst: `Vandaag is het dag ${sinds + 1}; meestal begint een nieuwe cyclus na ${s.lengte} dagen. Dat kan veel oorzaken hebben, zoals stress, ziekte of een zwangerschap.` }];
}

function overLengte(g, alle) {
  const uit = [];
  if (valtOp(g)) {
    // Dit verandert langzaam: één keer per jaar noemen is genoeg.
    const tekst = `Ze wisselen sterk, of vallen vaker buiten de 21 tot 35 dagen. Dat kan onschuldig zijn, bijvoorbeeld in de eerste jaren of rond de overgang. ${HUISARTS}`;
    uit.push({ id: `wisselend-${alle.at(-1).start.slice(0, 4)}`, titel: 'Je cycli zijn onregelmatig', tekst });
  }
  const vorige = alle.at(-2);
  if (!vorige || vorige.uitgesloten) return uit;
  const id = `lengte-${vorige.start}`;
  if (vorige.lengte > 60) return [...uit, { id, titel: 'Een heel lange cyclus', tekst: `Er zaten ${vorige.lengte} dagen tussen je laatste twee menstruaties. Ben je er een vergeten in te vullen? Vul hem dan aan in de kalender, dan kloppen de schattingen beter.` }];
  // Zo kort erna kan het ook bloedverlies tussendoor zijn.
  if (vorige.lengte < 15) return [...uit, { id: `snel-${vorige.start}`, titel: 'Snel weer bloedverlies', tekst: `Er zaten ${vorige.lengte} dagen tussen het begin van je laatste twee menstruaties. Waren het maar een paar druppels, kies dan op die dagen Spotting: dat telt niet als menstruatie. Komt dit vaker terug, overleg dan met je huisarts.` }];
  if (!vorige.telt) return uit;
  const lengtes = alle.filter((c) => c.telt).map((c) => c.lengte);
  const eerder = lengtes.slice(0, -1).slice(-VERGELIJK);
  if (eerder.length < 3) return uit;
  const normaal = midden(eerder);
  const anders = vorige.lengte - normaal;
  if (Math.abs(anders) >= Math.max(5, Math.ceil((Math.max(...eerder) - Math.min(...eerder)) / 2) + 2)) {
    return [...uit, { id, titel: `Je vorige cyclus was ${anders > 0 ? 'langer' : 'korter'}`, tekst: `${dagen(vorige.lengte)}, terwijl ${normaal} voor jou gebruikelijk is. Eén keer afwijken komt vaak voor.` }];
  }
  // Een langzame verschuiving: de laatste drie liggen allemaal aan dezelfde kant van wat eerst gewoon was.
  const recent = lengtes.slice(-3);
  const vroeger = lengtes.slice(-9, -3);
  if (vroeger.length < 3) return uit;
  const [was, is] = [midden(vroeger), midden(recent)];
  if (Math.abs(is - was) < 4 || !recent.every((l) => (is > was ? l > was : l < was))) return uit;
  return [...uit, { id: `trend-${vorige.start}`, titel: `Je cyclus wordt ${is > was ? 'langer' : 'korter'}`, tekst: `Je laatste drie cycli duurden meestal ${is} dagen, daarvoor ${was}. De schattingen passen zich daarop aan.` }];
}

function overKlachten(g, alle, nu) {
  const vakken = alle.map((c, i) => {
    const tot = alle[i + 1] ? plus(alle[i + 1].start, -1) : nu;
    return { ...c, dagen: Object.keys(g.dagen).filter((d) => d >= c.start && d <= tot).map((d) => ({ d, ...g.dagen[d] })) };
  });
  // Alleen vergelijken met cycli waarin ze dit ook bijhield, anders lijkt alles nieuw.
  // Met 'ingevuld' telt ook op hoeveel dagen ze iets invulde: vaker invullen is nog niet vaker klachten.
  const zoek = (functie, telling, genoeg, verschilNodig, ingevuld) => {
    if (!staatAan(g, functie)) return null;
    for (const i of [vakken.length - 1, vakken.length - 2]) {
      const vorige = vakken.slice(0, Math.max(i, 0)).filter((v) => v.dagen.some((x) => x[functie])).slice(-3);
      if (vorige.length < 2) return null;
      const n = telling(vakken[i]);
      const was = Math.max(...vorige.map(telling));
      let verwacht = was;
      if (ingevuld) {
        // Een cyclus met minder dan half zoveel ingevulde dagen zegt te weinig; de rest rekent naar verhouding mee.
        const nu = ingevuld(vakken[i]);
        const mee = vorige.filter((v) => ingevuld(v) * 2 >= nu);
        if (mee.length < 2) continue;
        verwacht = Math.max(was, ...mee.map((v) => (telling(v) * nu) / ingevuld(v)));
      }
      if (n >= genoeg && n - verwacht >= verschilNodig) return { n, was, start: vakken[i].start, bezig: i === vakken.length - 1 };
    }
    return null;
  };
  // Menstruatie vult de app soms zelf in; al het andere heeft ze zelf gekozen.
  const ingevuld = (v) => v.dagen.filter((x) => Object.keys(x).some((id) => id !== 'd' && id !== 'menstruatie')).length;
  const wanneer = (r) => `${r.bezig ? 'Deze' : 'Je vorige'} cyclus op ${dagen(r.n)}, daarvoor ${r.was ? `hooguit op ${r.was}` : 'niet'}.`;

  const uit = [];
  // Spotting vlak voor of na een menstruatie hoort er vaak bij en telt dus niet.
  const vlakbij = (d) => [-2, -1, 0, 1, 2].some((n) => g.dagen[plus(d, n)]?.menstruatie);
  const tussen = zoek('bloedverlies', (v) => v.dagen.filter((x) => x.bloedverlies?.includes('spotting') && !vlakbij(x.d)).length, 2, 2);
  if (tussen) uit.push({ id: `tussen-${tussen.start}`, titel: 'Bloedverlies tussendoor', tekst: `${wanneer(tussen)} Komt dit vaker terug, overleg dan met je huisarts.` });
  const hevig = zoek('bloedverlies', (v) => v.dagen.filter((x) => x.bloedverlies?.some((b) => b === 'hevig' || b === 'zeer-hevig')).length, 2, 2);
  if (hevig) uit.push({ id: `hevig-${hevig.start}`, titel: 'Heviger bloedverlies', tekst: `${wanneer(hevig)} ${HUISARTS}` });
  const klachten = zichtbareOpties(g, 'symptomen')
    .filter((x) => !x.alleen)
    .map((x) => ({ naam: x.naam, id: x.id, r: zoek('symptomen', (v) => v.dagen.filter((y) => y.symptomen?.includes(x.id)).length, 3, 3, ingevuld) }))
    .filter((x) => x.r)
    .sort((a, b) => b.r.n - b.r.was - (a.r.n - a.r.was))
    .slice(0, 2);
  for (const { naam, id, r } of klachten) uit.push({ id: `${id}-${r.start}`, titel: `Vaker: ${naam.toLowerCase()}`, tekst: wanneer(r) });
  return uit;
}

const ONTHOUD = 60;
export function markeerGezien(g, signalen) {
  const nieuw = signalen.map((s) => s.id).filter((id) => !g.gezien.includes(id));
  return nieuw.length ? { ...g, gezien: [...g.gezien, ...nieuw].slice(-ONTHOUD) } : g;
}

// Menstruaties overnemen uit de export van een andere app. Het formaat van zo'n export is meestal niet
// beschreven. Daarom: zoeken naar herkenbare kolommen, bij twijfel niets doen, en altijd eerst laten zien.
import { gebruikelijkeDuur } from './cyclus.js';
import { plus, vandaag, verschil } from './datum.js';

// My Calendar levert alles dubbel: van het toestel en uit de laatste back-up. Bij gelijke stand telt het toestel.
const toestelEerst = (bestanden) => [...bestanden].sort((a, b) => /_device\./.test(b.naam) - /_device\./.test(a.naam));

// ---------- Bestanden naar tabellen: { naam, rijen: [{ kolom: waarde }] } ----------

function csvTabel(naam, tekst) {
  const eersteRegel = tekst.slice(0, tekst.search(/[\r\n]|$/));
  const scheiding = ['\t', ';', ','].sort((a, b) => eersteRegel.split(b).length - eersteRegel.split(a).length)[0];
  const regels = [[]];
  let cel = '';
  let citaat = false;
  const klaar = () => {
    regels.at(-1).push(cel.trim());
    cel = '';
  };
  for (let i = 0; i < tekst.length; i++) {
    const t = tekst[i];
    if (citaat && t === '"' && tekst[i + 1] === '"') cel += tekst[i++];
    else if (t === '"' && (citaat || !cel.trim())) citaat = !citaat;
    else if (citaat) cel += t;
    else if (t === scheiding) klaar();
    else if (t === '\n') klaar(), regels.push([]);
    else if (t !== '\r') cel += t;
  }
  klaar();
  const vol = regels.filter((r) => r.some(Boolean));
  if (!vol.length) return [];
  // Begint het bestand meteen met een datum, dan is er geen regel met kolomnamen.
  const kop = datumSoort([vol[0][0]]) ? vol[0].map((_, i) => `kolom ${i + 1}`) : vol.shift();
  return [{ naam, rijen: vol.map((r) => Object.fromEntries(kop.map((k, i) => [k, r[i] ?? '']))) }];
}

// Elke lijst met objecten in JSON is een tabel, hoe diep hij ook zit.
function jsonTabellen(naam, inhoud) {
  if (inhoud === null || typeof inhoud !== 'object') return [];
  const kinderen = Object.entries(inhoud).flatMap(([k, w]) => jsonTabellen(Array.isArray(inhoud) ? naam : `${naam} > ${k}`, w));
  const rijen = Array.isArray(inhoud) ? inhoud.filter((r) => r && typeof r === 'object' && !Array.isArray(r)) : [];
  return rijen.length ? [{ naam, rijen }, ...kinderen] : kinderen;
}

function tabellen({ naam, tekst }) {
  const schoon = tekst.replace(/^\ufeff/, '').trim();
  if (/^[[{]/.test(schoon)) {
    try {
      return jsonTabellen(naam, JSON.parse(schoon));
    } catch {
      return [];
    }
  }
  return /\.(csv|tsv|txt)$/i.test(naam) && schoon ? csvTabel(naam, schoon) : [];
}

export const tabellenVan = (bestanden) => toestelEerst(bestanden).flatMap(tabellen);

// ---------- Datums ----------

const MAANDEN = ['jan', 'feb', 'mar|mrt|maa', 'apr', 'may|mei', 'jun', 'jul', 'aug', 'sep', 'oct|okt', 'nov', 'dec'].map((m) => new RegExp(`^(${m})`, 'i'));
const DELEN = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\b/;
const maakDag = (j, m, d) => {
  const dag = `${j}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return m >= 1 && m <= 12 && d >= 1 && plus(`${dag.slice(0, 8)}01`, d - 1) === dag ? dag : null;
};

function leesDatum(ruw, maandEerst) {
  const w = String(ruw ?? '').trim();
  let m;
  if (/^\d{10}(\d{3})?(\.\d+)?$/.test(w)) return vandaag(new Date(Number(w) * (w.split('.')[0].length === 10 ? 1000 : 1)));
  // Een tijdstip in wereldtijd kan hier al de volgende dag zijn.
  if (/^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:?\d\d)$/.test(w)) return Number.isNaN(Date.parse(w)) ? null : vandaag(new Date(w));
  if ((m = /^(\d{4})[-/.]?(\d\d)[-/.]?(\d\d)(?!\d)/.exec(w))) return maakDag(+m[1], +m[2], +m[3]);
  if ((m = DELEN.exec(w))) return maandEerst ? maakDag(+m[3], +m[1], +m[2]) : maakDag(+m[3], +m[2], +m[1]);
  if ((m = /^(?:(\d{1,2})\.? )?([a-z]{3,})\.? (?:(\d{1,2}),? )?(\d{4})/i.exec(w))) return maakDag(+m[4], MAANDEN.findIndex((x) => x.test(m[2])) + 1, +(m[1] ?? m[3] ?? 0));
  return null;
}

// Geeft een lezer voor een hele kolom, of null als het geen datums zijn of dag en maand onduidelijk blijven.
export function datumSoort(waarden) {
  const vol = waarden.filter((w) => w !== '' && w != null);
  if (!vol.length || vol.some((w) => typeof w === 'object')) return null;
  const delen = vol.map((w) => DELEN.exec(String(w).trim())).filter(Boolean);
  const maandEerst = delen.some((d) => +d[2] > 12);
  if (delen.length && !maandEerst && !delen.some((d) => +d[1] > 12)) return null;
  const lezer = (w) => leesDatum(w, maandEerst);
  return vol.every(lezer) ? lezer : null;
}

// ---------- Zoeken ----------

const MENSTRUATIE = /period|menstr|cycl|bleed|ongesteld/i;
const ANDERS = /fertil|vruchtb|ovulat|pregnan|zwanger|predict|forecast|expected|voorspel|verwacht/i;
const BEGIN = /start|begin|from|\bvan\b/i;
const EIND = /end|eind|stop|finish|\btot\b/i;
const DUUR = /(period|menstr|bleed).*(length|duration|days|duur|dagen)/i;
const VLOED = /flow|vloed|bleeding|bloedverlies/i;
const LANGSTE = 14; // Langer is geen menstruatie, maar een hele cyclus.
const waar = (w) => /^(1|true|yes|ja)$/i.test(String(w));

function uitTabel({ naam, rijen }) {
  if (ANDERS.test(naam)) return [];
  const kolommen = [...new Set(rijen.flatMap(Object.keys))];
  const echt = rijen.filter((r) => !kolommen.some((k) => /predict|forecast|expected|voorspel|verwacht/i.test(k) && waar(r[k])));
  const lezers = Object.fromEntries(kolommen.map((k) => [k, ANDERS.test(k) ? null : datumSoort(echt.map((r) => r[k]))]).filter(([, l]) => l));
  const datums = Object.keys(lezers);
  const lees = (r, k) => (k && r[k] !== '' && r[k] != null ? lezers[k](r[k]) : null);

  // Vorm 1: elke rij is een menstruatie, met een begin en meestal een einde.
  const eigenEerst = (lijst) => lijst.find((k) => /period|menstr/i.test(k)) ?? lijst[0];
  const begin = eigenEerst(datums.filter((k) => BEGIN.test(k)));
  if (begin && (MENSTRUATIE.test(naam) || MENSTRUATIE.test(begin))) {
    const eind = eigenEerst(datums.filter((k) => EIND.test(k) && k !== begin));
    const duur = kolommen.find((k) => DUUR.test(k));
    const bevestigd = kolommen.find((k) => /confirmed|bevestigd/i.test(k));
    return echt.map((r) => {
      const twijfel = { heel: true, ...(bevestigd && /^(0|false|no|nee)$/i.test(String(r[bevestigd])) ? { onbevestigd: true } : {}) };
      const start = lees(r, begin);
      const n = Number(r[duur]);
      const totDag = lees(r, eind);
      if (start && totDag && verschil(start, totDag) >= 0 && verschil(start, totDag) < LANGSTE) return { start, eind: totDag, ...twijfel };
      return { start, eind: start && n >= 1 && n <= LANGSTE ? plus(start, n - 1) : null, ...twijfel };
    });
  }

  const dag = datums.length === 1 ? datums[0] : datums.find((k) => /date|datum|day|dag/i.test(k));
  if (!dag) return [];
  const tekstVan = (r) => kolommen.filter((k) => k !== dag && typeof r[k] === 'string').map((k) => r[k]);

  // Vorm 2: losse meldingen 'begin' en 'einde'.
  const melding = (r, soort) => tekstVan(r).some((w) => w.length < 40 && MENSTRUATIE.test(w) && !ANDERS.test(w) && soort.test(w));
  const starts = echt.filter((r) => melding(r, BEGIN)).map((r) => lees(r, dag)).filter(Boolean);
  if (starts.length) {
    const einden = echt.filter((r) => melding(r, EIND)).map((r) => lees(r, dag)).filter(Boolean);
    return starts.map((start) => ({ start, eind: einden.find((e) => verschil(start, e) >= 0 && verschil(start, e) < LANGSTE) ?? null }));
  }

  // Vorm 3: elke rij is een dag, met bloedverlies of het woord menstruatie.
  const vloed = kolommen.filter((k) => VLOED.test(k) || /^(is_?)?(period|menstruation|menstruatie)$/i.test(k));
  const bloedt = (r) =>
    vloed.some((k) => r[k] != null && !/^(|0|false|no|nee|none|geen|null|spotting)$/i.test(String(r[k]).trim())) || tekstVan(r).some((w) => /^(period|menstruation|menstruatie)$/i.test(w));
  return echt.filter(bloedt).map((r) => ({ start: lees(r, dag), eind: lees(r, dag) }));
}

export function vindMenstruaties(bestanden, nu) {
  let beste = [];
  const lijsten = tabellenVan(bestanden).map(uitTabel);
  // Een lijst met begin en einde is preciezer dan losse dagen met bloedverlies.
  const metEinde = lijsten.filter((l) => l.some((p) => p.heel));
  for (const lijst of metEinde.length ? metEinde : lijsten) {
    const samen = [];
    for (const { heel, ...p } of lijst.filter((x) => x.start && x.start <= nu && x.start > '1950').sort((a, b) => (a.start < b.start ? -1 : 1))) {
      const vorige = samen.at(-1);
      // Aansluitende of dubbele dagen horen bij dezelfde menstruatie.
      if (vorige && verschil(vorige.eind ?? vorige.start, p.start) <= 1) {
        if (p.eind && (!vorige.eind || p.eind > vorige.eind)) vorige.eind = p.eind;
      } else samen.push({ ...p });
    }
    if (samen.length > beste.length) beste = samen;
  }
  return { periodes: beste };
}

export function neemOver(g, periodes, nu) {
  const duur = gebruikelijkeDuur(g);
  let nieuw = { ...g, dagen: { ...g.dagen } };
  for (const { start, eind } of periodes) {
    const tot = eind ?? plus(start, duur - 1);
    for (let d = start; d <= tot && d <= nu; d = plus(d, 1)) nieuw.dagen[d] = { ...nieuw.dagen[d], menstruatie: true };
    if (tot > nu) nieuw = { ...nieuw, lopend: start };
  }
  return nieuw;
}

// ---------- Beschrijving zonder inhoud, om de app passend te maken voor een onbekende export ----------

// Elk woord wordt 'aaa': ook de lengte van een woord kan iets verraden.
const maskeer = (w) => String(w).slice(0, 30).replace(/\p{L}+/gu, 'aaa').replace(/\d/g, '9');
const GEHEIM = /passw|wachtw|pincode|secret|token|mail|phone|telefoon|(user|first|last|nick)name/i;
// Ook een veldnaam of bestandsnaam kan iets persoonlijks zijn. Alleen woorden die bij de bouw van een bestand horen, blijven leesbaar.
const BOUW = new Set(
  ('a an and app at average avg backup basal bbt begin bleeding body bool boolean calendar category code color colour comment confirmed count created csv current custom cycle cycles data date dates datetime day days device default deleted description duration email enabled end ended entries entry event export fertile field file flag flow format from history id ids import index info intensity is item items json key kind label last length level list log logs luteal measurement medication mood moods month mucus name no note notes number of on order ovulation pain password period periods phase phone pill position predicted prediction profile record records reminder s seq settings severity sex start started state status string symptom symptoms sync system table tag tags temp temperature test tests text time timestamp title to today total txt type unit units updated user uuid value values version week weight xml year zone ' +
    'aantal begin bloedverlies cyclus dag dagen datum duur eind einde gewicht jaar klacht klachten lengte maand menstruatie naam notitie notities stemming symptoom symptomen temperatuur tijd tot van waarde').split(' ')
);
const bouwnaam = (n) =>
  n
    .slice(0, 60)
    .replace(/\p{Lu}?\p{Ll}+|\p{L}+/gu, (w) => (w.length === 1 || BOUW.has(w.toLowerCase()) ? w : 'aaa'))
    .replace(/\d/g, '9');
const bestandsnaam = (n) => bouwnaam(n.replace(/\.\w{1,5}$/, '')) + (n.match(/\.\w{1,5}$/)?.[0] ?? '');

function vorm(w, diepte = 0) {
  if (w === null || typeof w !== 'object') return typeof w === 'string' ? `"${maskeer(w)}"` : maskeer(w);
  if (diepte > 5) return '…';
  if (Array.isArray(w)) {
    const objecten = w.filter((x) => x && typeof x === 'object' && !Array.isArray(x));
    // Velden die alleen bij sommige dagen voorkomen, horen er ook bij. Lege lijsten zeggen niets, dus die wijken voor volle.
    const samen = {};
    for (const [k, x] of objecten.flatMap(Object.entries)) if (samen[k] == null || samen[k].length === 0) samen[k] = x;
    return w.length ? `[${vorm(objecten.length ? samen : w[0], diepte + 1)}]` : '[]';
  }
  return `{ ${Object.entries(w).slice(0, 40).map(([k, x]) => `${bouwnaam(k)}: ${GEHEIM.test(k) ? '(verborgen)' : vorm(x, diepte + 1)}`).join(', ')} }`;
}

export function beschrijving(bestanden) {
  return bestanden
    .map((b) => {
      const kop = `## ${bestandsnaam(b.naam)}`;
      try {
        return `${kop}\n${vorm(JSON.parse(b.tekst.replace(/^\ufeff/, '')))}`;
      } catch {
        // Losse tekst kan van alles zijn, zoals toestelgegevens. Eén kolom is ook geen tabel.
        if (/\.txt$/i.test(b.naam)) return `${kop}\n(tekst, niet getoond)`;
        const delen = tabellen(b).filter((t) => Object.keys(t.rijen[0]).length > 1).map((t) => t.rijen.slice(0, 3).map((r) => vorm(r)).join('\n'));
        return `${kop}\n${delen.join('\n') || '(geen tabel herkend)'}`;
      }
    })
    .join('\n\n');
}

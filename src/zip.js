// Leest een ZIP-bestand op de telefoon zelf, zonder extra onderdelen: de browser kan al uitpakken.
import { crc32, openSlot, WachtwoordNodig } from './zipslot.js';

const MAX = 50_000_000; // Een export is klein; meer dan dit, alles samen, is een vergissing of een valstrik.

export function alsTekst(bytes) {
  const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
  return new TextDecoder(utf16).decode(bytes);
}

async function pakUit(bytes, ruimte) {
  const delen = [];
  for await (const deel of lees(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')))) {
    ruimte.over -= deel.length;
    if (ruimte.over < 0) throw new Error('Dit bestand is te groot.');
    delen.push(deel);
  }
  return new Uint8Array(await new Blob(delen).arrayBuffer());
}

// Safari kan nog niet rechtstreeks door een stroom lopen.
async function* lees(stroom) {
  const lezer = stroom.getReader();
  for (let stap = await lezer.read(); !stap.done; stap = await lezer.read()) yield stap.value;
}

const VOL = 0xffffffff; // Zo zegt een ZIP: het echte getal staat elders, in de uitbreiding voor grote bestanden.
const groot = (v, p) => Number(v.getBigUint64(p, true));

// Waar de inhoudsopgave staat. Sommige apps schrijven altijd de vorm voor grote bestanden (ZIP64), ook bij kleine.
function vindInhoud(v) {
  let eind = v.byteLength - 22;
  while (eind >= 0 && v.getUint32(eind, true) !== 0x06054b50) eind--;
  if (eind < 0) throw new Error('Dit is geen ZIP-bestand.');
  let [aantal, maat, plek] = [v.getUint16(eind + 10, true), v.getUint32(eind + 12, true), v.getUint32(eind + 16, true)];
  if (eind >= 20 && v.getUint32(eind - 20, true) === 0x07064b50) {
    const p = groot(v, eind - 12);
    if (v.getUint32(p, true) === 0x06064b50) {
      [aantal, maat, plek] = [groot(v, p + 32), groot(v, p + 40), groot(v, p + 48)];
      eind = p;
    }
  }
  // Staat er iets vóór de ZIP, dan is alles evenveel opgeschoven.
  let begin = eind - maat;
  if (begin < 0 || (aantal && v.getUint32(begin, true) !== 0x02014b50)) begin = plek;
  return { aantal, begin, schuif: begin - plek };
}

// De extra velden bij een bestand, op nummer: 1 is ZIP64, 0x9901 is AES. Geeft de plek van de inhoud.
function vindExtra(v, p, tot, nummer) {
  for (; p + 4 <= tot; p += 4 + v.getUint16(p + 2, true)) if (v.getUint16(p, true) === nummer) return p + 4;
  return null;
}

function echteMaten(v, p, tot, velden) {
  let q = vindExtra(v, p, tot, 1);
  if (q === null) return velden;
  return velden.map((w) => {
    if (w !== VOL) return w;
    q += 8;
    return groot(v, q - 8);
  });
}

export const isZip = (bytes) => bytes[0] === 0x50 && bytes[1] === 0x4b;

export async function leesZip(bytes, wachtwoord = '', diepte = 0, ruimte = { over: MAX }) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const { aantal, begin, schuif } = vindInhoud(v);
  const bestanden = [];
  let p = begin;
  for (let i = 0; i < aantal; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('Dit ZIP-bestand is beschadigd.');
    const vlag = v.getUint16(p + 8, true);
    let methode = v.getUint16(p + 10, true);
    const [tijd, crc] = [v.getUint16(p + 12, true), v.getUint32(p + 16, true)];
    const naamEind = p + 46 + v.getUint16(p + 28, true);
    const extraEind = naamEind + v.getUint16(p + 30, true);
    const naam = new TextDecoder().decode(bytes.subarray(p + 46, naamEind));
    const [, lengte, plek] = echteMaten(v, naamEind, extraEind, [v.getUint32(p + 24, true), v.getUint32(p + 20, true), v.getUint32(p + 42, true)]);
    const aesPlek = methode === 99 ? vindExtra(v, naamEind, extraEind, 0x9901) : null;
    p = extraEind + v.getUint16(p + 32, true);
    if (naam.endsWith('/') || /(^|\/)(__MACOSX\/|\.)/.test(naam)) continue;
    const aes = aesPlek === null ? null : v.getUint8(aesPlek + 4);
    if (aes) methode = v.getUint16(aesPlek + 5, true);
    if ((methode !== 0 && methode !== 8) || vlag & 64) throw new Error('Dit soort ZIP-bestand kan de app niet lezen. Pak het eerst uit en kies de losse bestanden.');
    const kop = plek + schuif;
    const start = kop + 30 + v.getUint16(kop + 26, true) + v.getUint16(kop + 28, true);
    let data = bytes.subarray(start, start + lengte);
    if (vlag & 1) data = await openSlot(data, wachtwoord, { aes, controle: (vlag & 8 ? tijd >>> 8 : crc >>> 24) & 0xff });
    const klassiek = vlag & 1 && !aes;
    let inhoud;
    try {
      inhoud = methode ? await pakUit(data, ruimte) : data;
    } catch (fout) {
      // Bij de klassieke soort glipt 1 op de 256 verkeerde wachtwoorden door de eerste controle.
      throw klassiek && ruimte.over >= 0 ? new WachtwoordNodig('Dit wachtwoord klopt niet.') : fout;
    }
    if (klassiek && crc32(inhoud) !== crc) throw new WachtwoordNodig('Dit wachtwoord klopt niet.');
    if (isZip(inhoud) && diepte < 2) bestanden.push(...(await leesZip(inhoud, wachtwoord, diepte + 1, ruimte)));
    else bestanden.push({ naam, tekst: alsTekst(inhoud) });
  }
  return bestanden;
}

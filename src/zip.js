// Leest een ZIP-bestand op de telefoon zelf, zonder extra onderdelen: de browser kan al uitpakken.
const MAX = 50_000_000; // Een export is klein; een groter bestand is een vergissing.

export function alsTekst(bytes) {
  const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
  return new TextDecoder(utf16).decode(bytes);
}

async function pakUit(bytes) {
  const delen = [];
  let totaal = 0;
  for await (const deel of lees(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')))) {
    totaal += deel.length;
    if (totaal > MAX) throw new Error('Dit bestand is te groot.');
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

function uitbreiding(v, p, tot, velden) {
  while (p + 4 <= tot) {
    const lengte = v.getUint16(p + 2, true);
    if (v.getUint16(p, true) === 1) {
      let q = p + 4;
      return velden.map((w) => {
        if (w !== VOL) return w;
        q += 8;
        return groot(v, q - 8);
      });
    }
    p += 4 + lengte;
  }
  return velden;
}

export const isZip = (bytes) => bytes[0] === 0x50 && bytes[1] === 0x4b;

export async function leesZip(bytes, diepte = 0) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const { aantal, begin, schuif } = vindInhoud(v);
  const bestanden = [];
  let p = begin;
  for (let i = 0; i < aantal; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('Dit ZIP-bestand is beschadigd.');
    const [vlag, methode] = [v.getUint16(p + 8, true), v.getUint16(p + 10, true)];
    const naamEind = p + 46 + v.getUint16(p + 28, true);
    const extraEind = naamEind + v.getUint16(p + 30, true);
    const naam = new TextDecoder().decode(bytes.subarray(p + 46, naamEind));
    const [, lengte, plek] = uitbreiding(v, naamEind, extraEind, [v.getUint32(p + 24, true), v.getUint32(p + 20, true), v.getUint32(p + 42, true)]);
    p = extraEind + v.getUint16(p + 32, true);
    if (naam.endsWith('/') || /(^|\/)(__MACOSX\/|\.)/.test(naam)) continue;
    if (vlag & 1) throw new Error('Dit ZIP-bestand is beveiligd met een wachtwoord. Pak het eerst uit en kies de losse bestanden.');
    if (methode !== 0 && methode !== 8) throw new Error('Dit soort ZIP-bestand kan de app niet lezen. Pak het eerst uit en kies de losse bestanden.');
    const kop = plek + schuif;
    const start = kop + 30 + v.getUint16(kop + 26, true) + v.getUint16(kop + 28, true);
    const data = bytes.subarray(start, start + lengte);
    const inhoud = methode ? await pakUit(data) : data;
    if (isZip(inhoud) && diepte < 2) bestanden.push(...(await leesZip(inhoud, diepte + 1)));
    else bestanden.push({ naam, tekst: alsTekst(inhoud) });
  }
  return bestanden;
}

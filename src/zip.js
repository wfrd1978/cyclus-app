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

export async function leesZip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eind = bytes.length - 22;
  while (eind >= 0 && v.getUint32(eind, true) !== 0x06054b50) eind--;
  if (eind < 0) throw new Error('Dit is geen ZIP-bestand.');
  const bestanden = [];
  let p = v.getUint32(eind + 16, true);
  for (let i = v.getUint16(eind + 10, true); i > 0; i--) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('Dit ZIP-bestand is beschadigd.');
    const [vlag, methode] = [v.getUint16(p + 8, true), v.getUint16(p + 10, true)];
    const [lengte, plek] = [v.getUint32(p + 20, true), v.getUint32(p + 42, true)];
    const naamLengte = v.getUint16(p + 28, true);
    const naam = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + naamLengte));
    p += 46 + naamLengte + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (naam.endsWith('/') || /(^|\/)(__MACOSX\/|\.)/.test(naam)) continue;
    if (vlag & 1) throw new Error('Dit ZIP-bestand is beveiligd met een wachtwoord. Pak het eerst uit en kies de losse bestanden.');
    const begin = plek + 30 + v.getUint16(plek + 26, true) + v.getUint16(plek + 28, true);
    const data = bytes.subarray(begin, begin + lengte);
    if (methode !== 0 && methode !== 8) throw new Error('Dit soort ZIP-bestand kan de app niet lezen.');
    bestanden.push({ naam, tekst: alsTekst(methode ? await pakUit(data) : data) });
  }
  return bestanden;
}

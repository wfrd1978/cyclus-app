// Back-up als bestand: het versleutelde pakket, met de bytes als tekst. Zonder de code onleesbaar.
import { haalPakket } from './opslag.js';

const naarTekst = (bytes) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
const naarBytes = (tekst) => Uint8Array.from(atob(tekst), (t) => t.charCodeAt(0));
const elk = (object, doe) => Object.fromEntries(Object.entries(object).map(([naam, waarde]) => [naam, doe(waarde)]));

export async function maakBackup(eigenCode) {
  const pakket = await haalPakket(eigenCode);
  return JSON.stringify({ soort: 'cyclus-backup', versie: 1, ...elk(pakket, (deel) => elk(deel, (w) => (w instanceof Uint8Array ? naarTekst(w) : w))) });
}

export function leesBackup(tekst) {
  try {
    const { soort, versie, kluis, gegevens } = JSON.parse(tekst);
    if (soort !== 'cyclus-backup' || versie !== 1) throw new Error();
    const bytes = (deel) => elk(deel, (w) => (typeof w === 'string' ? naarBytes(w) : w));
    return { kluis: bytes(kluis), gegevens: bytes(gegevens) };
  } catch {
    throw new Error('Dit is geen back-up van Cyclus. Komt het bestand uit een andere app? Ga dan terug en kies ‘Uit een andere app’ of ‘Gegevens overnemen’.');
  }
}

// Via het deelmenu (iPhone: 'Bewaar in Bestanden'), anders als download. Geeft false als ze annuleert.
export async function deelBestand(inhoud, naam, type = 'application/json') {
  const bestand = new File([inhoud], naam, { type });
  if (navigator.canShare?.({ files: [bestand] })) {
    try {
      await navigator.share({ files: [bestand] });
      return true;
    } catch (fout) {
      if (fout.name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(bestand);
  Object.assign(document.createElement('a'), { href: url, download: naam }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

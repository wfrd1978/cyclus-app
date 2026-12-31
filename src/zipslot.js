// Opent ZIP-bestanden met een wachtwoord. Er zijn twee soorten: de klassieke versleuteling en AES (WinZip).
// Het wachtwoord blijft alleen in het geheugen en wordt nergens bewaard.
export class WachtwoordNodig extends Error {}
const FOUT = 'Dit wachtwoord klopt niet.';

// ---------- Klassiek ----------

const TABEL = Uint32Array.from({ length: 256 }, (_, i) => {
  let c = i;
  for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  return c;
});
const stap = (crc, byte) => (crc >>> 8) ^ TABEL[(crc ^ byte) & 0xff];
export const crc32 = (bytes) => ~bytes.reduce(stap, ~0) >>> 0;

function openKlassiek(data, wachtwoord, controle) {
  const k = [0x12345678, 0x23456789, 0x34567890];
  const draai = (byte) => {
    k[0] = stap(k[0], byte);
    k[1] = (Math.imul(k[1] + (k[0] & 0xff), 134775813) + 1) | 0;
    k[2] = stap(k[2], k[1] >>> 24);
  };
  wachtwoord.forEach(draai);
  const uit = data.map((byte) => {
    const t = (k[2] | 2) & 0xffff;
    const open = byte ^ ((Math.imul(t, t ^ 1) >>> 8) & 0xff);
    draai(open);
    return open;
  });
  // De eerste twaalf bytes zijn vulling; de laatste daarvan verraadt een verkeerd wachtwoord.
  if (uit[11] !== controle) throw new WachtwoordNodig(FOUT);
  return uit.subarray(12);
}

// ---------- AES ----------

async function openAes(data, wachtwoord, sterkte) {
  const maat = [16, 24, 32][sterkte - 1];
  const zoutMaat = maat / 2;
  const basis = await crypto.subtle.importKey('raw', wachtwoord, 'PBKDF2', false, ['deriveBits']);
  // 1000 rondes SHA-1 is wat het ZIP-formaat voorschrijft; de gegevens van Cyclus zelf zijn veel sterker beveiligd.
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-1', salt: data.subarray(0, zoutMaat), iterations: 1000 }, basis, (2 * maat + 2) * 8));
  if (bits[2 * maat] !== data[zoutMaat] || bits[2 * maat + 1] !== data[zoutMaat + 1]) throw new WachtwoordNodig(FOUT);
  const inhoud = data.subarray(zoutMaat + 2, -10);
  const zegel = await crypto.subtle.importKey('raw', bits.subarray(maat, 2 * maat), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const echt = new Uint8Array(await crypto.subtle.sign('HMAC', zegel, inhoud));
  if (data.subarray(-10).some((b, i) => b !== echt[i])) throw new WachtwoordNodig(FOUT);

  // ZIP telt de blokken van links naar rechts, de browser andersom. Daarom gaat elk blok apart.
  const sleutel = await crypto.subtle.importKey('raw', bits.subarray(0, maat), 'AES-CTR', false, ['decrypt']);
  const uit = new Uint8Array(inhoud.length);
  const TEGELIJK = 2048;
  for (let begin = 0; begin < inhoud.length; begin += TEGELIJK * 16) {
    const blokken = [];
    for (let p = begin; p < Math.min(begin + TEGELIJK * 16, inhoud.length); p += 16) {
      const counter = new Uint8Array(16);
      new DataView(counter.buffer).setUint32(0, p / 16 + 1, true);
      blokken.push(crypto.subtle.decrypt({ name: 'AES-CTR', counter, length: 128 }, sleutel, inhoud.subarray(p, p + 16)).then((b) => uit.set(new Uint8Array(b), p)));
    }
    await Promise.all(blokken);
  }
  return uit;
}

// 'aes' is de sterkte (1 tot en met 3), of null bij de klassieke soort.
export async function openSlot(data, wachtwoord, { aes, controle }) {
  if (!wachtwoord) throw new WachtwoordNodig('Dit ZIP-bestand heeft een wachtwoord.');
  const bytes = new TextEncoder().encode(wachtwoord);
  return aes ? openAes(data, bytes, aes) : openKlassiek(data, bytes, controle);
}

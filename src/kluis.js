// De versleuteling. Een willekeurige sleutel versleutelt de gegevens. Die sleutel zit achter een slot
// dat opengaat met de toegangscode, en als ze dat wil ook achter een tweede slot voor Face ID.
// Zonder toegangscode gaat het slot open met een sleutel die de browser op dit toestel bewaart en niet als tekst afgeeft.
// Bij een andere code komt er ook een nieuwe sleutel: een oude back-up met de oude code opent dan niets nieuws.
const RONDES = 600_000;
const MAX_RONDES = 5_000_000;
const BLOK = 16_384; // De lengte van het pakket verraadt zo hooguit ongeveer hoeveel er is ingevuld.

export class FouteCode extends Error {}

const willekeurig = (aantal) => crypto.getRandomValues(new Uint8Array(aantal));
const AES = { name: 'AES-GCM', length: 256 };
const SLOT = ['wrapKey', 'unwrapKey'];
const LEZEN = ['encrypt', 'decrypt'];

async function uitCode(code, zout, rondes) {
  // NFKC: een é is altijd dezelfde é, hoe het toetsenbord hem ook opslaat.
  const ruw = new TextEncoder().encode(code.normalize('NFKC'));
  const basis = await crypto.subtle.importKey('raw', ruw, 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: zout, iterations: rondes }, basis, AES, false, SLOT);
}

// Het geheim van Face ID is al 32 willekeurige bytes; dat heeft geen duizenden rondes nodig.
async function uitGeheim(geheim, zout) {
  const basis = await crypto.subtle.importKey('raw', geheim, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: zout, info: new TextEncoder().encode('cyclus') }, basis, AES, false, SLOT);
}

async function opSlot(sleutel, slotSleutel) {
  const iv = willekeurig(12);
  return { iv, slot: new Uint8Array(await crypto.subtle.wrapKey('raw', sleutel, slotSleutel, { name: 'AES-GCM', iv })) };
}

async function vanSlot({ iv, slot }, slotSleutel) {
  try {
    return await crypto.subtle.unwrapKey('raw', slot, slotSleutel, { name: 'AES-GCM', iv }, 'AES-GCM', true, LEZEN);
  } catch {
    throw new FouteCode('Deze code klopt niet.');
  }
}

async function kluisZonderCode(sleutel) {
  const toestel = await crypto.subtle.generateKey(AES, false, SLOT);
  return { versie: 1, toestel, ...(await opSlot(sleutel, toestel)) };
}

// Zonder code (null) blijft het slot op dit toestel vanzelf open gaan.
async function kluisVoor(sleutel, code) {
  if (code === null) return kluisZonderCode(sleutel);
  const zout = willekeurig(16);
  return { versie: 1, rondes: RONDES, zout, ...(await opSlot(sleutel, await uitCode(code, zout, RONDES))) };
}

export async function maakKluis(code) {
  const sleutel = await crypto.subtle.generateKey(AES, true, LEZEN);
  return { sleutel, kluis: await kluisVoor(sleutel, code) };
}

export async function openKluis(kluis, code) {
  if (kluis.toestel) return vanSlot(kluis, kluis.toestel);
  if (!(kluis.rondes >= RONDES && kluis.rondes <= MAX_RONDES)) throw new Error('Onbekend slot.');
  return vanSlot(kluis, await uitCode(code, kluis.zout, kluis.rondes));
}

export async function slotMetGeheim(sleutel, geheim, zout) {
  return opSlot(sleutel, await uitGeheim(geheim, zout));
}
export async function openMetGeheim(slot, geheim) {
  return vanSlot(slot, await uitGeheim(geheim, slot.zout));
}

export async function versleutel(sleutel, inhoud) {
  const iv = willekeurig(12);
  const kaal = new TextEncoder().encode(JSON.stringify(inhoud));
  // Aangevuld met spaties; die slaat het lezen vanzelf over.
  const tekst = new Uint8Array(Math.ceil(kaal.length / BLOK) * BLOK).fill(0x20);
  tekst.set(kaal);
  return { iv, data: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, sleutel, tekst)) };
}

export async function ontsleutel(sleutel, pakket) {
  const ruw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: pakket.iv }, sleutel, pakket.data);
  return JSON.parse(new TextDecoder().decode(ruw));
}

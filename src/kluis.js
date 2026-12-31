// De versleuteling. Een willekeurige sleutel versleutelt de gegevens; de toegangscode zet die sleutel
// op slot. Zo hoeft bij een nieuwe code alleen het slot te veranderen, niet alle gegevens.
const RONDES = 600_000;

export class FouteCode extends Error {}

const willekeurig = (aantal) => crypto.getRandomValues(new Uint8Array(aantal));

async function sleutelUitCode(code, zout, rondes) {
  // NFKC: een é is altijd dezelfde é, hoe het toetsenbord hem ook opslaat.
  const ruw = new TextEncoder().encode(code.normalize('NFKC'));
  const basis = await crypto.subtle.importKey('raw', ruw, 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: zout, iterations: rondes },
    basis,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey']
  );
}

async function opSlot(sleutel, code) {
  const zout = willekeurig(16);
  const iv = willekeurig(12);
  const codeSleutel = await sleutelUitCode(code, zout, RONDES);
  const slot = new Uint8Array(await crypto.subtle.wrapKey('raw', sleutel, codeSleutel, { name: 'AES-GCM', iv }));
  return { versie: 1, rondes: RONDES, zout, iv, slot };
}

async function vanSlot(kluis, code, uitneembaar) {
  const codeSleutel = await sleutelUitCode(code, kluis.zout, kluis.rondes);
  try {
    return await crypto.subtle.unwrapKey('raw', kluis.slot, codeSleutel, { name: 'AES-GCM', iv: kluis.iv }, 'AES-GCM', uitneembaar, ['encrypt', 'decrypt']);
  } catch {
    throw new FouteCode('Deze code klopt niet.');
  }
}

export async function maakKluis(code) {
  const sleutel = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const kluis = await opSlot(sleutel, code);
  return { kluis, sleutel: await vanSlot(kluis, code, false) };
}

export const openKluis = (kluis, code) => vanSlot(kluis, code, false);

export async function wijzigCode(kluis, oud, nieuw) {
  return opSlot(await vanSlot(kluis, oud, true), nieuw);
}

export async function versleutel(sleutel, inhoud) {
  const iv = willekeurig(12);
  const tekst = new TextEncoder().encode(JSON.stringify(inhoud));
  return { iv, data: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, sleutel, tekst)) };
}

export async function ontsleutel(sleutel, pakket) {
  const ruw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: pakket.iv }, sleutel, pakket.data);
  return JSON.parse(new TextDecoder().decode(ruw));
}

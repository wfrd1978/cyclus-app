// De enige plek die de database aanraakt. Daarin staan alleen sloten en één versleuteld pakket.
import Dexie from 'dexie';
import { controleer, omzetten } from './gegevens.js';
import { kluisVoor, maakKluis, ontsleutel, openKluis, openMetGeheim, slotMetGeheim, versleutel, wijzigCode } from './kluis.js';

const db = new Dexie('cyclus-app');
db.version(1).stores({ kast: '' });

let sleutel = null;
// Wijzigingen gaan één voor één de database in, zodat de laatste altijd wint.
let rij = Promise.resolve();

export const isIngericht = async () => Boolean(await db.kast.get('kluis'));

export const heeftCode = async () => !(await db.kast.get('kluis')).toestel;

// 'code' is null als ze er geen wil.
export async function richtIn(code, gegevens) {
  const nieuw = await maakKluis(code);
  const pakket = await versleutel(nieuw.sleutel, gegevens);
  // 'add' weigert als er al iets staat: bestaande gegevens worden zo nooit overschreven.
  await db.transaction('rw', db.kast, async () => {
    await db.kast.add(nieuw.kluis, 'kluis');
    await db.kast.add(pakket, 'gegevens');
  });
  sleutel = nieuw.sleutel;
}

async function openMet(nieuweSleutel) {
  const gegevens = omzetten(await ontsleutel(nieuweSleutel, await db.kast.get('gegevens')));
  sleutel = nieuweSleutel;
  return gegevens;
}

export async function ontgrendel(code) {
  await rij;
  return openMet(await openKluis(await db.kast.get('kluis'), code));
}

export function vergrendel() {
  sleutel = null;
}

export function bewaar(gegevens) {
  const metSleutel = sleutel;
  const klus = rij.then(async () => {
    if (!metSleutel) throw new Error('De app zit op slot.');
    await db.kast.put(await versleutel(metSleutel, gegevens), 'gegevens');
  });
  rij = klus.catch(() => {});
  return klus;
}

// Ook om de code aan te zetten (oud is dan leeg) of uit te zetten (nieuw is null).
export async function nieuweCode(oud, nieuw) {
  const kluis = await wijzigCode(await db.kast.get('kluis'), oud, nieuw);
  await db.transaction('rw', db.kast, async () => {
    await db.kast.put(kluis, 'kluis');
    if (nieuw === null) await db.kast.delete('gezicht');
  });
}

// ---------- Face ID ----------

export const gezichtSlot = () => db.kast.get('gezicht');

export async function gezichtAan({ id, zout, geheim }) {
  await db.kast.put({ id, zout, ...(await slotMetGeheim(sleutel, geheim, zout)) }, 'gezicht');
}

export const gezichtUit = () => db.kast.delete('gezicht');

export async function ontgrendelMetGeheim(geheim) {
  await rij;
  return openMet(await openMetGeheim(await gezichtSlot(), geheim));
}

// ---------- Back-up: precies wat in de database staat, dus ook versleuteld ----------

// Zonder toegangscode krijgt het bestand een eigen code: de sleutel van dit toestel kan niet mee.
export async function haalPakket(eigenCode) {
  await rij;
  return { kluis: eigenCode ? await kluisVoor(sleutel, eigenCode) : await db.kast.get('kluis'), gegevens: await db.kast.get('gegevens') };
}

// Vervangt alles, maar pas nadat de code past en de inhoud klopt.
export async function zetPakketTerug({ kluis, gegevens }, code) {
  const open = await openKluis(kluis, code);
  const inhoud = controleer(await ontsleutel(open, gegevens));
  await rij;
  await db.transaction('rw', db.kast, async () => {
    await db.kast.clear();
    await db.kast.put(kluis, 'kluis');
    await db.kast.put(gegevens, 'gegevens');
  });
  sleutel = open;
  return inhoud;
}

export async function wisAlles() {
  await rij;
  sleutel = null;
  await db.kast.clear();
}

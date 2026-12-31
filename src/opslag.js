// De enige plek die de database aanraakt. In de database staan alleen het slot en één versleuteld pakket.
import Dexie from 'dexie';
import { maakKluis, ontsleutel, openKluis, versleutel, wijzigCode } from './kluis.js';

const db = new Dexie('cyclus-app');
db.version(1).stores({ kast: '' });

let sleutel = null;
// Wijzigingen gaan één voor één de database in, zodat de laatste altijd wint.
let rij = Promise.resolve();

export const isIngericht = async () => Boolean(await db.kast.get('kluis'));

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

export async function ontgrendel(code) {
  await rij;
  const open = await openKluis(await db.kast.get('kluis'), code);
  const gegevens = await ontsleutel(open, await db.kast.get('gegevens'));
  sleutel = open;
  return gegevens;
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

export async function nieuweCode(oud, nieuw) {
  await db.kast.put(await wijzigCode(await db.kast.get('kluis'), oud, nieuw), 'kluis');
}

export async function wisAlles() {
  await rij;
  sleutel = null;
  await db.kast.clear();
}

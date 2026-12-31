// De enige plek die de database aanraakt. Daarin staan alleen sloten en één versleuteld pakket.
import Dexie from 'dexie';
import { controleer, omzetten } from './gegevens.js';
import { maakKluis, ontsleutel, openKluis, openMetGeheim, slotMetGeheim, versleutel } from './kluis.js';

const db = new Dexie('cyclus-app');
db.version(1).stores({ kast: '' });

// Een ander venster heeft intussen iets bewaard, teruggezet of gewist.
export class AnderVenster extends Error {}

// Van het slot: de sleutel, en het kenmerk van het pakket dat dit venster het laatst las of schreef.
let open = null;

// Alles wat schrijft gaat één voor één, zodat de laatste wijziging altijd wint.
let rij = Promise.resolve();
function inRij(doe) {
  const klus = rij.then(doe);
  rij = klus.catch(() => {});
  return klus;
}

const zelfde = (a, b) => Boolean(a && b) && a.length === b.length && a.every((x, i) => x === b[i]);

// Schrijft alleen als er nog staat wat dit venster kent. Anders zou het een nieuwer pakket overschrijven, of
// gegevens achterlaten waar geen slot meer bij past. De iv is bij elk pakket anders en dus een goed kenmerk.
async function schrijf(iv, doe) {
  await db.transaction('rw', db.kast, async () => {
    if (!zelfde((await db.kast.get('gegevens'))?.iv, iv)) throw new AnderVenster('Cyclus is in een ander venster gewijzigd.');
    await doe();
  });
}

export const isIngericht = async () => Boolean(await db.kast.get('kluis'));

export const heeftCode = async () => !(await db.kast.get('kluis')).toestel;

export async function isActueel() {
  await rij;
  return !open || zelfde((await db.kast.get('gegevens'))?.iv, open.iv);
}

// 'code' is null als ze er geen wil.
export async function richtIn(code, gegevens) {
  const nieuw = await maakKluis(code);
  const pakket = await versleutel(nieuw.sleutel, gegevens);
  // 'add' weigert als er al iets staat: bestaande gegevens worden zo nooit overschreven.
  await db.transaction('rw', db.kast, async () => {
    await db.kast.add(nieuw.kluis, 'kluis');
    await db.kast.add(pakket, 'gegevens');
  });
  open = { sleutel: nieuw.sleutel, iv: pakket.iv };
}

async function openMet(sleutel) {
  const pakket = await db.kast.get('gegevens');
  const gegevens = omzetten(await ontsleutel(sleutel, pakket));
  open = { sleutel, iv: pakket.iv };
  return gegevens;
}

export async function ontgrendel(code) {
  await rij;
  return openMet(await openKluis(await db.kast.get('kluis'), code));
}

export function vergrendel() {
  open = null;
}

export function bewaar(gegevens) {
  const met = open;
  return inRij(async () => {
    if (!met) throw new Error('De app zit op slot.');
    const pakket = await versleutel(met.sleutel, gegevens);
    await schrijf(met.iv, () => db.kast.put(pakket, 'gegevens'));
    met.iv = pakket.iv;
  });
}

// Ook om de code aan te zetten (oud is dan leeg) of uit te zetten (nieuw is null). Alles krijgt een nieuwe sleutel,
// dus Face ID moet daarna opnieuw aan.
export function nieuweCode(oud, nieuw) {
  const met = open;
  return inRij(async () => {
    const pakket = await db.kast.get('gegevens');
    const inhoud = await ontsleutel(await openKluis(await db.kast.get('kluis'), oud), pakket);
    const { kluis, sleutel } = await maakKluis(nieuw);
    const vers = await versleutel(sleutel, inhoud);
    await schrijf(pakket.iv, async () => {
      await db.kast.put(kluis, 'kluis');
      await db.kast.put(vers, 'gegevens');
      await db.kast.delete('gezicht');
    });
    if (met) Object.assign(met, { sleutel, iv: vers.iv });
  });
}

// ---------- Face ID ----------

export const gezichtSlot = () => db.kast.get('gezicht');

export async function gezichtAan({ id, zout, geheim }) {
  const slot = { id, zout, ...(await slotMetGeheim(open.sleutel, geheim, zout)) };
  await inRij(() => schrijf(open?.iv, () => db.kast.put(slot, 'gezicht')));
}

export const gezichtUit = () => db.kast.delete('gezicht');

export async function ontgrendelMetGeheim(geheim) {
  await rij;
  return openMet(await openMetGeheim(await gezichtSlot(), geheim));
}

// ---------- Back-up: het versleutelde pakket ----------

// Zonder toegangscode krijgt het bestand een eigen code én een eigen sleutel: die van dit toestel gaat niet mee.
export async function haalPakket(eigenCode) {
  await rij;
  const gegevens = await db.kast.get('gegevens');
  if (!eigenCode) return { kluis: await db.kast.get('kluis'), gegevens };
  const inhoud = await ontsleutel(open.sleutel, gegevens);
  const { kluis, sleutel } = await maakKluis(eigenCode);
  return { kluis, gegevens: await versleutel(sleutel, inhoud) };
}

// Vervangt alles, maar pas nadat de code past en de inhoud klopt.
export async function zetPakketTerug({ kluis, gegevens }, code) {
  const sleutel = await openKluis(kluis, code);
  const inhoud = controleer(await ontsleutel(sleutel, gegevens));
  await inRij(() =>
    db.transaction('rw', db.kast, async () => {
      await db.kast.clear();
      await db.kast.put(kluis, 'kluis');
      await db.kast.put(gegevens, 'gegevens');
    })
  );
  open = { sleutel, iv: gegevens.iv };
  return inhoud;
}

export async function wisAlles() {
  open = null;
  await inRij(() => db.kast.clear());
}

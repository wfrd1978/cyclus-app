import { describe, expect, it } from 'vitest';
import { FouteCode, maakKluis, ontsleutel, openKluis, versleutel, wijzigCode } from '../src/kluis.js';

const GEHEIM = { functies: ['stemming'], dagen: { '2020-01-02': { notitie: 'verzonnen' } } };

describe('kluis', () => {
  it('geeft met de juiste code precies terug wat erin ging', async () => {
    const { kluis, sleutel } = await maakKluis('zomer-regen');
    const pakket = await versleutel(sleutel, GEHEIM);
    expect(await ontsleutel(await openKluis(kluis, 'zomer-regen'), pakket)).toEqual(GEHEIM);
  });

  it('weigert een foute code', async () => {
    const { kluis } = await maakKluis('zomer-regen');
    await expect(openKluis(kluis, 'zomer-Regen')).rejects.toBeInstanceOf(FouteCode);
  });

  it('bewaart code en inhoud nergens leesbaar', async () => {
    const { kluis, sleutel } = await maakKluis('zomer-regen');
    const pakket = await versleutel(sleutel, GEHEIM);
    const ruw = [kluis.zout, kluis.iv, kluis.slot, pakket.iv, pakket.data].map((b) => Buffer.from(b).toString('latin1')).join('');
    for (const woord of ['zomer', 'stemming', '2020-01-02', 'verzonnen']) expect(ruw).not.toContain(woord);
  });

  it('versleutelt hetzelfde nooit twee keer hetzelfde', async () => {
    const { sleutel } = await maakKluis('zomer-regen');
    const [a, b] = [await versleutel(sleutel, GEHEIM), await versleutel(sleutel, GEHEIM)];
    expect(Buffer.from(a.data).equals(Buffer.from(b.data))).toBe(false);
  });

  it('houdt de gegevens leesbaar na het wijzigen van de code', async () => {
    const { kluis, sleutel } = await maakKluis('zomer-regen');
    const pakket = await versleutel(sleutel, GEHEIM);
    const nieuw = await wijzigCode(kluis, 'zomer-regen', 'winter-zon');
    expect(await ontsleutel(await openKluis(nieuw, 'winter-zon'), pakket)).toEqual(GEHEIM);
    await expect(openKluis(nieuw, 'zomer-regen')).rejects.toBeInstanceOf(FouteCode);
    await expect(wijzigCode(kluis, 'fout-fout', 'x')).rejects.toBeInstanceOf(FouteCode);
  });

  it('ziet é als hetzelfde teken, hoe het toetsenbord het ook opslaat', async () => {
    const { kluis } = await maakKluis('caf\u00e9-noir');
    await expect(openKluis(kluis, 'cafe\u0301-noir')).resolves.toBeTruthy();
  });
});

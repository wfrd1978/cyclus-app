import { describe, expect, it } from 'vitest';
import { FouteCode, maakKluis, ontsleutel, openKluis, versleutel } from '../src/kluis.js';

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

  it('verraadt met de lengte niet dat er een dag bij kwam', async () => {
    const { sleutel } = await maakKluis('zomer-regen');
    const meer = { ...GEHEIM, dagen: { ...GEHEIM.dagen, '2020-01-03': { menstruatie: true } } };
    expect((await versleutel(sleutel, meer)).data.length).toBe((await versleutel(sleutel, GEHEIM)).data.length);
  });

  it('weigert een slot dat te makkelijk te kraken is', async () => {
    const { kluis } = await maakKluis('zomer-regen');
    await expect(openKluis({ ...kluis, rondes: 1 }, 'zomer-regen')).rejects.toThrow('Onbekend slot');
  });

  it('ziet é als hetzelfde teken, hoe het toetsenbord het ook opslaat', async () => {
    const { kluis } = await maakKluis('caf\u00e9-noir');
    await expect(openKluis(kluis, 'cafe\u0301-noir')).resolves.toBeTruthy();
  });
});

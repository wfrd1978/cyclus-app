import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { leesBackup, maakBackup } from '../src/backup.js';
import { kies, nieuweGegevens } from '../src/gegevens.js';
import { FouteCode } from '../src/kluis.js';
import * as opslag from '../src/opslag.js';

const G = kies(nieuweGegevens(['symptomen']), '2020-01-02', 'symptomen', 'hoofdpijn', '2020-01-02');
beforeEach(() => opslag.wisAlles());

describe('back-up', () => {
  it('komt op een lege telefoon volledig terug, en is zelf onleesbaar', async () => {
    await opslag.richtIn('zomer-regen', G);
    const tekst = await maakBackup();
    expect(tekst).not.toMatch(/hoofdpijn|2020-01-02|zomer/);
    await opslag.wisAlles();
    expect(await opslag.zetPakketTerug(leesBackup(tekst), 'zomer-regen')).toEqual(G);
    opslag.vergrendel();
    expect(await opslag.ontgrendel('zomer-regen')).toEqual(G);
  });

  it('laat de huidige gegevens staan bij een foute code of verkeerd bestand', async () => {
    await opslag.richtIn('zomer-regen', nieuweGegevens());
    const tekst = await maakBackup();
    await opslag.bewaar(G);
    await expect(opslag.zetPakketTerug(leesBackup(tekst), 'fout-fout')).rejects.toBeInstanceOf(FouteCode);
    for (const rommel of ['', '{}', '[]', '{"soort":"cyclus-backup","versie":1}', tekst.slice(0, 80)]) expect(() => leesBackup(rommel)).toThrow('geen back-up');
    opslag.vergrendel();
    expect(await opslag.ontgrendel('zomer-regen')).toEqual(G);
  });

  it('krijgt een eigen code als de app er geen heeft', async () => {
    await opslag.richtIn(null, G);
    const tekst = await maakBackup('winter-zon');
    expect(tekst).not.toMatch(/toestel|hoofdpijn/);
    expect(await opslag.heeftCode()).toBe(false);
    await opslag.wisAlles();
    expect(await opslag.zetPakketTerug(leesBackup(tekst), 'winter-zon')).toEqual(G);
    expect(await opslag.heeftCode()).toBe(true);
  });

  it('merkt een beschadigde back-up op', async () => {
    await opslag.richtIn('zomer-regen', G);
    const pakket = leesBackup(await maakBackup());
    pakket.gegevens.data[5] ^= 1;
    await expect(opslag.zetPakketTerug(pakket, 'zomer-regen')).rejects.toThrow();
    expect(await opslag.isIngericht()).toBe(true);
  });
});

describe('Face ID', () => {
  const geheim = new Uint8Array(32).fill(7);
  const pasje = { id: new Uint8Array(4), zout: new Uint8Array(32).fill(1), geheim };

  it('opent met het geheim van de telefoon, niet met een ander, en niet meer na een nieuwe code', async () => {
    await opslag.richtIn('zomer-regen', G);
    await opslag.gezichtAan(pasje);
    opslag.vergrendel();
    expect(await opslag.ontgrendelMetGeheim(geheim)).toEqual(G);
    await expect(opslag.ontgrendelMetGeheim(new Uint8Array(32))).rejects.toBeInstanceOf(FouteCode);
    await opslag.nieuweCode('zomer-regen', 'winter-zon');
    expect(await opslag.gezichtSlot()).toBeUndefined();
  });

  it('bewaart het geheim niet, en verdwijnt bij het terugzetten van een back-up', async () => {
    await opslag.richtIn('zomer-regen', G);
    await opslag.gezichtAan(pasje);
    expect(await opslag.gezichtSlot()).not.toHaveProperty('geheim');
    await opslag.zetPakketTerug(leesBackup(await maakBackup()), 'zomer-regen');
    expect(await opslag.gezichtSlot()).toBeUndefined();
  });
});

import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import * as opslag from '../src/opslag.js';
import { nieuweGegevens } from '../src/gegevens.js';
import { FouteCode } from '../src/kluis.js';

beforeEach(() => opslag.wisAlles());

describe('opslag', () => {
  it('weet of de app al is ingericht', async () => {
    expect(await opslag.isIngericht()).toBe(false);
    await opslag.richtIn('zomer-regen', nieuweGegevens());
    expect(await opslag.isIngericht()).toBe(true);
  });

  it('overschrijft bestaande gegevens nooit bij opnieuw inrichten', async () => {
    await opslag.richtIn('zomer-regen', nieuweGegevens(['slaap']));
    await expect(opslag.richtIn('andere-code', nieuweGegevens())).rejects.toThrow();
    expect((await opslag.ontgrendel('zomer-regen')).functies).toContain('slaap');
  });

  it('bewaart de laatste wijziging, ook bij snel achter elkaar tikken', async () => {
    await opslag.richtIn('zomer-regen', nieuweGegevens());
    await Promise.all([opslag.bewaar(nieuweGegevens(['slaap'])), opslag.bewaar(nieuweGegevens(['stemming']))]);
    opslag.vergrendel();
    expect((await opslag.ontgrendel('zomer-regen')).functies).toEqual(['menstruatie', 'stemming']);
  });

  it('schrijft niets als de app op slot zit', async () => {
    await opslag.richtIn('zomer-regen', nieuweGegevens());
    opslag.vergrendel();
    await expect(opslag.bewaar(nieuweGegevens(['slaap']))).rejects.toThrow();
  });

  it('wijzigt de code zonder gegevens te verliezen', async () => {
    await opslag.richtIn('zomer-regen', nieuweGegevens(['slaap']));
    await opslag.nieuweCode('zomer-regen', 'winter-zon');
    await opslag.bewaar(nieuweGegevens(['stemming']));
    opslag.vergrendel();
    await expect(opslag.ontgrendel('zomer-regen')).rejects.toBeInstanceOf(FouteCode);
    expect((await opslag.ontgrendel('winter-zon')).functies).toContain('stemming');
  });

  it('wist echt alles', async () => {
    await opslag.richtIn('zomer-regen', nieuweGegevens());
    await opslag.wisAlles();
    expect(await opslag.isIngericht()).toBe(false);
  });
});

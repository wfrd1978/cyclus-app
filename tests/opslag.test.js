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

  it('werkt zonder code, met een sleutel die niet uit te lezen is', async () => {
    await opslag.richtIn(null, nieuweGegevens(['slaap']));
    expect(await opslag.heeftCode()).toBe(false);
    opslag.vergrendel();
    expect((await opslag.ontgrendel()).functies).toContain('slaap');
    const { kluis } = await opslag.haalPakket();
    expect(kluis.toestel.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('raw', kluis.toestel)).rejects.toThrow();
  });

  it('zet de code aan en weer uit zonder gegevens te verliezen; uit kan alleen met de juiste code', async () => {
    await opslag.richtIn(null, nieuweGegevens(['slaap']));
    await opslag.nieuweCode(undefined, 'zomer-regen');
    expect(await opslag.heeftCode()).toBe(true);
    opslag.vergrendel();
    await expect(opslag.ontgrendel()).rejects.toThrow();
    await expect(opslag.nieuweCode('fout-fout', null)).rejects.toBeInstanceOf(FouteCode);
    await opslag.ontgrendel('zomer-regen');
    await opslag.gezichtAan({ id: new Uint8Array(4), zout: new Uint8Array(32), geheim: new Uint8Array(32) });
    await opslag.nieuweCode('zomer-regen', null);
    expect(await opslag.gezichtSlot()).toBeUndefined();
    opslag.vergrendel();
    expect((await opslag.ontgrendel()).functies).toContain('slaap');
  });

  it('zet gegevens van de vorige versie om bij het openen', async () => {
    const { gezien, weergave, ...oud } = { ...nieuweGegevens(['slaap']), versie: 1 };
    await opslag.richtIn('zomer-regen', oud);
    opslag.vergrendel();
    expect(await opslag.ontgrendel('zomer-regen')).toEqual(nieuweGegevens(['slaap']));
    await opslag.bewaar({ ...oud, versie: 2, gezien: ['x'] });
    expect(await opslag.ontgrendel('zomer-regen')).toEqual({ ...nieuweGegevens(['slaap']), gezien: ['x'] });
  });

  it('wist echt alles', async () => {
    await opslag.richtIn('zomer-regen', nieuweGegevens());
    await opslag.wisAlles();
    expect(await opslag.isIngericht()).toBe(false);
  });
});

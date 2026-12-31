import { describe, expect, it } from 'vitest';
import { ALLE_FUNCTIES, kiesFuncties, nieuweGegevens, staatAan } from '../src/gegevens.js';

describe('functies kiezen', () => {
  it('begint met alleen menstruatie', () => {
    const g = nieuweGegevens();
    expect(ALLE_FUNCTIES.filter((f) => staatAan(g, f.id)).map((f) => f.id)).toEqual(['menstruatie']);
  });

  it('houdt menstruatie altijd aan en negeert onbekende en dubbele keuzes', () => {
    const g = kiesFuncties(nieuweGegevens(), ['stemming', 'bestaat-niet', 'stemming']);
    expect(g.functies).toEqual(['menstruatie', 'stemming']);
  });

  it('wist niets als een functie uit gaat', () => {
    const vol = { ...nieuweGegevens(['notities']), dagen: { '2020-01-02': { notities: 'verzonnen' } } };
    const uit = kiesFuncties(vol, []);
    expect(staatAan(uit, 'notities')).toBe(false);
    expect(uit.dagen).toEqual(vol.dagen);
  });
});

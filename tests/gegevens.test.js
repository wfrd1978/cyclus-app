import { describe, expect, it } from 'vitest';
import { ALLE_FUNCTIES, bijwerken, controleer, kies, kiesFuncties, nieuweGegevens, optiesVan, staatAan, voegEigenToe, zetMenstruatie, zetWaarde } from '../src/gegevens.js';

const D = '2020-01-02';

describe('functies kiezen', () => {
  it('begint met alleen menstruatie', () => {
    const g = nieuweGegevens();
    expect(ALLE_FUNCTIES.filter((f) => staatAan(g, f.id)).map((f) => f.id)).toEqual(['menstruatie']);
  });

  it('houdt menstruatie altijd aan en negeert onbekende en dubbele keuzes', () => {
    expect(kiesFuncties(nieuweGegevens(), ['stemming', 'bestaat-niet', 'stemming']).functies).toEqual(['menstruatie', 'stemming']);
  });

  it('wist niets als een functie uit gaat', () => {
    const vol = zetWaarde(nieuweGegevens(['notities']), D, 'notities', 'verzonnen');
    expect(kiesFuncties(vol, []).dagen).toEqual(vol.dagen);
  });
});

describe('een dag invullen', () => {
  it('zet meerdere symptomen aan en weer uit, en ruimt een lege dag op', () => {
    let g = kies(nieuweGegevens(), D, 'symptomen', 'hoofdpijn', D);
    g = kies(g, D, 'symptomen', 'rugpijn', D);
    expect(g.dagen[D].symptomen).toEqual(['hoofdpijn', 'rugpijn']);
    g = kies(kies(g, D, 'symptomen', 'hoofdpijn', D), D, 'symptomen', 'rugpijn', D);
    expect(g.dagen).toEqual({});
  });

  it('vervangt bij een enkele keuze, en bij tegengestelde keuzes', () => {
    let g = kies(kies(nieuweGegevens(), D, 'energie', 'leeg', D), D, 'energie', 'vol', D);
    expect(g.dagen[D].energie).toEqual(['vol']);
    g = kies(kies(kies(g, D, 'testen', 'ov-pos', D), D, 'testen', 'zw-neg', D), D, 'testen', 'ov-neg', D);
    expect(g.dagen[D].testen).toEqual(['zw-neg', 'ov-neg']);
  });

  it('begrijpt dat bloedverlies menstruatie is, maar spotting niet', () => {
    expect(optiesVan(nieuweGegevens(), 'bloedverlies').map((x) => x.id)).toEqual(['spotting', 'licht', 'gemiddeld', 'hevig', 'zeer-hevig']);
    expect(kies(nieuweGegevens(), D, 'bloedverlies', 'spotting', D).dagen[D].menstruatie).toBeUndefined();
    expect(kies(nieuweGegevens(), D, 'bloedverlies', 'hevig', D).dagen[D].menstruatie).toBe(true);
    const hersteld = kies(kies(nieuweGegevens(), D, 'bloedverlies', 'licht', D), D, 'bloedverlies', 'spotting', D);
    expect(hersteld.dagen).toEqual({ [D]: { bloedverlies: ['spotting'] } });
    expect(hersteld.lopend).toBeNull();
  });

  it('verandert de oude gegevens niet', () => {
    const oud = nieuweGegevens();
    kies(oud, D, 'symptomen', 'hoofdpijn', D);
    expect(oud).toEqual(nieuweGegevens());
  });

  it('bewaart eigen symptomen zonder dubbele', () => {
    let g = voegEigenToe(nieuweGegevens(), 'symptomen', '  Oorsuizen ');
    g = voegEigenToe(voegEigenToe(g, 'symptomen', 'oorsuizen'), 'symptomen', '   ');
    expect(optiesVan(g, 'symptomen').filter((o) => o.eigen).map((o) => o.naam)).toEqual(['Oorsuizen']);
    expect(voegEigenToe(g, 'symptomen', 'Hoofdpijn')).toEqual(g);
  });
});

describe('meelopen', () => {
  it('vult een lopende menstruatie aan tot de gebruikelijke duur', () => {
    let g = zetMenstruatie(nieuweGegevens(), D, true, D);
    g = bijwerken(g, '2020-01-04');
    expect(Object.keys(g.dagen)).toEqual(['2020-01-02', '2020-01-03', '2020-01-04']);
    g = bijwerken(g, '2020-01-20');
    expect(Object.keys(g.dagen)).toHaveLength(5);
    expect(g.lopend).toBeNull();
    expect(bijwerken(g, '2020-01-21')).toBe(g);
  });
});

describe('controle van teruggezette gegevens', () => {
  it('laat goede gegevens door en weigert rommel', () => {
    const g = kies(nieuweGegevens(), D, 'symptomen', 'hoofdpijn', D);
    expect(controleer(structuredClone(g))).toEqual(g);
    for (const fout of [null, {}, { ...g, versie: 99 }, { ...g, dagen: { '<b>': {} } }, { ...g, functies: 'x' }]) expect(() => controleer(fout)).toThrow();
  });
});

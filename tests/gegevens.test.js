import { describe, expect, it } from 'vitest';
import { ALLE_FUNCTIES, bijwerken, controleer, kies, kiesFuncties, nieuweGegevens, optiesVan, snelleKeuzes, staatAan, verbergEigen, voegEigenToe, zetMenstruatie, zetWaarde } from '../src/gegevens.js';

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

  it('laat geen klachten en een klacht nooit samengaan', () => {
    let g = kies(kies(nieuweGegevens(), D, 'symptomen', 'hoofdpijn', D), D, 'symptomen', 'rugpijn', D);
    g = kies(g, D, 'symptomen', 'geen', D);
    expect(g.dagen[D].symptomen).toEqual(['geen']);
    expect(kies(g, D, 'symptomen', 'geen', D).dagen).toEqual({});
    expect(kies(g, D, 'symptomen', 'hoofdpijn', D).dagen[D].symptomen).toEqual(['hoofdpijn']);
    g = voegEigenToe(g, 'symptomen', 'Oorsuizen');
    const { id } = g.eigen.symptomen[0];
    expect(kies(g, D, 'symptomen', id, D).dagen[D].symptomen).toEqual([id]);
    expect(controleer(g)).toEqual(g);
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

describe('snel invullen', () => {
  const ids = (g, n = 3) => snelleKeuzes(g, D, 'symptomen', n).map((x) => x.id);

  it('toont geen klachten en wat ze het meest kiest, in vaste volgorde', () => {
    expect(ids(nieuweGegevens())).toEqual(['geen', 'buikkrampen', 'hoofdpijn', 'rugpijn']);
    let g = nieuweGegevens();
    for (const d of ['2019-12-01', '2019-12-02']) g = zetWaarde(g, d, 'symptomen', ['migraine', 'trek']);
    expect(ids(g)).toEqual(['geen', 'buikkrampen', 'trek', 'migraine']);
  });

  it('verspringt niet door een tik, en laat zien wat vandaag is gekozen', () => {
    const g = zetWaarde(nieuweGegevens(), D, 'symptomen', ['vocht']);
    expect(ids(g)).toEqual(['geen', 'buikkrampen', 'hoofdpijn', 'rugpijn', 'vocht']);
  });

  it('laat weg wat ze heeft verborgen', () => {
    let g = voegEigenToe(nieuweGegevens(), 'symptomen', 'Oorsuizen');
    const { id } = g.eigen.symptomen[0];
    g = zetWaarde(g, '2019-12-01', 'symptomen', [id]);
    expect(ids(g)).toContain(id);
    expect(ids(verbergEigen(g, 'symptomen', id))).not.toContain(id);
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

describe('een back-up controleren', () => {
  const met = (extra) => () => controleer({ ...nieuweGegevens(), ...extra });
  it('weigert onmogelijke datums, verkeerde waarden en eigen keuzes op een vreemde plek', () => {
    expect(met({ dagen: { '2020-02-29': { menstruatie: true, temperatuur: 36.5, symptomen: ['hoofdpijn'], notities: 'x' } } })).not.toThrow();
    for (const dagen of [{ '2020-13-45': {} }, { '2019-02-29': {} }, { [D]: { temperatuur: '36' } }, { [D]: { symptomen: 'x' } }, { [D]: { vreemd: 1 } }]) expect(met({ dagen })).toThrow();
    for (const eigen of [{ stemming: [{ id: 'a', naam: '<b>' }] }, { symptomen: [{ id: 'a', naam: 3 }] }]) expect(met({ eigen })).toThrow();
    for (const extra of [{ lopend: 'x' }, { uitgesloten: ['2020-99-01'] }, { pauze: 'ja' }]) expect(met(extra)).toThrow();
  });
});

describe('een lopende menstruatie verbeteren', () => {
  const D3 = '2020-01-04';
  const aan = (g) => Object.keys(g.dagen).filter((d) => g.dagen[d].menstruatie);
  it('loopt door als ze een dag later begon', () => {
    let g = zetMenstruatie(nieuweGegevens(), D, true, '2020-01-03');
    g = bijwerken(zetMenstruatie(g, D, false, '2020-01-03'), D3);
    expect(aan(g)).toEqual(['2020-01-03', D3]);
  });
  it('loopt weer door na stoppen en terugzetten', () => {
    let g = zetMenstruatie(nieuweGegevens(), D, true, '2020-01-03');
    g = zetMenstruatie(zetMenstruatie(g, '2020-01-03', false, '2020-01-03'), '2020-01-03', true, '2020-01-03');
    expect(aan(bijwerken(g, D3))).toEqual([D, '2020-01-03', D3]);
  });
  it('laat een dag die ze uitzette uit, en vult geen spotting over', () => {
    let g = zetMenstruatie(nieuweGegevens(), D, true, D);
    g = { ...g, dagen: { ...g.dagen, '2020-01-03': { bloedverlies: ['spotting'] } } };
    expect(aan(bijwerken(g, D3))).toEqual([D, D3]);
  });
});

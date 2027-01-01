import { describe, expect, it } from 'vitest';
import { plus } from '../src/datum.js';
import { nieuweGegevens } from '../src/gegevens.js';
import { bijSlaap, dagenInBeeld, gemiddeldPerFase, patroon, perFase, verloop, wijktAf, zinOver } from '../src/inzicht.js';

const ENERGIE = ['leeg', 'laag', 'gewoon', 'vol'];
const STERKTE = ['licht', 'gemiddeld', 'hevig', 'zeer-hevig'];

// Vier menstruaties van vijf dagen, 28 dagen uit elkaar; de laatste cyclus loopt nog.
function maak(aantal = 4) {
  const g = nieuweGegevens();
  const starts = Array.from({ length: aantal }, (_, i) => plus('2020-01-01', i * 28));
  for (const s of starts) for (let i = 0; i < 5; i++) g.dagen[plus(s, i)] = { menstruatie: true };
  const zet = (c, nr, inhoud) => (g.dagen[plus(starts[c], nr - 1)] = { ...g.dagen[plus(starts[c], nr - 1)], ...inhoud });
  return { g, zet };
}
const fase = (g, d) => dagenInBeeld(g).find((x) => x.dag === d);

describe('fasen', () => {
  it('verdeelt een cyclus in menstruatie, tussen en de week ervoor', () => {
    const { g, zet } = maak();
    for (const nr of [6, 21, 22, 28]) zet(0, nr, { stemming: ['blij'] });
    expect([5, 6, 21, 22, 28].map((nr) => fase(g, plus('2020-01-01', nr - 1)).fase)).toEqual(['tijdens', 'tussen', 'tussen', 'ervoor', 'ervoor']);
    expect(fase(g, '2020-01-28').nr).toBe(28);
  });

  it('raadt geen fase in een lopende of niet meegetelde cyclus', () => {
    const { g, zet } = maak();
    zet(3, 25, { stemming: ['blij'] });
    zet(0, 25, { stemming: ['blij'] });
    g.uitgesloten = ['2020-01-01'];
    expect(fase(g, plus('2020-01-01', 24)).fase).toBeNull();
    expect(fase(g, plus('2020-01-01', 84 + 24)).fase).toBeNull();
    expect(fase(g, plus('2020-01-01', 84)).fase).toBe('tijdens');
  });

  it('kijkt naar de laatste twaalf cycli, en naar alles als er nog geen menstruatie is', () => {
    const { g } = maak(14);
    expect(dagenInBeeld(g)[0].dag).toBe(plus('2020-01-01', 56));
    const leeg = { ...nieuweGegevens(), dagen: { '2020-01-01': { stemming: ['blij'] } } };
    expect(dagenInBeeld(leeg)).toMatchObject([{ nr: null, fase: null }]);
    expect(patroon(dagenInBeeld(leeg), 'stemming', 'blij')).toEqual({ totaal: 1, perDag: {}, vooral: null, piek: null, laatst: '2020-01-01' });
  });
});

describe('inzicht', () => {
  it('ziet in welke fase iets vooral voorkomt', () => {
    const { g, zet } = maak();
    for (const c of [0, 1, 2]) zet(c, 25, { symptomen: ['hoofdpijn'] });
    zet(1, 12, { symptomen: ['hoofdpijn'] });
    expect(patroon(dagenInBeeld(g), 'symptomen', 'hoofdpijn')).toMatchObject({ totaal: 4, vooral: 'ervoor', perDag: { 12: 1, 25: 3 } });
    // De lopende menstruatie bewijst niets, maar spreekt de uitspraak wel tegen.
    for (const nr of [1, 2, 3, 4, 5]) zet(3, nr, { symptomen: ['hoofdpijn'] });
    expect(patroon(dagenInBeeld(g), 'symptomen', 'hoofdpijn').vooral).toBeNull();
    expect(patroon(dagenInBeeld(g), 'symptomen', 'hoofdpijn').piek).toBe(25);
    zet(0, 1, { symptomen: ['hoofdpijn'] });
    zet(1, 1, { symptomen: ['hoofdpijn'] });
    expect(patroon(dagenInBeeld(g), 'symptomen', 'hoofdpijn').piek).toBeNull();
    for (const nr of [1, 2, 3]) zet(3, nr, { stemming: ['blij'] });
    expect(patroon(dagenInBeeld(g), 'stemming', 'blij').vooral).toBeNull();
  });

  it('vergelijkt een schaal per fase, en zegt pas iets bij genoeg dagen uit meer dan één cyclus', () => {
    const { g, zet } = maak();
    for (const nr of [23, 24, 25, 26]) zet(0, nr, { energie: ['laag'] });
    for (const nr of [10, 11, 12, 13]) zet(0, nr, { energie: ['vol'] });
    expect(wijktAf(dagenInBeeld(g), 'energie', ENERGIE)).toBeNull();
    zet(1, 24, { energie: ['leeg'] });
    zet(1, 10, { energie: ['gewoon'] });
    const d = dagenInBeeld(g);
    expect(wijktAf(d, 'energie', ENERGIE)).toEqual({ fase: 'ervoor', hoger: false });
    expect(perFase(d, 'energie', ENERGIE)).toEqual([
      { fase: null, aantallen: [1, 4, 1, 4] },
      { fase: 'tijdens', aantallen: [0, 0, 0, 0] },
      { fase: 'tussen', aantallen: [0, 0, 1, 4] },
      { fase: 'ervoor', aantallen: [1, 4, 0, 0] },
    ]);
  });

  it('zegt het als ze in de week voor haar menstruatie slechter slaapt', () => {
    const { g, zet } = maak();
    for (const c of [0, 1]) for (const nr of [23, 25, 27]) zet(c, nr, { slaap: ['slecht'] });
    for (const c of [0, 1]) for (const nr of [3, 10, 14]) zet(c, nr, { slaap: ['goed'] });
    const anders = wijktAf(dagenInBeeld(g), 'slaap', ['slecht', 'matig', 'goed', 'heerlijk']);
    expect(zinOver('slaap', anders)).toBe('Je slaapt in de week voor je menstruatie gemiddeld slechter dan op andere dagen.');
  });

  it('ziet of slecht slapen samenvalt met weinig energie of klachten', () => {
    const { g, zet } = maak();
    const nacht = (nr, slaap, rest) => zet(0, nr, { slaap: [slaap], ...rest });
    for (let i = 1; i <= 7; i++) nacht(i, i % 2 ? 'slecht' : 'matig', { energie: ['laag'], symptomen: i < 5 ? ['hoofdpijn', 'puistjes'] : ['geen'] });
    for (let i = 8; i <= 13; i++) nacht(i, 'goed', { energie: ['vol'], symptomen: i < 12 ? ['puistjes'] : ['geen'] });
    const reken = (opties) => bijSlaap(dagenInBeeld(g), ['hoofdpijn', 'puistjes'], opties);
    expect(reken()).toEqual([]); // Zes goede nachten is te weinig.
    nacht(14, 'heerlijk', { energie: ['laag'], symptomen: ['geen'] });
    nacht(15, 'slecht'); // Verder niets ingevuld: telt niet mee.
    expect(reken().map((r) => [r.soort, r.vaker])).toEqual([['energie', true], ['klachten', false], ['hoofdpijn', true]]);
    expect(reken()[0]).toMatchObject({ slecht: { n: 7, van: 7 }, goed: { n: 1, van: 7 } });
    expect(reken({ energie: false })[0].soort).toBe('klachten');
  });

  it('zegt niets over klachten in het algemeen als ze nooit Geen klachten kiest', () => {
    const { g, zet } = maak();
    for (let i = 1; i <= 14; i++) zet(0, i, { slaap: [i < 8 ? 'slecht' : 'goed'], symptomen: ['hoofdpijn'] });
    expect(bijSlaap(dagenInBeeld(g), ['hoofdpijn'])).toEqual([]);
  });

  it('middelt metingen per fase', () => {
    const { g, zet } = maak();
    for (const nr of [1, 2, 3]) zet(0, nr, { temperatuur: 36.4 });
    expect(gemiddeldPerFase(dagenInBeeld(g), 'temperatuur')).toEqual([]);
    for (const nr of [23, 24, 25]) zet(0, nr, { temperatuur: 36.8 });
    expect(gemiddeldPerFase(dagenInBeeld(g), 'temperatuur').map((x) => [x.fase, x.gemiddeld.toFixed(1)])).toEqual([['tijdens', '36.4'], ['ervoor', '36.8']]);
  });

  it('toont het verloop van het bloedverlies, zonder spotting', () => {
    const { g, zet } = maak();
    for (const c of [0, 1]) [['licht'], ['zeer-hevig'], ['gemiddeld'], ['spotting']].forEach((b, i) => zet(c, i + 1, { bloedverlies: b }));
    expect(verloop(dagenInBeeld(g), STERKTE).hevigst).toBe(2);
    zet(2, 1, { bloedverlies: ['hevig'] });
    expect(verloop(dagenInBeeld(g), STERKTE)).toEqual({
      rij: [{ nr: 1, niveau: 'licht' }, { nr: 2, niveau: 'zeer-hevig' }, { nr: 3, niveau: 'gemiddeld' }],
      hevigst: 2,
      menstruaties: 3,
    });
    expect(verloop(dagenInBeeld(g).filter((x) => x.cyclus === '2020-01-01'), STERKTE).hevigst).toBeNull();
    expect(verloop([], STERKTE)).toEqual({ rij: [], hevigst: null, menstruaties: 0 });
  });
});

import { describe, expect, it } from 'vitest';
import { cycli, leer, menstruatieknop, periodes, ringVan, schatting, toestand, valtOp } from '../src/cyclus.js';
import { nieuweGegevens, zetMenstruatie } from '../src/gegevens.js';
import { plus } from '../src/datum.js';
import { dagenInBeeld, patroon } from '../src/inzicht.js';

const V = '2020-06-15';
// Verzonnen geschiedenis: menstruaties van 5 dagen op deze begindagen.
function met(starts, functies = ['vruchtbaar'], duur = 5) {
  const g = nieuweGegevens(functies);
  for (const s of starts) for (let i = 0; i < duur; i++) g.dagen[plus(s, i)] = { menstruatie: true };
  return g;
}

describe('periodes en cycli', () => {
  it('ziet één overgeslagen dag niet als een nieuwe menstruatie', () => {
    const g = met(['2020-05-01']);
    delete g.dagen['2020-05-03'];
    expect(periodes(g)).toEqual([{ start: '2020-05-01', eind: '2020-05-05' }]);
  });

  it('telt een cyclus van begin tot begin; de laatste loopt nog', () => {
    expect(cycli(met(['2020-04-01', '2020-04-30', '2020-05-28'])).map((c) => c.lengte)).toEqual([29, 28, null]);
  });

  it('past de tekst op de menstruatieknop aan de situatie aan', () => {
    const nu = '2020-05-10';
    const knop = (dagen, dag = nu) => {
      const g = nieuweGegevens();
      for (const d of dagen) g.dagen[`2020-05-${d}`] = { menstruatie: true };
      return menstruatieknop(g, dag, nu);
    };
    expect(knop(['01'])).toEqual({ doe: 'begin', tekst: 'Menstruatie begonnen' });
    expect(knop(['10'])).toEqual({ doe: 'stop', tekst: 'Vandaag niet' });
    expect(knop(['09', '10'])).toEqual({ doe: 'stop', tekst: 'Vandaag niet meer' });
    expect(knop(['08', '10'])).toEqual({ doe: 'stop', tekst: 'Vandaag niet meer' });
    expect(knop(['08', '09'])).toEqual({ doe: 'begin', tekst: 'Vandaag ook menstruatie' });
    expect(knop(['08'])).toEqual({ doe: 'begin', tekst: 'Vandaag weer menstruatie' });
    expect(knop(['05', '06'], '2020-05-06')).toEqual({ doe: 'stop', tekst: 'Deze dag niet' });
    expect(knop(['05'], '2020-05-06').tekst).toBe('Deze dag ook menstruatie');
    expect(knop(['01'], '2020-05-06').tekst).toBe('Menstruatie begon deze dag');
  });

  it('voegt na één dag pauze alleen die dag toe, niet een hele nieuwe menstruatie', () => {
    const g = nieuweGegevens();
    g.dagen['2020-05-08'] = { menstruatie: true };
    const na = zetMenstruatie(g, '2020-05-10', true, '2020-05-20');
    expect(Object.keys(na.dagen)).toEqual(['2020-05-08', '2020-05-10']);
    expect(na.lopend).toBeNull();
  });

  it('telt spotting niet als menstruatie', () => {
    const g = met(['2020-05-01']);
    g.dagen['2020-05-15'] = { bloedverlies: ['spotting'] };
    expect(periodes(g)).toHaveLength(1);
  });
});

describe('schatting', () => {
  it('is er niet zonder menstruatie', () => expect(schatting(nieuweGegevens(), V)).toBeNull());

  it('gaat eerst uit van 28 dagen en zegt dat erbij', () => {
    const s = schatting(met(['2020-06-01']), V);
    expect(s).toMatchObject({ lengte: 28, aantal: 0, volgende: '2020-06-29' });
  });

  it('volgt de eigen cyclus, en één uitschieter trekt hem niet scheef', () => {
    const s = schatting(met(['2020-01-01', '2020-01-31', '2020-03-01', '2020-04-25', '2020-05-25']), V);
    expect(s).toMatchObject({ lengte: 30, aantal: 4, volgende: '2020-06-24' });
  });

  it('laat een uitgesloten cyclus en een vergeten maand weg', () => {
    const g = met(['2020-01-01', '2020-04-10', '2020-05-08', '2020-06-07']);
    expect(schatting(g, V)).toMatchObject({ aantal: 2, lengte: 29 });
    g.uitgesloten = ['2020-05-08'];
    expect(schatting(g, V)).toMatchObject({ aantal: 1, lengte: 28 });
  });

  const reeks = (lengtes) => {
    const starts = ['2018-01-01'];
    for (const l of lengtes) starts.push(plus(starts.at(-1), l));
    return met(starts);
  };

  it('leert: volgt een cyclus die verschuift sneller dan de gewone rekenwijze', () => {
    const g = reeks([32, 32, 31, 31, 30, 30, 29, 29, 28, 28, 27, 27, 26, 26]);
    expect(leer(g).uitleg).not.toContain('zes');
    expect(leer(g).lengte).toBeLessThanOrEqual(27);
  });

  it('wisselt niet van rekenwijze door toeval of bij weinig gegevens', () => {
    expect(leer(reeks([28, 28, 28, 28, 28, 28, 28, 28])).uitleg).toContain('zes');
    expect(leer(reeks([28, 32, 26])).uitleg).toContain('zes');
  });

  it('maakt de marge zo groot als eerdere schattingen ernaast zaten', () => {
    expect(schatting(reeks([28, 28, 28, 28, 28, 28, 28, 28]), '2018-08-20').marge).toBe(1);
    expect(schatting(reeks([26, 31, 28, 24, 32, 27, 33, 25]), '2018-08-20').marge).toBeGreaterThanOrEqual(4);
    // Eén uitschieter maakt de marge niet meteen groot.
    expect(schatting(reeks([28, 28, 28, 28, 28, 40, 28, 28, 28, 28]), '2018-10-20').marge).toBe(1);
  });

  it('schat de eisprong 14 dagen voor de volgende menstruatie', () => {
    const s = schatting(met(['2020-06-01']), V);
    expect(s.vensters[0]).toEqual({ van: '2020-06-29', tot: '2020-07-03', eisprong: '2020-06-15', vruchtbaarVan: '2020-06-10', vruchtbaarTot: '2020-06-16' });
    expect(s.vensters).toHaveLength(3);
  });

  it('zwijgt als schattingen gepauzeerd zijn', () => {
    expect(schatting({ ...met(['2020-06-01']), pauze: true }, V)).toBeNull();
  });
});

describe('toestand van een dag', () => {
  it('herkent menstruatie, vruchtbaar, bijna, te laat en leeg', () => {
    const g = met(['2020-06-01']);
    expect(toestand(g, '2020-06-02', V)).toMatchObject({ soort: 'menstruatie', dag: 2 });
    expect(toestand(g, V, V)).toMatchObject({ soort: 'vruchtbaar', dag: 15, nog: 14 });
    expect(toestand(g, '2020-06-26', '2020-06-26')).toMatchObject({ soort: 'bijna', nog: 3 });
    expect(toestand(g, '2020-07-02', '2020-07-02')).toMatchObject({ soort: 'bijna', nog: -3 });
    expect(toestand(nieuweGegevens(), V, V).soort).toBe('leeg');
  });

  it('noemt vruchtbaarheid nergens als die functie uit staat', () => {
    const g = met(['2020-06-01'], []);
    expect(toestand(g, V, V).soort).toBe('rust');
    expect(ringVan(g, V, V).stippen.some((s) => s.soort === 'vrucht')).toBe(false);
  });

  it('tekent één stip per dag en groeit mee als de cyclus langer duurt', () => {
    const g = met(['2020-06-01']);
    expect(ringVan(g, V, V).stippen).toHaveLength(28);
    expect(ringVan(g, V, V).stippen.filter((s) => s.gekozen)).toHaveLength(1);
    expect(ringVan(g, '2020-07-05', '2020-07-05').stippen).toHaveLength(35);
  });
});

describe('menstruatie vastleggen met één tik', () => {
  it('vult bij een begin in het verleden de gebruikelijke duur in, nooit in de toekomst', () => {
    let g = zetMenstruatie(nieuweGegevens(), '2020-06-01', true, V);
    expect(periodes(g)).toEqual([{ start: '2020-06-01', eind: '2020-06-05' }]);
    expect(g.lopend).toBeNull();
    g = zetMenstruatie(nieuweGegevens(), '2020-06-14', true, V);
    expect(periodes(g)).toEqual([{ start: '2020-06-14', eind: V }]);
    expect(g.lopend).toBe('2020-06-14');
    expect(zetMenstruatie(nieuweGegevens(), plus(V, 1), true, V)).toEqual(nieuweGegevens());
  });

  it('verlengt met één dag als het aansluit', () => {
    let g = zetMenstruatie(nieuweGegevens(), '2020-06-01', true, V);
    g = zetMenstruatie(g, '2020-06-06', true, V);
    expect(periodes(g)[0].eind).toBe('2020-06-06');
    g = zetMenstruatie(g, '2020-05-31', true, V);
    expect(periodes(g)[0].start).toBe('2020-05-31');
  });

  it('stopt met meelopen zodra ze een dag uitzet, en haalt dan ook het bloedverlies weg', () => {
    let g = zetMenstruatie(nieuweGegevens(), '2020-06-14', true, V);
    g.dagen[V].bloedverlies = ['licht'];
    g = zetMenstruatie(g, V, false, V);
    expect(g.lopend).toBeNull();
    expect(g.dagen[V]).toBeUndefined();
  });

  it('houdt een lopende menstruatie gaande als ze een oude maand aanvult', () => {
    let g = zetMenstruatie(nieuweGegevens(), V, true, V);
    g = zetMenstruatie(g, '2020-05-10', true, V);
    expect(g.lopend).toBe(V);
    expect(periodes(g)).toHaveLength(2);
  });
});

describe('terugblik', () => {
  it('telt op welke cyclusdag iets voorkomt', () => {
    const g = met(['2020-05-01', '2020-05-29']);
    for (const d of ['2020-04-01', '2020-05-01', '2020-05-29', '2020-05-30']) g.dagen[d] = { ...g.dagen[d], symptomen: ['hoofdpijn'] };
    expect(patroon(dagenInBeeld(g), 'symptomen', 'hoofdpijn')).toMatchObject({ perDag: { 1: 2, 2: 1 } });
  });

  it('noemt de huisarts alleen bij duidelijk afwijkende cycli', () => {
    expect(valtOp(met(['2020-01-01', '2020-01-29', '2020-02-27', '2020-03-26']))).toBe(false);
    expect(valtOp(met(['2020-01-01', '2020-02-10', '2020-03-21', '2020-04-30']))).toBe(true);
  });
});

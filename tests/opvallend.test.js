import { describe, expect, it } from 'vitest';
import { plus } from '../src/datum.js';
import { controleer, nieuweGegevens } from '../src/gegevens.js';
import { markeerGezien, opvallend } from '../src/opvallend.js';

// Verzonnen cycli: per cyclus de lengte; de laatste menstruatie begint na de laatste lengte.
function maak(lengtes, duren = [], functies = ['symptomen', 'bloedverlies']) {
  const g = nieuweGegevens(functies);
  const starts = ['2019-01-01'];
  for (const l of lengtes) starts.push(plus(starts.at(-1), l));
  starts.forEach((s, i) => {
    for (let d = 0; d < (duren[i] ?? 5); d++) g.dagen[plus(s, d)] = { menstruatie: true };
  });
  return { g, starts, laatste: starts.at(-1) };
}
const zet = (g, dag, inhoud) => (g.dagen[dag] = { ...g.dagen[dag], ...inhoud });
const ids = (g, nu) => opvallend(g, nu).map((x) => x.id.replace(/-\d{4}(-\d\d-\d\d)?$/, ''));

describe('opvallende veranderingen', () => {
  it('zwijgt bij gewone schommelingen, te weinig gegevens en gepauzeerde schattingen', () => {
    const { g, laatste } = maak([28, 30, 27, 29, 28, 31]);
    for (const n of [5, 20, 33]) expect(ids(g, plus(laatste, n))).toEqual([]);
    expect(opvallend(nieuweGegevens(), '2019-01-01')).toEqual([]);
    expect(ids(maak([28, 40]).g, '2019-03-15')).toEqual([]);
    expect(ids({ ...g, pauze: true }, plus(laatste, 200))).toEqual([]);
  });

  it('ziet een afwijkende cyclus, maar niet als die is uitgesloten', () => {
    const { g, starts, laatste } = maak([28, 28, 29, 28, 36]);
    expect(ids(g, plus(laatste, 6))).toEqual(['lengte']);
    g.uitgesloten = [starts.at(-2)];
    expect(ids(g, plus(laatste, 6))).toEqual([]);
  });

  it('ziet een langzame verschuiving en een vergeten maand', () => {
    const een = maak([31, 31, 30, 31, 27, 26, 27]);
    expect(ids(een.g, plus(een.laatste, 6))).toEqual(['trend']);
    const twee = maak([28, 28, 28, 70]);
    expect(opvallend(twee.g, plus(twee.laatste, 6))[0].titel).toBe('Een heel lange cyclus');
  });

  it('ziet een lange, langere en kortere menstruatie; korter pas als hij echt voorbij is', () => {
    const lang = maak([28, 28, 28], [5, 5, 5, 9]);
    expect(opvallend(lang.g, plus(lang.laatste, 9))[0].titel).toBe('Een lange menstruatie');
    const langer = maak([28, 28, 28], [4, 4, 4, 7]);
    expect(ids(langer.g, plus(langer.laatste, 9))).toEqual(['duur']);
    const kort = maak([28, 28, 28], [5, 5, 5, 2]);
    expect(ids(kort.g, plus(kort.laatste, 1))).toEqual([]);
    expect(ids(kort.g, plus(kort.laatste, 5))).toEqual(['duur']);
  });

  it('meldt uitblijven na een week, en na drie maanden anders', () => {
    const { g, laatste } = maak([28, 28, 28, 28]);
    expect(ids(g, plus(laatste, 34))).toEqual([]);
    expect(ids(g, plus(laatste, 35))).toEqual(['laat']);
    expect(ids(g, plus(laatste, 90))).toEqual(['weg']);
  });

  it('ziet een klacht die vaker voorkomt, maar niet als ze net begint met bijhouden', () => {
    const { g, starts, laatste } = maak([28, 28, 28]);
    for (const n of [8, 9, 10, 11]) zet(g, plus(laatste, n), { symptomen: ['hoofdpijn'] });
    expect(ids(g, plus(laatste, 12))).toEqual([]);
    for (const s of starts.slice(0, 3)) {
      zet(g, s, { symptomen: ['hoofdpijn'] });
      zet(g, plus(s, 9), { symptomen: ['geen'] });
    }
    // Eerst twee ingevulde dagen en nu vier: naar verhouding één op de twee, dus dan twee dagen verwacht.
    expect(ids(g, plus(laatste, 12))).toEqual([]);
    for (const s of starts.slice(0, 3)) for (const n of [10, 11]) zet(g, plus(s, n), { symptomen: ['geen'] });
    expect(opvallend(g, plus(laatste, 12))).toMatchObject([{ titel: 'Vaker: hoofdpijn', tekst: 'Deze cyclus op 4 dagen, daarvoor hooguit op 1.' }]);
    expect(ids({ ...g, functies: ['menstruatie'] }, plus(laatste, 12))).toEqual([]);
  });

  it('ziet vaker invullen niet aan voor vaker klachten, en geen klachten niet voor een klacht', () => {
    const { g, starts, laatste } = maak([28, 28, 28]);
    // Eerder af en toe ingevuld, deze cyclus elke dag.
    for (const s of starts.slice(0, 3)) zet(g, plus(s, 8), { symptomen: ['rugpijn'] });
    for (let n = 0; n < 20; n++) zet(g, plus(laatste, n), { symptomen: [n % 4 ? 'geen' : 'hoofdpijn'] });
    expect(ids(g, plus(laatste, 20))).toEqual([]);
    // Een dag met alleen een stemming is ook ingevuld.
    for (const s of starts.slice(0, 3)) for (let n = 9; n < 24; n++) zet(g, plus(s, n), { stemming: ['blij'] });
    expect(opvallend(g, plus(laatste, 20))).toMatchObject([{ titel: 'Vaker: hoofdpijn', tekst: 'Deze cyclus op 5 dagen, daarvoor niet.' }]);
  });

  it('ziet bloedverlies tussendoor, heviger en kort na een menstruatie; spotting rond de menstruatie telt niet', () => {
    const { g, starts, laatste } = maak([28, 28, 28]);
    for (const s of starts) zet(g, s, { bloedverlies: ['licht'] });
    for (const n of [5, 6]) zet(g, plus(laatste, n), { bloedverlies: ['spotting'] });
    expect(ids(g, plus(laatste, 16))).toEqual([]);
    for (const n of [13, 14]) zet(g, plus(laatste, n), { bloedverlies: ['spotting'] });
    for (const n of [1, 2]) zet(g, plus(laatste, n), { bloedverlies: ['zeer-hevig'] });
    expect(ids(g, plus(laatste, 16))).toEqual(['tussen', 'hevig']);
    const { g: kort, laatste: l } = maak([28, 28, 28, 14]);
    expect(ids(kort, plus(l, 1))).toEqual(['snel']);
  });

  it('onthoudt wat ze al heeft gezien, ook in gegevens van de vorige versie', () => {
    const { g, laatste } = maak([28, 28, 29, 28, 36]);
    const { gezien, weergave, ...oud } = { ...g, versie: 1 };
    const nieuw = controleer(oud);
    expect(nieuw).toEqual(g);
    const signalen = opvallend(nieuw, plus(laatste, 6));
    const daarna = markeerGezien(nieuw, signalen);
    expect(daarna.gezien).toEqual(signalen.map((s) => s.id));
    expect(markeerGezien(daarna, signalen)).toBe(daarna);
  });
});

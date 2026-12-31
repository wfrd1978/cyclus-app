import { describe, expect, it } from 'vitest';
import { periodes } from '../src/cyclus.js';
import { ALLE_FUNCTIES, nieuweGegevens } from '../src/gegevens.js';
import { neemOver, tabellenVan, vindMenstruaties } from '../src/importeren.js';
import { neemBloedverliesOver, neemSymptomenOver, vindBloedverlies, vindSymptomen } from '../src/symptomen.js';
import { maakCsv } from '../src/uitwisseling.js';
import { voorbeeld } from './voorbeeld.js';

const { g, nu } = voorbeeld();
const alles = ALLE_FUNCTIES.map((f) => f.id);

describe('bestand voor een andere app', () => {
  it('is weer in te lezen: dezelfde menstruaties, symptomen, stemming en bloedverlies', () => {
    const bestand = [{ naam: 'cyclus-algemeen.csv', tekst: maakCsv(g, alles, 'algemeen') }];
    let h = neemOver(nieuweGegevens(), vindMenstruaties(bestand, nu).periodes, nu);
    expect(periodes(h)).toEqual(periodes(g));
    h = neemSymptomenOver(h, vindSymptomen(bestand, h, nu));
    const niveaus = vindBloedverlies(bestand, nu);
    h = neemBloedverliesOver(h, niveaus, Object.fromEntries(niveaus.map((x) => [x.waarde, x.voorstel])));
    for (const [dag, w] of Object.entries(g.dagen)) {
      expect(h.dagen[dag]?.stemming).toEqual(w.stemming);
      expect(h.dagen[dag]?.bloedverlies).toEqual(w.bloedverlies);
      if (w.symptomen) expect(h.dagen[dag].symptomen).toHaveLength(w.symptomen.length);
    }
  });

  it('neemt alleen mee wat is gekozen', () => {
    for (const app of ['drip', 'algemeen']) {
      const tekst = maakCsv(g, ['menstruatie'], app);
      for (const w of ['gewandeld', 'condoom', 'Buikkrampen', 'Gewicht']) expect(tekst).not.toContain(w);
      expect(tekst.trim().split('\r\n')).toHaveLength(1 + 14 * 5);
    }
  });

  it('maakt van een notitie geen formule in een rekenblad', () => {
    const h = { ...nieuweGegevens(['notities']), dagen: { '2019-01-01': { notities: '=HYPERLINK("x")' } } };
    expect(maakCsv(h, ['notities'], 'algemeen')).toContain(`"'=HYPERLINK(""x"")"`);
  });

  it('volgt voor drip de vaste vorm', () => {
    const h = { ...nieuweGegevens(alles), dagen: {
      '2019-01-01': { menstruatie: true },
      '2019-01-02': { menstruatie: true, bloedverlies: ['zeer-hevig'], symptomen: ['buikkrampen', 'puistjes', 'vermoeid'] },
      '2019-01-12': { bloedverlies: ['spotting'], afscheiding: ['eiwit'], energie: ['laag'], seks: ['onbeschermd'] },
    } };
    const [kop, ...rijen] = maakCsv(h, alles, 'drip').trim().split('\r\n').map((r) => r.split(','));
    const rij = (i) => Object.fromEntries(kop.map((k, n) => [k, rijen[i][n]]).filter(([, w]) => w));
    expect(rij(0)).toEqual({ date: '2019-01-01', 'bleeding.value': '2', 'bleeding.exclude': 'false' });
    expect(rij(1)).toMatchObject({ 'bleeding.value': '3', 'pain.cramps': 'true', 'pain.other': 'true', 'pain.note': 'Puistjes', 'mood.fatigue': 'true' });
    expect(rij(2)).toMatchObject({ 'bleeding.value': '0', 'bleeding.exclude': 'true', 'mucus.value': '4', 'mucus.exclude': 'true', 'note.value': 'Energie: Laag', 'sex.partner': 'true' });
    expect(rij(2)).not.toHaveProperty('sex.condom');
  });

  it('zet geen klachten in drip niet bij de pijn', () => {
    const h = { ...nieuweGegevens(alles), dagen: { '2019-01-01': { symptomen: ['geen'] } } };
    const [kop, rij] = maakCsv(h, alles, 'drip').trim().split('\r\n').map((r) => r.split(','));
    expect(Object.fromEntries(kop.map((k, n) => [k, rij[n]]).filter(([, w]) => w))).toEqual({ date: '2019-01-01', 'note.value': 'Geen klachten' });
  });

  // De regels uit de broncode van drip (gegevensmodel 4): een onbekende kolom of een ontbrekende verplichte waarde weigert het hele bestand.
  it('gebruikt alleen kolommen en waarden die drip kent', () => {
    const [ja, getal, tekst, heel] = [/^(true|false)$/, /^\d+(\.\d+)?$/, /./, (max) => new RegExp(`^[0-${max}]$`)];
    const MAG = {
      date: /^\d{4}-\d\d-\d\d$/, 'temperature.value': getal, 'temperature.exclude': ja, 'bleeding.value': heel(3), 'bleeding.exclude': ja,
      'mucus.feeling': heel(3), 'mucus.texture': heel(2), 'mucus.value': heel(4), 'mucus.exclude': ja, 'note.value': tekst, 'desire.value': heel(2),
      ...Object.fromEntries(['solo', 'partner', 'condom'].map((x) => [`sex.${x}`, ja])), 'sex.note': tekst,
      ...Object.fromEntries(['cramps', 'ovulationPain', 'headache', 'backache', 'nausea', 'tenderBreasts', 'migraine', 'other'].map((x) => [`pain.${x}`, ja])), 'pain.note': tekst,
      ...Object.fromEntries(['happy', 'sad', 'stressed', 'balanced', 'fatigue', 'other'].map((x) => [`mood.${x}`, ja])), 'mood.note': tekst,
    };
    const [{ rijen }] = tabellenVan([{ naam: 'drip.csv', tekst: maakCsv(g, alles, 'drip') }]);
    expect(rijen).toHaveLength(Object.keys(g.dagen).length);
    for (const rij of rijen) {
      const vol = Object.entries(rij).filter(([, w]) => w);
      for (const [k, w] of vol) expect(w, k).toMatch(MAG[k]);
      for (const deel of ['temperature', 'bleeding', 'mucus']) expect(Boolean(rij[`${deel}.value`])).toBe(Boolean(rij[`${deel}.exclude`]));
    }
  });
});

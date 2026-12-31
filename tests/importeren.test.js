import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { nieuweGegevens, zetMenstruatie, zetWaarde } from '../src/gegevens.js';
import { beschrijving, neemOver, vindMenstruaties } from '../src/importeren.js';
import { leesZip } from '../src/zip.js';

const V = '2020-06-15';
const vind = (tekst, naam = 'periods.csv') => vindMenstruaties([{ naam, tekst }], V);
const P = [{ start: '2020-04-28', eind: '2020-05-02' }, { start: '2020-05-26', eind: '2020-05-30' }];

// Een echte ZIP, met de hand opgebouwd: gewoon opgeslagen of gecomprimeerd.
function zip(bestanden, { persen = true, vlag = 0 } = {}) {
  const delen = [];
  const index = [];
  let plek = 0;
  for (const [naam, tekst] of Object.entries(bestanden)) {
    const n = Buffer.from(naam);
    const ruw = Buffer.from(tekst);
    const data = persen ? deflateRawSync(ruw) : ruw;
    const kop = Buffer.alloc(30);
    kop.writeUInt32LE(0x04034b50, 0);
    kop.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(vlag, 8);
    c.writeUInt16LE(persen ? 8 : 0, 10);
    c.writeUInt32LE(data.length, 20);
    c.writeUInt32LE(ruw.length, 24);
    c.writeUInt16LE(n.length, 28);
    c.writeUInt32LE(plek, 42);
    delen.push(kop, n, data);
    index.push(c, n);
    plek += 30 + n.length + data.length;
  }
  const eind = Buffer.alloc(22);
  eind.writeUInt32LE(0x06054b50, 0);
  eind.writeUInt16LE(Object.keys(bestanden).length, 10);
  eind.writeUInt32LE(plek, 16);
  return new Uint8Array(Buffer.concat([...delen, ...index, eind]));
}

describe('zip', () => {
  it('leest gecomprimeerde en gewone bestanden, en slaat mappen en Mac-rommel over', async () => {
    const inhoud = { 'map/': '', 'map/a.csv': 'é,1', '__MACOSX/map/._a.csv': 'x', 'b.json': '{}' };
    for (const persen of [true, false]) {
      expect(await leesZip(zip(inhoud, { persen }))).toEqual([{ naam: 'map/a.csv', tekst: 'é,1' }, { naam: 'b.json', tekst: '{}' }]);
    }
  });

  it('legt uit wat er mis is', async () => {
    await expect(leesZip(new Uint8Array(50))).rejects.toThrow('geen ZIP');
    await expect(leesZip(zip({ 'a.csv': 'x' }, { vlag: 1 }))).rejects.toThrow('wachtwoord');
  });
});

describe('menstruaties vinden', () => {
  it('in een tabel met begin en einde, hoe de datum ook is geschreven', () => {
    expect(vind('Period start,Period end\n2020-04-28,2020-05-02\n2020-05-26,2020-05-30').periodes).toEqual(P);
    expect(vind('\ufeff"Begin menstruatie";"Einde menstruatie"\n"28-04-2020";"02-05-2020"\n"26-05-2020";"30-05-2020"').periodes).toEqual(P);
    expect(vind('start_date\tend_date\nApr 28, 2020\tMay 2, 2020\nMay 26, 2020\tMay 30, 2020').periodes).toEqual(P);
    expect(vind('start,end\n4/28/2020,5/2/2020\n5/26/2020,5/30/2020').periodes).toEqual(P);
  });

  it('in JSON, ook diep genest en met tijdstempels', () => {
    const t = (d) => new Date(`${d}T00:00:00`).getTime();
    const json = { user: { id: 1 }, data: { cycles: P.map((p) => ({ periodStart: t(p.start), periodEnd: t(p.eind) })) } };
    expect(vind(JSON.stringify(json), 'export.json').periodes).toEqual(P);
  });

  it('per dag, en als losse begin- en eindmeldingen', () => {
    expect(vind('date,flow\n2020-04-28,2\n2020-04-29,3\n2020-04-30,0\n2020-05-26,light\n2020-05-27,spotting').periodes).toEqual([
      { start: '2020-04-28', eind: '2020-04-29' },
      { start: '2020-05-26', eind: '2020-05-26' },
    ]);
    expect(vind('2020-04-28\tPeriod Starts\n2020-05-02\tPeriod Ends\n2020-05-26\tPeriod Starts\n2020-05-30\tPeriod Ends', 'x.txt').periodes).toEqual(P);
  });

  it('ziet het einde van een cyclus niet aan voor het einde van de menstruatie', () => {
    const r = vind('cycle_start,cycle_end,period_length\n2020-04-28,2020-05-25,5\n2020-05-26,2020-06-22,5');
    expect(r.periodes).toEqual(P);
    expect(vind('cycle_start,cycle_end\n2020-04-28,2020-05-25').periodes).toEqual([{ start: '2020-04-28', eind: null }]);
  });

  it('leest My Calendar: voorspelde kolommen tellen niet, onbevestigd krijgt een label, toestel gaat voor back-up', () => {
    const lijst = (eind) =>
      JSON.stringify({
        cycleList: [
          { cycleStartDate: 20200526, cycleEndDate: eind, isUserConfirmed: true },
          { cycleStartDate: 20200504, cycleEndDate: 20200505, isUserConfirmed: true },
          { cycleStartDate: 20200428, cycleEndDate: 20200502, isUserConfirmed: false, predictedCycleStartDate: 20200425, predictedCycleEndDate: 20200429, extensionDate: 20200524 },
        ],
      });
    const bestanden = [{ naam: 'cyclesData_backup.json', tekst: lijst(20200529) }, { naam: 'cyclesData_device.json', tekst: lijst(20200530) }];
    expect(vindMenstruaties(bestanden, V).periodes).toEqual([{ ...P[0], onbevestigd: true }, { start: '2020-05-04', eind: '2020-05-05' }, P[1]]);
  });

  it('negeert voorspellingen, de toekomst, vruchtbare dagen en andere tabellen', () => {
    expect(vind('period_start,period_end,predicted\n2020-04-28,2020-05-02,false\n2020-05-26,2020-05-30,true\n2020-07-01,2020-07-05,false').periodes).toEqual([P[0]]);
    expect(vind('fertile_start,fertile_end\n2020-04-28,2020-05-02', 'fertile.csv').periodes).toEqual([]);
    expect(vind('start,end\n2020-04-28,2020-05-02', 'pregnancies.csv').periodes).toEqual([]);
    expect(vind('date,weight\n2020-04-28,61', 'weight.csv').periodes).toEqual([]);
  });

  it('gokt niet als dag en maand verwisseld kunnen zijn', () => {
    expect(vind('period start,period end\n03/04/2020,05/04/2020').periodes).toEqual([]);
  });

  it('overleeft lege en kapotte bestanden', () => {
    for (const t of ['', '{', '[]', 'null', '"', 'a,b\n']) for (const n of ['x.csv', 'x.json']) expect(vind(t, n).periodes).toEqual([]);
  });
});

describe('overnemen', () => {
  it('vult aan zonder iets te overschrijven, en twee keer kan geen kwaad', () => {
    let g = zetWaarde(nieuweGegevens(), '2020-04-29', 'notities', 'verzonnen');
    g = neemOver(g, P, V);
    expect(g.dagen['2020-04-29']).toEqual({ notities: 'verzonnen', menstruatie: true });
    expect(Object.keys(g.dagen)).toHaveLength(10);
    expect(neemOver(g, P, V)).toEqual(g);
  });

  it('vult een onbekend einde aan met de gebruikelijke duur, en laat een lopende menstruatie meelopen', () => {
    expect(Object.keys(neemOver(nieuweGegevens(), [{ start: '2020-05-01', eind: null }], V).dagen)).toHaveLength(5);
    const g = neemOver(nieuweGegevens(), [{ start: '2020-06-14', eind: '2020-06-18' }], V);
    expect(Object.keys(g.dagen)).toEqual(['2020-06-14', V]);
    expect(g.lopend).toBe('2020-06-14');
    const bezig = zetMenstruatie(nieuweGegevens(), V, true, V);
    expect(neemOver(bezig, P, V).lopend).toBe(V);
  });
});

describe('anonieme beschrijving', () => {
  it('toont de bouw van het bestand, maar geen enkele waarde', () => {
    const tekst = beschrijving([
      { naam: 'export_2020.csv', tekst: 'date,note\n2020-04-28,Geheim bij Jansen' },
      { naam: 'b.json', tekst: '{"moods":[{"day":"2020-05-01","list":["Verdrietig"]}],"2020-05-02":{"x":7}}' },
      { naam: 'c.pdf', tekst: '%PDF geheim' },
      { naam: 'd.txt', tekst: 'Geheim\nJansen' },
      { naam: 'e.txt', tekst: 'Ruzie met Jansen gehad, weer moe\nGeheim, ja' },
    ]);
    expect(tekst).toContain('date');
    expect(tekst).toContain('9999-99-99');
    expect(tekst).toContain('moods');
    expect(tekst).toContain('c.pdf');
    expect(beschrijving([{ naam: 'x.json', tekst: '[{"a":1,"b":[]},{"b":[{"c":"Geheim"}]}]' }])).toContain('{ a: 9, b: [{ c: "aaaaaa" }] }');
    expect(tekst).not.toMatch(/Geheim|Jansen|Verdrietig|2020|04-28|: 7/i);
  });
});

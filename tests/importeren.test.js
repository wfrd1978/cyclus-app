import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { plus } from '../src/datum.js';
import { nieuweGegevens, zetMenstruatie, zetWaarde } from '../src/gegevens.js';
import { beschrijving, neemOver, vindMenstruaties } from '../src/importeren.js';
import { neemBloedverliesOver, neemSymptomenOver, vindBloedverlies, vindSymptomen } from '../src/symptomen.js';
import { leesZip } from '../src/zip.js';
import { WachtwoordNodig } from '../src/zipslot.js';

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

// Gemaakt met zip en pyzipper, met verzonnen inhoud.
const OP_SLOT = {
  'klassiek': 'UEsDBBQACQAIAIJbn11bCFjGVgAAAFoAAAAWABwAY3ljbGVzRGF0YV9kZXZpY2UuanNvblVUCQADQzw2a0M8Nmt1eAsAAQQAAAAABAAAAAAU8h0W5SP7y/Y5Gi5lCq73MfnLEHwm8ogyKcQ5PRIqVVhXs1DXIYu2LS8vK7kv4XxSkskHy1bfgTVcvrG+NovvGxKmaCU3Cfz7vThjloGJYS0WpeKJOFBLBwhbCFjGVgAAAFoAAABQSwECHgMUAAkACACCW59dWwhYxlYAAABaAAAAFgAYAAAAAAABAAAApIEAAAAAY3ljbGVzRGF0YV9kZXZpY2UuanNvblVUBQADQzw2a3V4CwABBAAAAAAEAAAAAFBLBQYAAAAAAQABAFwAAAC2AAAAAAA=',
  'klassiek, stroom': 'UEsDBC0ACQAIAIJbn11bCFjG//////////8BABQALQEAEABaAAAAAAAAAFYAAAAAAAAAvo6fjAlPxBaY+3brxv8sGdMvf+Trak49RJ5H3RoXf+kbQL6twLWzbkHWqg7d6s4TR+x5Y5+u0YxfQP5Y25ev02Qdj8gWUoZREjfDwDSsJPIuK4d72KdQSwcIWwhYxlYAAAAAAAAAWgAAAAAAAABQSwECHgMtAAkACACCW59dWwhYxlYAAABaAAAAAQAAAAAAAAABAAAAgBEAAAAALVBLBgYsAAAAAAAAAB4DLQAAAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAAvAAAAAAAAAKEAAAAAAAAAUEsGBwAAAADQAAAAAAAAAAEAAABQSwUGAAAAAAEAAQAvAAAAoQAAAAAA',
  'AES-128': 'UEsDBBQAAQBjAIFbn10AAAAAXgAAAFoAAAAWAAsAY3ljbGVzRGF0YV9kZXZpY2UuanNvbgGZBwACAEFFAQgAA8HceRrxB5izoM2I8YARbK4SD/rzuOS3Y7VNxny9YxMPZi0/hKq/Ait+iRjHthOFm40ZCGnIwB1pP83PNSEIgMUx+7oKBEwJX718MShdLDhFZ3U1dc1bwqCbZPNpxlBLAQIUAxQAAQBjAIFbn10AAAAAXgAAAFoAAAAWAAsAAAAAAAAAAACAAQAAAABjeWNsZXNEYXRhX2RldmljZS5qc29uAZkHAAIAQUUBCABQSwUGAAAAAAEAAQBPAAAAnQAAAAAA',
  'AES-256': 'UEsDBBQAAQBjAIFbn10AAAAAZgAAAFoAAAAWAAsAY3ljbGVzRGF0YV9kZXZpY2UuanNvbgGZBwACAEFFAwgAY8IRHZlae6gQedukCwgevw3S1BoT2lvq1ly8ir5m+0f6oZsW1h7QDlNLspcsOreenXa9NSaUWkA6RC6My3AqyQK/LLyI3yhiHfJ5BWl8oF8JGlY4wOtFfgKGBn08ZtTV2wO46fPiUEsBAhQDFAABAGMAgVufXQAAAABmAAAAWgAAABYACwAAAAAAAAAAAIABAAAAAGN5Y2xlc0RhdGFfZGV2aWNlLmpzb24BmQcAAgBBRQMIAFBLBQYAAAAAAQABAE8AAAClAAAAAAA=',
};

describe('zip met wachtwoord', () => {
  it.each(Object.entries(OP_SLOT))('opent %s, vraagt om het wachtwoord en weigert een verkeerd', async (_, ruw) => {
    const bytes = new Uint8Array(Buffer.from(ruw, 'base64'));
    const [b] = await leesZip(bytes, 'zön-123!');
    expect(JSON.parse(b.tekst).cycleList[0].cycleStartDate).toBe(20200428);
    await expect(leesZip(bytes)).rejects.toThrow('heeft een wachtwoord');
    // Genoeg pogingen om ook wachtwoorden te raken die toevallig door de eerste controle komen.
    for (let i = 0; i < 600; i++) await expect(leesZip(bytes, `fout${i}`)).rejects.toBeInstanceOf(WachtwoordNodig);
  });
});

describe('zip', () => {
  it('leest gecomprimeerde en gewone bestanden, en slaat mappen en Mac-rommel over', async () => {
    const inhoud = { 'map/': '', 'map/a.csv': 'é,1', '__MACOSX/map/._a.csv': 'x', 'b.json': '{}' };
    for (const persen of [true, false]) {
      expect(await leesZip(zip(inhoud, { persen }))).toEqual([{ naam: 'map/a.csv', tekst: 'é,1' }, { naam: 'b.json', tekst: '{}' }]);
    }
  });

  it('leest ook de vorm voor grote bestanden (ZIP64), die sommige apps altijd gebruiken', async () => {
    const ruw = 'UEsDBC0AAAAAAAxUn12DFtyM//////////8OADAAZGV2aWNlRGF0YS50eHRVVAkAAzgvNms4LzZrdXgLAAEEAAAAAAQAAAAAAQAQAAEAAAAAAAAAAQAAAAAAAAB4UEsDBC0AAAAIAAAAIQCq+QA1//////////8WADAAY3ljbGVzRGF0YV9kZXZpY2UuanNvblVUCQADAKbOEjgvNmt1eAsAAQQAAAAABAAAAAABABAARwAAAAAAAAA1AAAAAAAAAKtWSq5Mzkn1ySwuUbJSiK6GcINLEotKXBJLUoFiRgZGBgYmRhY6ChA517wUZBlTA6Pa2FoAUEsBAh4DLQAAAAAADFSfXYMW3IwBAAAA/////w4AJAAAAAAAAQAAAICBAAAAAGRldmljZURhdGEudHh0VVQFAAM4LzZrdXgLAAEEAAAAAAQAAAAAAQAIAAEAAAAAAAAAUEsBAh4DLQAAAAgAAAAhAKr5ADU1AAAA/////xYAJAAAAAAAAQAAAICBXQAAAGN5Y2xlc0RhdGFfZGV2aWNlLmpzb25VVAUAAwCmzhJ1eAsAAQQAAAAABAAAAAABAAgARwAAAAAAAABQSwYGLAAAAAAAAAAeAy0AAAAAAAAAAAACAAAAAAAAAAIAAAAAAAAAyAAAAAAAAAD2AAAAAAAAAFBLBgcAAAAAvgEAAAAAAAABAAAAUEsFBgAAAAACAAIAyAAAAP////8AAA==';
    const r = await leesZip(new Uint8Array(Buffer.from(ruw, 'base64')));
    expect(r.map((b) => b.naam).sort()).toEqual(['cyclesData_device.json', 'deviceData.txt']);
  });

  it('leest een ZIP in een ZIP', async () => {
    const binnen = zip({ 'a.csv': 'x' });
    expect(await leesZip(zip({ 'b.zip': binnen }))).toEqual([{ naam: 'a.csv', tekst: 'x' }]);
  });

  it('legt uit wat er mis is', async () => {
    await expect(leesZip(new Uint8Array(50))).rejects.toThrow('geen ZIP');
    await expect(leesZip(zip({ 'a.csv': 'x' }, { vlag: 65 }))).rejects.toThrow('kan de app niet lezen');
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

describe('symptomen vinden', () => {
  const dag = (d, symptoms, meer = {}) => ({ entrydatekey: d, pStartedToday: 0, pEndedToday: 0, flow: 0, symptoms, ...meer });
  const bestand = (lijst, naam = 'dayEntries_device.json') => ({ naam, tekst: JSON.stringify({ entryList: lijst }) });
  const g = nieuweGegevens();

  it('leest My Calendar: vertaalt, voegt samen en maakt van onbekende namen een eigen symptoom', () => {
    const r = vindSymptomen([bestand([dag(20200428, 'Cramps,Lower Back Pain'), dag(20200429, 'cramps;sad; lowerBackPain:2'), dag(20200430, 'insomnia|<b>Oorsuizen'), dag(20200501, ''), dag(20210101, 'cramps')])], g, V);
    expect(r.map((x) => [x.functie, x.id, x.naam, x.dagen.length])).toEqual([
      ['symptomen', 'buikkrampen', 'Buikkrampen', 2],
      ['symptomen', 'rugpijn', 'Rugpijn', 2],
      ['stemming', 'verdrietig', 'Verdrietig', 1],
      ['symptomen', null, 'Slapeloosheid', 1],
      ['symptomen', null, '<b>oorsuizen', 1],
    ]);
    const na = neemSymptomenOver(g, r);
    expect(na.functies).toEqual(['menstruatie', 'symptomen', 'stemming']);
    expect(na.dagen['2020-04-29']).toEqual({ symptomen: ['buikkrampen', 'rugpijn'], stemming: ['verdrietig'] });
    expect(na.eigen.symptomen.map((e) => e.naam)).toEqual(['Slapeloosheid', '<b>oorsuizen']);
    // Nog een keer: niets dubbel.
    const opnieuw = vindSymptomen([bestand([dag(20200430, 'insomnia')])], na, V);
    expect(neemSymptomenOver(na, opnieuw)).toEqual(na);
  });

  it('kan ook overweg met lijsten, en neemt de volledigste versie', () => {
    const veel = bestand([dag(20200428, ['Headache']), dag(20200429, '["Headache","Bloating"]'), dag(20200430, [{ name: 'Nausea' }])], 'dayEntries_backup.json');
    const r = vindSymptomen([veel, bestand([dag(20200428, 'acne')])], g, V);
    expect(r.map((x) => x.id)).toEqual(['hoofdpijn', 'opgeblazen', 'misselijk']);
  });

  it('laat een klacht voorgaan op geen klachten', () => {
    const lijst = vindSymptomen([bestand([dag(20200428, 'cramps'), dag(20200429, 'Geen klachten')])], g, V);
    const vol = zetWaarde(zetWaarde(g, '2020-04-28', 'symptomen', ['geen']), '2020-04-29', 'symptomen', ['migraine']);
    const na = neemSymptomenOver(vol, lijst);
    expect(na.dagen['2020-04-28'].symptomen).toEqual(['buikkrampen']);
    expect(na.dagen['2020-04-29'].symptomen).toEqual(['migraine']);
    expect(neemSymptomenOver(g, lijst).dagen['2020-04-29'].symptomen).toEqual(['geen']);
  });

  it('laat bestaande keuzes staan en zwijgt als er niets is', () => {
    const vol = zetWaarde(g, '2020-04-28', 'symptomen', ['migraine']);
    expect(neemSymptomenOver(vol, vindSymptomen([bestand([dag(20200428, 'cramps')])], vol, V)).dagen['2020-04-28'].symptomen).toEqual(['migraine', 'buikkrampen']);
    expect(vindSymptomen([{ naam: 'x.json', tekst: '{"displayedSymptoms":["cramps"]}' }, { naam: 'y.csv', tekst: 'a,b\n1,2' }], g, V)).toEqual([]);
  });

  it('neemt bloedverlies alleen over als ze zegt wat een cijfer betekent, zonder iets te overschrijven', () => {
    const b = bestand([dag(20200428, '', { flow: 2 }), dag(20200429, '', { flow: 1 }), dag(20200430, '', { flow: 2 }), dag(20200501, 'cramps'), dag(20210101, '', { flow: 3 })]);
    const niveaus = vindBloedverlies([b], V);
    expect(niveaus).toEqual([
      { waarde: '1', dagen: ['2020-04-29'], voorstel: 'licht' },
      { waarde: '2', dagen: ['2020-04-28', '2020-04-30'], voorstel: 'gemiddeld' },
    ]);
    expect(neemBloedverliesOver(g, niveaus, {})).toBe(g);
    const vol = zetWaarde(g, '2020-04-28', 'bloedverlies', ['licht']);
    const na = neemBloedverliesOver(vol, niveaus, { 1: '', 2: 'hevig' });
    expect(na.dagen).toEqual({ '2020-04-28': { bloedverlies: ['licht'] }, '2020-04-30': { bloedverlies: ['hevig'] } });
    expect(na.functies).toContain('bloedverlies');
    expect(vindBloedverlies([{ naam: 'x.csv', tekst: 'date,flow\n2020-04-28,Very Heavy\n2020-04-29,light\n2020-04-30,none' }], V).map((x) => x.voorstel)).toEqual(['licht', 'zeer-hevig']);
  });

  it('leest vier niveaus van licht naar hevig, maar raadt niet bij een andere schaal', () => {
    const met = (...n) => vindBloedverlies([bestand(n.map((flow, i) => dag(20200428 + i, '', { flow })))], V).map((x) => x.voorstel);
    expect(met(4)).toEqual(['zeer-hevig']);
    expect(met(3, 0, 4)).toEqual(['hevig', 'zeer-hevig']);
    expect(met(1, 5)).toEqual(['', '']);
  });

  it('kan een lange naam met een spatie op de grens aan, en houdt andere schriften uit elkaar', () => {
    const lang = 'Pijn in mijn linkerbeen na een hele dag werken op kantoor';
    const lijst = vindSymptomen([bestand([dag(20200428, `${lang},疲れ,頭痛,Leg cramps`)])], nieuweGegevens(), V);
    expect(lijst).toHaveLength(4);
    expect(lijst.find((x) => x.id)).toMatchObject({ id: 'spierpijn' });
    expect(neemSymptomenOver(nieuweGegevens(), lijst).dagen['2020-04-28'].symptomen).toHaveLength(4);
  });

  it('neemt vijftien jaar aan dagen vlot over, zonder de oude gegevens te veranderen', () => {
    const g = nieuweGegevens();
    const dagen = Array.from({ length: 5500 }, (_, i) => plus('2005-01-01', i));
    const begin = performance.now();
    const na = neemSymptomenOver(g, [{ functie: 'symptomen', id: 'hoofdpijn', naam: 'Hoofdpijn', dagen }, { functie: 'symptomen', id: 'trek', naam: 'Veel trek', dagen }]);
    expect(performance.now() - begin).toBeLessThan(1000);
    expect(na.dagen['2005-01-01']).toEqual({ symptomen: ['hoofdpijn', 'trek'] });
    expect(g.dagen).toEqual({});
  });

  it('gebruikt de lijst met begin en einde, niet de losse dagen met bloedverlies', () => {
    const cycli = { naam: 'cyclesData_device.json', tekst: '{"cycleList":[{"cycleStartDate":20200428,"cycleEndDate":20200502}]}' };
    const los = bestand([dag(20200428, '', { flow: 2 }), dag(20200430, '', { flow: 1 }), dag(20200502, '', { flow: 1 })]);
    expect(vindMenstruaties([los, cycli], V).periodes).toEqual([P[0]]);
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
    const geheim = beschrijving([{ naam: 'u.json', tekst: '{"backupPassword":"zon123!","backupEmail":"a@b.nl","userPassword":""}' }]);
    expect(geheim).not.toMatch(/[!@]|999/);
    expect(beschrijving([{ naam: 'x.json', tekst: '[{"a":1,"b":[]},{"b":[{"c":"Geheim"}]}]' }])).toContain('{ a: 9, b: [{ c: "aaa" }] }');
    const namen = beschrijving([
      { naam: 'Jansen miskraam.csv', tekst: 'Miskraam mei,jane@voorbeeld.nl\n2020-04-28,x' },
      { naam: 'x.json', tekst: '{"Jansen":1,"zwanger geweest":2,"cycleStartDate":20200428,"pStartedToday":1}' },
    ]);
    expect(namen).not.toMatch(/Jansen|miskraam|mei|jane|voorbeeld|zwanger|geweest/i);
    expect(namen).toContain('cycleStartDate: 99999999');
    expect(namen).toContain('pStartedToday');
    expect(tekst).not.toMatch(/Geheim|Jansen|Verdrietig|2020|04-28|: 7/i);
  });
});

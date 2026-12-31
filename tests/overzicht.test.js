import { describe, expect, it } from 'vitest';
import { nieuweGegevens, zetWaarde } from '../src/gegevens.js';
import { maakOverzicht, onderdelen } from '../src/overzicht.js';
import { breedte, kentAlles, regels } from '../src/pdf.js';
import { voorbeeld } from './voorbeeld.js';

const lees = (bytes) => {
  const ruw = new TextDecoder('latin1').decode(bytes);
  const tekst = [...ruw.matchAll(/<([0-9a-f]*)> Tj/g)].map((m) => m[1].replace(/../g, (h) => String.fromCharCode(parseInt(h, 16)))).join('\n');
  return { ruw, tekst, paginas: (ruw.match(/\/Type \/Page /g) ?? []).length };
};
const { g, nu } = voorbeeld();
const alles = onderdelen(g, nu).map((x) => x.id);

describe('leesbaar overzicht', () => {
  it('stelt de cyclus, bloedverlies en symptomen voor, en laat persoonlijke zaken uit', () => {
    const aan = onderdelen(g, nu).filter((x) => x.aan).map((x) => x.id);
    expect(aan).toEqual(expect.arrayContaining(['cijfers', 'cycli', 'bloedverlies', 'symptomen']));
    for (const id of ['seks', 'zin', 'notities', 'medicijnen', 'testen', 'stemming']) expect(aan).not.toContain(id);
    expect(onderdelen(nieuweGegevens(['symptomen']), nu)).toEqual([]);
  });

  it('bevat alleen wat is gekozen, en nooit wat verborgen is', () => {
    const klein = lees(maakOverzicht(g, nu, { delen: ['cijfers', 'cycli'], periode: '6' })).tekst;
    expect(klein).toContain('Je cyclus in cijfers');
    for (const w of ['Buikkrampen', 'gewandeld', 'condoom', 'Energie']) expect(klein).not.toContain(w);
    const groot = lees(maakOverzicht(g, nu, { delen: alles, periode: 'alles' })).tekst;
    for (const w of ['Buikkrampen', 'gewandeld', 'condoom', 'Slapeloosheid', 'vooral tijdens je menstruatie', 'hevigst op dag 2']) expect(groot).toContain(w);
    expect(groot).not.toContain('Verborgen');
  });

  it('volgt de gekozen periode', () => {
    const rijen = (periode) => lees(maakOverzicht(g, nu, { delen: ['cycli'], periode })).tekst.match(/tot en met \d+ \w+\.?, 5 dagen/g).length;
    expect([rijen('6'), rijen('12'), rijen('alles')]).toEqual([6, 12, 14]);
  });

  it('is een geldig bestand: de inhoudsopgave wijst naar de juiste plekken', () => {
    const { ruw, paginas } = lees(maakOverzicht(g, nu, { delen: alles, periode: 'alles' }));
    expect(paginas).toBeGreaterThan(2);
    const plekken = [...ruw.matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    plekken.forEach((p, i) => expect(ruw.slice(p, p + 12)).toMatch(new RegExp(`^${i + 1} 0 obj`)));
    expect(ruw.slice(Number(/startxref\n(\d+)/.exec(ruw)[1])).startsWith('xref')).toBe(true);
    for (const m of ruw.matchAll(/\/Length (\d+) >>\nstream\n/g)) expect(ruw.slice(m.index + m[0].length + Number(m[1]))).toMatch(/^\nendstream/);
  });

  it('kan tegen haakjes, vreemde letters en heel lange woorden', () => {
    const h = zetWaarde(g, nu, 'notities', `(\\) € ’ Żółć 你 🌸 ${'x'.repeat(400)}`);
    const { tekst, ruw } = lees(maakOverzicht(h, nu, { delen: ['notities'], periode: '12' }));
    expect(tekst).toContain('(\\)');
    expect(tekst).toContain('Zó?c ?');
    expect(tekst).toContain('als vraagteken');
    expect(ruw).not.toMatch(/[^\x00-\x7f]/);
  });

  it('meet en verdeelt tekst', () => {
    expect(breedte('A', 1000)).toBe(667);
    expect(kentAlles('Café – “goed”')).toBe(true);
    for (const r of regels('een twee drie vier vijf zes zeven', 10, 60)) expect(breedte(r, 10)).toBeLessThanOrEqual(60);
  });
});

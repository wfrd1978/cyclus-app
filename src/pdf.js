// Een kleine PDF-maker: tekst, stippen, vlakken en lijnen op A4. De lettertypen zitten in elke PDF-lezer, dus er
// hoeft niets te worden opgehaald of meegestuurd. Maten in punten, met de oorsprong linksboven.
export const A4 = { breed: 595, hoog: 842 };

// Breedte per teken vanaf teken 32 in duizendsten van de lettergrootte, elk als twee cijfers in het 36-tallig stelsel.
const BREEDTES = {
  gewoon: '7q7q9vfgfgopij5b9999atg87q997q7qfgfgfgfgfgfgfgfgfgfg7q7qg8g8g8fgs7ijijk2k2ijgzlmk27qdwijfgn5k2lmijlmk2ijgzk2ijq8ijijgz7q7q7qd1fg99fgfgdwfgfg7qfgfg6666dw66n5fgfgfgfg99dw7qfgdwk2dwdwdw9a789ag800fg0066fg99rsfgfg99rsij99rs00gz0000666699999qfgrs99rsdw99q800dwdw7q99fgfgfgfg78fg99khaafgg899kh99b4g8999999fgex7q9999a5fgn6n6n6gzijijijijijijrsk2ijijijij7q7q7q7qk2k2lmlmlmlmlmg8lmk2k2k2k2ijijgzfgfgfgfgfgfgopdwfgfgfgfg7q7q7q7qfgfgfgfgfgfgfgg8gzfgfgfgfgdwfgdw',
  vet: '7q99d6fgfgopk26m9999atg87q997q7qfgfgfgfgfgfgfgfgfgfg9999g8g8g8gzr3k2k2k2k2ijgzlmk27qfgk2gzn5k2lmijlmk2ijgzk2ijq8ijijgz997q99g8fg99fggzfggzfg99gzgz7q7qfg7qopgzgzgzgzatfg99gzfglmfgfgdwat7satg800fg007qfgdwrsfgfg99rsij99rs00gz00007q7qdwdw9qfgrs99rsfg99q800dwfg7q99fgfgfgfg7sfg99khaafgg899kh99b4g8999999gzfg7q9999a5fgn6n6n6gzk2k2k2k2k2k2rsk2ijijijij7q7q7q7qk2k2lmlmlmlmlmg8lmk2k2k2k2ijijgzfgfgfgfgfgfgopfgfgfgfgfg7q7q7q7qgzgzgzgzgzgzgzg8gzgzgzgzgzfggzfg',
};
// Tekens die in een PDF een ander nummer hebben dan in Unicode.
const ANDERS = { '€': 128, '‚': 130, 'ƒ': 131, '„': 132, '…': 133, '†': 134, '‡': 135, '‰': 137, 'Š': 138, '‹': 139, 'Œ': 140, 'Ž': 142, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153, 'š': 154, '›': 155, 'œ': 156, 'ž': 158, 'Ÿ': 159 };

const nummer = (teken) => {
  const n = teken.codePointAt(0);
  return ANDERS[teken] ?? ((n >= 32 && n < 127) || (n >= 160 && n < 256) ? n : null);
};
// Wat het lettertype niet kent: eerst zonder accent proberen, dan een vraagteken. Emoji vallen weg.
function nummers(tekst) {
  return [...tekst.normalize('NFC')].flatMap((t) => {
    const n = nummer(t) ?? nummer(t.normalize('NFD')[0]);
    if (n) return [n];
    return /\p{L}|\p{N}/u.test(t) ? [63] : /\s/.test(t) ? [32] : [];
  });
}
export const kentAlles = (tekst) => [...tekst.normalize('NFC')].every((t) => /\s/.test(t) || nummer(t) || nummer(t.normalize('NFD')[0]));

export const breedte = (tekst, maat, vet = false) =>
  nummers(tekst).reduce((som, n) => som + parseInt(BREEDTES[vet ? 'vet' : 'gewoon'].slice((n - 32) * 2, (n - 32) * 2 + 2), 36), 0) * (maat / 1000);

// Verdeelt tekst over regels. Een woord dat langer is dan een regel wordt afgebroken.
export function regels(tekst, maat, ruimte, vet = false) {
  return tekst.split(/\r?\n/).flatMap((alinea) => {
    const uit = [''];
    for (let woord of alinea.split(/\s+/).filter(Boolean)) {
      const samen = uit.at(-1) ? `${uit.at(-1)} ${woord}` : woord;
      if (breedte(samen, maat, vet) <= ruimte) {
        uit[uit.length - 1] = samen;
        continue;
      }
      if (uit.at(-1)) uit.push('');
      while (breedte(woord, maat, vet) > ruimte) {
        const tekens = [...woord];
        let n = tekens.length - 1;
        while (n > 1 && breedte(tekens.slice(0, n).join(''), maat, vet) > ruimte) n--;
        uit.splice(-1, 1, tekens.slice(0, n).join(''), '');
        woord = tekens.slice(n).join('');
      }
      uit[uit.length - 1] = woord;
    }
    return uit;
  });
}

const kleur = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
const g = (n) => Number(n.toFixed(2));
const hoogte = (y) => g(A4.hoog - y);

export function nieuwDocument(titel) {
  const paginas = [];
  const zet = (code) => paginas.at(-1).push(code);
  return {
    paginas,
    nieuwePagina: () => paginas.push([]),
    // Op een eerdere pagina verder tekenen, voor de voettekst.
    opPagina(i, doe) {
      const rest = paginas.splice(i + 1);
      doe();
      paginas.push(...rest);
    },
    vlak: (x, y, b, h, hex) => zet(`${kleur(hex)} rg ${g(x)} ${hoogte(y + h)} ${g(b)} ${g(h)} re f`),
    stip(x, y, r, hex) {
      const [k, m] = [r * 0.5523, hoogte(y)];
      const p = (...w) => w.map(g).join(' ');
      zet(`${kleur(hex)} rg ${p(x - r, m)} m ${p(x - r, m + k, x - k, m + r, x, m + r)} c ${p(x + k, m + r, x + r, m + k, x + r, m)} c ${p(x + r, m - k, x + k, m - r, x, m - r)} c ${p(x - k, m - r, x - r, m - k, x - r, m)} c f`);
    },
    lijn: (punten, hex, dik = 1) => zet(`${kleur(hex)} RG ${dik} w 1 J 1 j ${punten.map(([x, y], i) => `${g(x)} ${hoogte(y)} ${i ? 'l' : 'm'}`).join(' ')} S`),
    // 'y' is de onderkant van de letters.
    tekst: (x, y, tekst, { maat = 10, vet = false, hex = '#000000' } = {}) =>
      zet(`BT ${kleur(hex)} rg /${vet ? 'V' : 'G'} ${maat} Tf ${g(x)} ${hoogte(y)} Td <${nummers(tekst).map((n) => n.toString(16).padStart(2, '0')).join('')}> Tj ET`),
    klaar() {
      const font = (naam) => `<< /Type /Font /Subtype /Type1 /BaseFont /${naam} /Encoding /WinAnsiEncoding >>`;
      const delen = [
        '<< /Type /Catalog /Pages 2 0 R /Lang (nl-NL) /ViewerPreferences << /DisplayDocTitle true >> >>',
        `<< /Type /Pages /Count ${paginas.length} /Kids [${paginas.map((_, i) => `${6 + i * 2} 0 R`).join(' ')}] >>`,
        font('Helvetica'),
        font('Helvetica-Bold'),
        `<< /Title (${titel}) /Creator (Cyclus) >>`,
        ...paginas.flatMap((p, i) => {
          const inhoud = p.join('\n');
          return [
            `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.breed} ${A4.hoog}] /Resources << /Font << /G 3 0 R /V 4 0 R >> >> /Contents ${7 + i * 2} 0 R >>`,
            `<< /Length ${inhoud.length} >>\nstream\n${inhoud}\nendstream`,
          ];
        }),
      ];
      let uit = '%PDF-1.4\n';
      const plekken = delen.map((d, i) => {
        const plek = uit.length;
        uit += `${i + 1} 0 obj\n${d}\nendobj\n`;
        return String(plek).padStart(10, '0');
      });
      const begin = uit.length;
      uit += `xref\n0 ${delen.length + 1}\n0000000000 65535 f \n${plekken.map((p) => `${p} 00000 n \n`).join('')}trailer\n<< /Size ${delen.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${begin}\n%%EOF\n`;
      return new TextEncoder().encode(uit); // Alles is gewone ASCII, dus elk teken is één byte.
    },
  };
}

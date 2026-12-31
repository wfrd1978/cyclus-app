// Wat de app kan bijhouden, en de vorm van de gegevens. Eén lijst: het keuzescherm, en straks het
// invulscherm, volgen hieruit. Verander nooit een bestaand id, want dat staat in de gegevens.
export const GROEPEN = [
  {
    naam: 'Cyclus',
    functies: [
      { id: 'menstruatie', naam: 'Menstruatie', uitleg: 'Begin en einde, met een kalender', altijd: true },
      { id: 'bloedverlies', naam: 'Hoeveelheid bloedverlies', uitleg: 'Van licht tot hevig' },
      { id: 'vruchtbaar', naam: 'Vruchtbare dagen', uitleg: 'Een schatting, geen anticonceptie' },
    ],
  },
  {
    naam: 'Hoe je je voelt',
    functies: [
      { id: 'symptomen', naam: 'Symptomen', uitleg: 'Zoals buikkrampen of hoofdpijn' },
      { id: 'stemming', naam: 'Stemming', uitleg: 'Hoe je dag voelde' },
      { id: 'energie', naam: 'Energie', uitleg: 'Van leeg tot vol' },
      { id: 'slaap', naam: 'Slaap', uitleg: 'Hoe lang en hoe goed' },
    ],
  },
  {
    naam: 'Lichaam',
    functies: [
      { id: 'temperatuur', naam: 'Temperatuur', uitleg: 'Meting bij het wakker worden' },
      { id: 'gewicht', naam: 'Gewicht', uitleg: 'In kilo’s' },
      { id: 'medicijnen', naam: 'Pil of medicijnen', uitleg: 'Afvinken wat je hebt genomen' },
    ],
  },
  {
    naam: 'Persoonlijk',
    functies: [
      { id: 'seks', naam: 'Seksuele activiteit', uitleg: 'Alleen zichtbaar als je dit aanzet' },
      { id: 'notities', naam: 'Notities', uitleg: 'Een paar woorden over je dag' },
    ],
  },
];

export const ALLE_FUNCTIES = GROEPEN.flatMap((g) => g.functies);

// In vaste volgorde, zonder dubbele of onbekende, en met wat altijd aan staat.
const opgeschoond = (ids) => ALLE_FUNCTIES.filter((f) => f.altijd || ids.includes(f.id)).map((f) => f.id);

export const nieuweGegevens = (ids = []) => ({ versie: 1, functies: opgeschoond(ids), dagen: {} });
export const kiesFuncties = (gegevens, ids) => ({ ...gegevens, functies: opgeschoond(ids) });
export const staatAan = (gegevens, id) => gegevens.functies.includes(id);

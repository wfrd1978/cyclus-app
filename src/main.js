import '@fontsource-variable/figtree/wght.css';
import './stijl.css';
import { vandaag } from './datum.js';
import { bijwerken } from './gegevens.js';
import * as opslag from './opslag.js';
import { meld, naar, registreer, staat, toon, wijzig } from './scherm.js';
import { terugzetten, welkom } from './schermen/begin.js';
import { dagscherm } from './schermen/dag.js';
import { exporteren } from './schermen/exporteren.js';
import { instellingen, keuzes } from './schermen/instellingen.js';
import { kalender } from './schermen/kalender.js';
import { gezichtAanzetten, slot, wissen } from './schermen/slot.js';
import { terugblik } from './schermen/terugblik.js';
import { volgTekstgrootte } from './tekstgrootte.js';
import { versiesVolgen } from './versie.js';

const OP_SLOT_NA = 2 * 60 * 1000;

// Na het openen, en als er een nieuwe dag is begonnen.
function start() {
  staat.nu = vandaag();
  wijzig(bijwerken(staat.gegevens, staat.nu));
  dagscherm();
}

// Opnieuw inlezen wat er nu echt staat, bijvoorbeeld als een ander venster iets heeft veranderd of gewist.
async function opnieuw() {
  if (await opslag.isIngericht()) return slot();
  staat.gegevens = null;
  opslag.vergrendel();
  welkom();
}

registreer({ start, opnieuw, welkom, terugzetten, slot, wissen, gezichtAanzetten, dag: dagscherm, kalender, terugblik, instellingen, keuzes, exporteren });

document.getElementById('balk').addEventListener('click', (e) => {
  const tab = e.target.closest('button')?.dataset.tab;
  if (tab) naar(tab);
});

// Op de achtergrond is er niets te zien, en na een tijdje gaat de app op slot. Zet de telefoon de app intussen stil,
// dan gebeurt dat meteen bij terugkomst.
let verborgenSinds = 0;
let klok;
document.addEventListener('visibilitychange', async () => {
  document.body.classList.toggle('bedekt', document.hidden);
  clearTimeout(klok);
  const opSlot = () => staat.gegevens && staat.metCode && slot();
  if (document.hidden) {
    verborgenSinds = Date.now();
    klok = setTimeout(opSlot, OP_SLOT_NA);
  } else if (Date.now() - verborgenSinds > OP_SLOT_NA && opSlot()) return;
  else if (staat.gegevens && !(await opslag.isActueel())) opnieuw();
  else if (staat.gegevens && staat.nu !== vandaag()) start();
});

// Middernacht terwijl de app open is: eerst de nieuwe dag laten zien, anders komt haar tik bij gisteren terecht.
document.addEventListener(
  'click',
  (e) => {
    if (!staat.gegevens || staat.nu === vandaag() || document.getElementById('balk').hidden) return;
    e.preventDefault();
    e.stopPropagation();
    start();
    meld('Er is een nieuwe dag begonnen. Dit is vandaag.');
  },
  true
);

volgTekstgrootte();
versiesVolgen().catch(() => {});

opslag
  .isIngericht()
  .then((klaar) => (klaar ? slot() : welkom()))
  .catch(() =>
    toon('<section class="scherm"><h1 tabindex="-1">De app kan niet bij de opslag</h1><p class="inleiding">Gebruik je een privévenster? Open Cyclus dan vanaf je beginscherm.</p></section>')
  );

import '@fontsource-variable/figtree/wght.css';
import './stijl.css';
import { vandaag } from './datum.js';
import { bijwerken } from './gegevens.js';
import * as opslag from './opslag.js';
import { naar, registreer, staat, toon, wijzig } from './scherm.js';
import { terugzetten, welkom } from './schermen/begin.js';
import { dagscherm } from './schermen/dag.js';
import { instellingen } from './schermen/instellingen.js';
import { kalender } from './schermen/kalender.js';
import { gezichtAanzetten, slot, wissen } from './schermen/slot.js';
import { terugblik } from './schermen/terugblik.js';
import { versiesVolgen } from './versie.js';

const OP_SLOT_NA = 2 * 60 * 1000;

// Na het openen, en als er een nieuwe dag is begonnen.
function start() {
  staat.nu = vandaag();
  wijzig(bijwerken(staat.gegevens, staat.nu));
  dagscherm();
}

registreer({ start, welkom, terugzetten, slot, wissen, gezichtAanzetten, dag: dagscherm, kalender, terugblik, instellingen });

document.getElementById('balk').addEventListener('click', (e) => {
  const tab = e.target.closest('button')?.dataset.tab;
  if (tab) naar(tab);
});

let verborgenSinds = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) verborgenSinds = Date.now();
  else if (staat.gegevens && staat.metCode && Date.now() - verborgenSinds > OP_SLOT_NA) slot();
  else if (staat.gegevens && staat.nu !== vandaag()) start();
});

versiesVolgen().catch(() => {});

opslag
  .isIngericht()
  .then((klaar) => (klaar ? slot() : welkom()))
  .catch(() =>
    toon('<section class="scherm"><h1 tabindex="-1">De app kan niet bij de opslag</h1><p class="inleiding">Gebruik je een privévenster? Open Cyclus dan vanaf je beginscherm.</p></section>')
  );

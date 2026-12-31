// Op slot, openen, en alles wissen.
import { codeFormulier, codeVeld, naamVeld } from '../code.js';
import { geheimVan, maakPasje } from '../gezicht.js';
import * as opslag from '../opslag.js';
import { app, bij, meld, naar, staat, terugknop, toon, waarde } from '../scherm.js';
import { merk } from '../tekens.js';

export async function slot() {
  staat.gegevens = null;
  opslag.vergrendel();
  toon('');
  staat.metCode = await opslag.heeftCode();
  if (!staat.metCode) {
    staat.gegevens = await opslag.ontgrendel();
    return naar('start');
  }
  const gezicht = await opslag.gezichtSlot();
  toon(`
    <form class="scherm slot">
      ${merk()}
      <h1 class="weg" tabindex="-1">Cyclus is op slot</h1>
      ${gezicht ? '<button type="button" class="knop" id="gezicht">Openen met Face ID of vingerafdruk</button>' : ''}
      ${naamVeld}
      ${codeVeld('code', 'Toegangscode', 'current-password')}
      <p class="fout" role="alert"></p>
      <button type="submit" class="knop ${gezicht ? 'stil' : ''}">Openen</button>
      <button type="button" class="tekstknop" id="vergeten">Code vergeten</button>
    </form>`);
  bij('#vergeten', 'click', () => wissen('Zonder je code zijn je gegevens niet te openen. Je kunt alleen alles wissen en opnieuw beginnen, of daarna een back-up terugzetten waarvan je de code nog weet.', slot));
  bij('#gezicht', 'click', async () => {
    try {
      staat.gegevens = await opslag.ontgrendelMetGeheim(await geheimVan(gezicht));
      naar('start');
    } catch {
      app.querySelector('.fout').textContent = 'Herkennen lukte niet. Probeer het nog eens of gebruik je code.';
    }
  });
  codeFormulier(async () => {
    staat.gegevens = await opslag.ontgrendel(waarde('code'));
    naar('start');
  });
}

export async function gezichtAanzetten() {
  try {
    await opslag.gezichtAan(await maakPasje());
    meld('Openen met Face ID of vingerafdruk staat aan.');
    return true;
  } catch {
    meld('Dat lukte niet op deze telefoon. Je code werkt gewoon.');
    return false;
  }
}

export function wissen(uitleg, terug) {
  toon(`
    <section class="scherm">
      ${terugknop}
      <h1 tabindex="-1">Alles wissen?</h1>
      <p class="inleiding">${uitleg}</p>
      <label class="keuze los"><span><b>Ik weet het zeker</b></span><input type="checkbox" id="zeker" /></label>
      <button class="knop gevaar" id="wis" disabled>Alles wissen</button>
    </section>`);
  bij('#terug', 'click', terug);
  bij('#zeker', 'change', (e) => (app.querySelector('#wis').disabled = !e.target.checked));
  bij('#wis', 'click', async () => {
    await opslag.wisAlles();
    staat.gegevens = null;
    naar('welkom');
    meld('Alles is gewist.');
  });
}

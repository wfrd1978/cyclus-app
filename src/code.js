// Formulieren met een toegangscode.
import { FouteCode } from './kluis.js';
import { app, bij, waarde } from './scherm.js';

export const MIN_CODE = 6;

// Een vaste naam erbij, zodat de telefoon de code kan bewaren bij Wachtwoorden.
export const naamVeld = '<input class="weg" type="text" name="username" autocomplete="username" value="Cyclus" readonly tabindex="-1" aria-hidden="true" />';

export const codeVeld = (id, label, soort) => `
  <label class="veld" for="${id}">${label}</label>
  <input id="${id}" type="password" autocomplete="${soort}" autocapitalize="off" autocorrect="off" spellcheck="false" required />`;

export const nieuweCodeVelden = (label) => codeVeld('code', label, 'new-password') + codeVeld('nogeens', 'Nog een keer', 'new-password');

export function bezwaarTegenCode() {
  if (waarde('code').length < MIN_CODE) return `Kies een code van minimaal ${MIN_CODE} tekens.`;
  return waarde('code') === waarde('nogeens') ? '' : 'De twee codes zijn niet hetzelfde.';
}

// Toont fouten bij het veld en voorkomt dubbel tikken. 'doe' geeft een bezwaar terug, of niets.
export function codeFormulier(doe) {
  const fout = app.querySelector('.fout');
  const knop = app.querySelector('form [type="submit"]');
  bij('form', 'submit', async (e) => {
    e.preventDefault();
    if (knop.disabled) return;
    knop.disabled = true;
    fout.textContent = '';
    try {
      fout.textContent = (await doe()) || '';
    } catch (probleem) {
      fout.textContent = probleem instanceof FouteCode ? probleem.message : 'Dat lukte niet. Sluit de app, open hem opnieuw en probeer het nog eens.';
      app.querySelector('input[type="password"]')?.select();
    } finally {
      knop.disabled = false;
    }
  });
}

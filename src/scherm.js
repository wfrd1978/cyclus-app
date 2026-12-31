// Gedeeld gereedschap voor alle schermen: tekenen, navigeren, melden en wijzigingen bewaren.
import { vandaag } from './datum.js';
import * as opslag from './opslag.js';

export const app = document.getElementById('app');
const balk = document.getElementById('balk');

// 'gegevens' is alleen gevuld als de app van het slot is. 'metCode': er is een toegangscode ingesteld.
export const staat = { gegevens: null, metCode: true, nu: vandaag() };

export const esc = (tekst) => String(tekst).replace(/[&<>"']/g, (t) => `&#${t.charCodeAt(0)};`);
export const bij = (plek, soort, doe) => app.querySelector(plek)?.addEventListener(soort, doe);
export const waarde = (id) => app.querySelector(`#${id}`).value;

// Een nieuw scherm: bovenaan beginnen, en voorleessoftware laten weten dat er iets anders staat.
export function toon(html, tab = null) {
  app.innerHTML = html;
  balk.hidden = !tab;
  balk.querySelectorAll('button').forEach((k) => k.toggleAttribute('aria-current', k.dataset.tab === tab));
  scrollTo(0, 0);
  app.querySelector('h1')?.focus({ preventScroll: true });
}

// Hetzelfde scherm bijwerken na een tik: plek en focus blijven waar ze waren.
export function ververs(html) {
  const plek = scrollY;
  const sleutel = document.activeElement?.dataset.k;
  app.innerHTML = html;
  if (sleutel) app.querySelector(`[data-k="${CSS.escape(sleutel)}"]`)?.focus({ preventScroll: true });
  scrollTo(0, plek);
}

const schermen = {};
export const registreer = (lijst) => Object.assign(schermen, lijst);
export const naar = (naam, ...rest) => schermen[naam](...rest);

export function meld(tekst) {
  const vak = document.getElementById('melding');
  vak.textContent = tekst;
  clearTimeout(meld.klok);
  meld.klok = setTimeout(() => (vak.textContent = ''), 3500);
}

export function wijzig(nieuw) {
  if (nieuw === staat.gegevens) return;
  staat.gegevens = nieuw;
  opslag.bewaar(nieuw).catch(() => meld('Bewaren lukte niet. Probeer het nog eens.'));
}

export const terugknop = '<button type="button" class="terug" id="terug">Terug</button>';
export const schakel = (id, naam, uitleg, aan, vast = false) => `
  <label class="keuze">
    <span><b>${esc(naam)}</b>${uitleg ? `<small>${esc(uitleg)}</small>` : ''}</span>
    <input type="checkbox" value="${id}" data-k="${id}" ${aan ? 'checked' : ''} ${vast ? 'disabled' : ''} />
  </label>`;

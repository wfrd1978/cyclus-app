// De ring van 28 stippen: het beeldmerk van de app, en later de plek waar je ziet waar je in je cyclus zit.
const STIPPEN = 28;

export function ring(midden = '', rood = 5) {
  let stippen = '';
  for (let i = 0; i < STIPPEN; i++) {
    const hoek = (i / STIPPEN) * 2 * Math.PI - Math.PI / 2;
    const x = (120 + 98 * Math.cos(hoek)).toFixed(1);
    const y = (120 + 98 * Math.sin(hoek)).toFixed(1);
    stippen += `<circle cx="${x}" cy="${y}" r="${i < rood ? 8.5 : 5}" class="${i < rood ? 'rood' : 'rust'}" />`;
  }
  return `<div class="ring"><svg viewBox="0 0 240 240" aria-hidden="true">${stippen}</svg><div class="ring-midden">${midden}</div></div>`;
}

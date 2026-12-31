// Volgt de tekstgrootte die op de iPhone is ingesteld. Safari geeft die alleen door via het lettertype
// '-apple-system-body', dat gewoon 17 punten is. Alles in de app is in rem, dus alles groeit mee.
const GEWOON = 17;
const KLEINST = 0.9;
const GROOTST = 2;

export function pasToe(schaal) {
  const s = Math.min(GROOTST, Math.max(KLEINST, schaal));
  const { style, dataset } = document.documentElement;
  style.fontSize = s === 1 ? '' : `${s * 100}%`;
  if (s >= 1.6) dataset.tekst = 'reuze';
  else if (s >= 1.2) dataset.tekst = 'groot';
  else delete dataset.tekst;
}

export function volgTekstgrootte() {
  // Alleen iPhone en iPad: op een Mac betekent hetzelfde lettertype iets anders.
  if (!CSS.supports('font', '-apple-system-body') || !CSS.supports('-webkit-touch-callout', 'none')) return;
  const meet = () => {
    const proef = document.createElement('span');
    proef.style.font = '-apple-system-body';
    document.body.append(proef);
    const maat = parseFloat(getComputedStyle(proef).fontSize);
    proef.remove();
    if (maat) pasToe(maat / GEWOON);
  };
  meet();
  document.addEventListener('visibilitychange', () => document.hidden || meet());
}

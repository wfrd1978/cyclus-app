// Zet de app klaar voor gebruik zonder internet, en meldt een nieuwe versie.
export async function versiesVolgen() {
  if (!import.meta.env.PROD || !navigator.serviceWorker) return;
  const eersteKeer = !navigator.serviceWorker.controller;
  const melding = document.getElementById('nieuw');
  const registratie = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  const kijk = () => (melding.hidden = eersteKeer || !registratie.waiting);
  kijk();
  registratie.addEventListener('updatefound', () => registratie.installing?.addEventListener('statechange', kijk));
  document.addEventListener('visibilitychange', () => !document.hidden && registratie.update().catch(() => {}));
  melding.querySelector('button').addEventListener('click', () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
    registratie.waiting?.postMessage('nu');
  });
}

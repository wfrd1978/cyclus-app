// Dagen als 'jjjj-mm-dd'. Rekenen gaat in UTC, zodat zomertijd geen dag kan laten verdwijnen.
const DAG = 86_400_000;
const twee = (n) => String(n).padStart(2, '0');
const ms = (dag) => Date.parse(`${dag}T00:00:00Z`);

export const vandaag = (nu = new Date()) => `${nu.getFullYear()}-${twee(nu.getMonth() + 1)}-${twee(nu.getDate())}`;
export const plus = (dag, aantal) => new Date(ms(dag) + aantal * DAG).toISOString().slice(0, 10);
export const verschil = (van, tot) => Math.round((ms(tot) - ms(van)) / DAG);
export const maand = (dag) => dag.slice(0, 7);
export const plusMaand = (m, aantal) => {
  const [jaar, nr] = m.split('-').map(Number);
  return new Date(Date.UTC(jaar, nr - 1 + aantal, 1)).toISOString().slice(0, 7);
};
export const dagenInMaand = (m) => verschil(`${m}-01`, `${plusMaand(m, 1)}-01`);
// Maandag is 0.
export const weekdag = (dag) => (new Date(ms(dag)).getUTCDay() + 6) % 7;
export const schrijf = (dag, vorm = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  new Date(ms(dag)).toLocaleDateString('nl-NL', { ...vorm, timeZone: 'UTC' });
export const kort = (dag) => schrijf(dag, { day: 'numeric', month: 'short' });

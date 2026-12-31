import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig } from 'vite';

// Zet na het bouwen de lijst met alle bestanden in de service worker, zodat de app offline compleet is.
function serviceWorker() {
  return {
    name: 'service-worker',
    apply: 'build',
    closeBundle() {
      const bestanden = readdirSync('dist', { recursive: true, withFileTypes: true })
        .filter((b) => b.isFile() && b.name !== 'sw.js')
        .map((b) => join(b.parentPath, b.name))
        .sort();
      const vinger = createHash('sha256');
      for (const b of bestanden) vinger.update(b).update(readFileSync(b));
      const lijst = bestanden.map((b) => './' + relative('dist', b)).map((b) => (b === './index.html' ? './' : b));
      const code = readFileSync('src/sw.js', 'utf8')
        .replace("['__SW_BESTANDEN__']", JSON.stringify(lijst))
        .replace('__SW_VERSIE__', vinger.digest('hex').slice(0, 12));
      writeFileSync('dist/sw.js', code);
    },
  };
}

// De app draait op https://wfrd1978.github.io/cyclus-app/
export default defineConfig({
  base: '/cyclus-app/',
  // Lettertypen als los bestand: ingebouwd zou de beveiliging (CSP) ze weigeren.
  build: { assetsInlineLimit: 0 },
  plugins: [serviceWorker()],
  // Moment van bouwen, zodat je in de app ziet welke versie je hebt.
  define: {
    __VERSIE__: JSON.stringify(
      new Date().toLocaleString('nl-NL', { timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
    ),
  },
});

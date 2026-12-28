// Les planches de l'app, une image par état, à 393 × 852 points (deux pixels par point) : mac/maquettes/bras/. Elles font foi.
//   node outils/maquettes_bras/planches.mjs            toutes
//   node outils/maquettes_bras/planches.mjs kit mix    celles-là
import { mkdirSync } from 'node:fs';
import { chrome, servir } from '../maquettes_etabli/chrome.mjs';
import { ailleurs } from './construire.mjs';
import { ETATS_DEBOUT, ETATS_COUCHE } from './liste.mjs';
const voulues = process.argv.slice(2), VERS = new URL('../../mac/maquettes/bras/', import.meta.url).pathname, site = await servir(ailleurs()), C = await chrome(9361, `${site.url}planche.html`); mkdirSync(VERS, { recursive: true });
try {
  await C.ouvrir(900, 900, 2);
  for (const [sens, L] of [['debout', ETATS_DEBOUT], ['couche', ETATS_COUCHE]]) for (const nom of L) { if (voulues.length && !voulues.includes(nom)) continue; const [w, h] = sens === 'debout' ? [393, 852] : [852, 393]; await C.cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: false }); await C.js(`return window.seul(${JSON.stringify(nom)}, ${JSON.stringify(sens)})`); await C.attendre(40); await C.photo(`${VERS}${sens === 'couche' ? 'couche-' : ''}${nom}.png`); }
  if (C.journal.length) { console.log('ERREURS\n' + C.journal.slice(0, 6).join('\n')); process.exitCode = 1; }
} finally { C.fermer(); site.fermer(); }

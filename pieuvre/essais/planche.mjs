// Ce que partagent les fabriques d'images attendues (references.mjs, references-poulpe.mjs, references-moments.mjs) : la maquette dessine
// une planche, on la garde dans reference/ ; avec --verifier, on s'assure que c'est toujours la même.
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { imageDe } from '../maquette/png.mjs';
import { Ecran } from '../maquette/ecran.js';
import * as O from '../maquette/outils.js';

const R = `${new URL('.', import.meta.url).pathname}reference/`, verifier = process.argv.includes('--verifier'); mkdirSync(R, { recursive: true });
let change = 0, nb = 0;
/** Une planche : `f(E)` la dessine sur un écran neuf. */
export function planche(nom, f) {
  const E = new Ecran(); f(E); const t = `${R}.essai-${process.pid}.png`; imageDe(E).ecrire(t); const neuf = readFileSync(t); unlinkSync(t); nb++;
  if (existsSync(`${R}${nom}.png`) && readFileSync(`${R}${nom}.png`).equals(neuf)) return;
  change++; console.log(verifier ? 'PAS à jour' : 'écrite', nom); if (!verifier) writeFileSync(`${R}${nom}.png`, neuf);
}
/** Un bout de dessin : `f(T)`, sur une toile de 128 × 64 points posée au pixel (x, y), à `z` pixels par point. */
export function poser(E, x, y, f, z = O.Z_DESSIN) { const T = E.vue(z, x, y, [x, y, x + 128 * z, y + 64 * z]); f(T); T.finir(); }
/** À la fin du fichier : le compte, et l'échec s'il y a lieu. */
export function fini() { console.log(`${nb} planches, ${change} ${verifier ? 'à refaire' : 'écrites'}`); process.exit(verifier && change ? 1 : 0); }

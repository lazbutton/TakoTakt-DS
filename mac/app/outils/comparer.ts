// TakoTakt Atelier : compare une capture à sa maquette, depuis le terminal.
//
//   npm run comparer -- <capture.png> <planche> [ecarts.png]
//
// La planche : Main, Modulation, Effets, Sonotheque, Batterie, Pas, Mixage, Importer ou Style ; ou une planche des
// deux autres jeux, par son dossier : grille/Jouer, compo/CompoGrand.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { comparerAMaquette, MAQUETTES, PLANCHES, type UnePlanche } from '../essais/captures/comparer.ts';

const [capture, planche, ecarts] = process.argv.slice(2);
const connue =
  planche !== undefined &&
  ((PLANCHES as readonly string[]).includes(planche) ||
    (/^(grille|compo)\/\w+$/.test(planche) && existsSync(join(MAQUETTES, `${planche}.png`))));
if (capture === undefined || planche === undefined || !connue) {
  console.error(`npm run comparer -- <capture.png> <${PLANCHES.join(' | ')} | grille/… | compo/…> [ecarts.png]`);
  process.exit(2);
}
const r = comparerAMaquette(capture, planche as UnePlanche, ecarts === undefined ? {} : { ecarts });
const part = (r.part * 100).toFixed(2).replace('.', ',');
console.log(`${planche} : ${r.differents} pixels diffèrent sur ${r.largeur} × ${r.hauteur}, soit ${part} %`);

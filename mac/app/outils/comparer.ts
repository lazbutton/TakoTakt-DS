// TakoTakt Atelier : compare une capture à sa maquette, depuis le terminal.
//
//   npm run comparer -- <capture.png> <planche> [ecarts.png]
//
// La planche : Main, Modulation, Effets, Sonotheque, Batterie, Pas, Mixage, Importer ou Style.
import { comparerAMaquette, PLANCHES, type Planche } from '../essais/captures/comparer.ts';

const [capture, planche, ecarts] = process.argv.slice(2);
if (capture === undefined || planche === undefined || !(PLANCHES as readonly string[]).includes(planche)) {
  console.error(`npm run comparer -- <capture.png> <${PLANCHES.join(' | ')}> [ecarts.png]`);
  process.exit(2);
}
const r = comparerAMaquette(capture, planche as Planche, ecarts === undefined ? {} : { ecarts });
const part = (r.part * 100).toFixed(2).replace('.', ',');
console.log(`${planche} : ${r.differents} pixels diffèrent sur ${r.largeur} × ${r.hauteur}, soit ${part} %`);

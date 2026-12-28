// TakoTakt sur iPhone, huit bras, la maquette jouable : la page prête à ouvrir.
//
//   node outils/maquettes_bras/construire.mjs      écrit build/maquettes-bras/ (index.html, à servir : les essais le font)
//
// Les dessins du Pupitre ne sont pas recopiés ici : ils viennent de l'app, par la construction de la maquette de l'établi
// (outils/maquettes_etabli/construire.mjs). `emprunts/` : ce qui vient de la maquette de la DS à la pieuvre, qui n'est pas dans cette
// branche ; il s'en ira quand elle y sera. `effets-du-site.js` : la tête du moteur du site du Pupitre (le synthé, les kits, les
// vingt-cinq effets), telle quelle ; notre moteur la suit.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construire as etabli } from '../maquettes_etabli/construire.mjs';

const ICI = dirname(fileURLToPath(import.meta.url));
export const SORTIE = join(ICI, '..', '..', 'build', 'maquettes-bras');
export function construire(sortie = SORTIE) {
  rmSync(sortie, { recursive: true, force: true }); mkdirSync(sortie, { recursive: true });
  for (const f of readdirSync(ICI)) if (/\.(js|html)$/.test(f) && !['effets-du-site.js', 'moteur-tako.js'].includes(f)) cpSync(join(ICI, f), join(sortie, f));
  cpSync(join(ICI, 'emprunts'), join(sortie, 'ds'), { recursive: true });
  const t = mkdtempSync(join(tmpdir(), 'bras-')); etabli(t); cpSync(join(t, 'dessins'), join(sortie, 'ds', 'pupitre'), { recursive: true }); rmSync(t, { recursive: true });
  writeFileSync(join(sortie, 'ds', 'pupitre', 'musique.js'), "export * from '../../musique.js';\n");
  writeFileSync(join(sortie, 'moteur.js'), readFileSync(join(ICI, 'effets-du-site.js'), 'utf8') + readFileSync(join(ICI, 'moteur-tako.js'), 'utf8'));
  return sortie;
}
/** La même dans un dossier à elle : plusieurs essais à la fois ne se marchent pas dessus. */
export const ailleurs = () => construire(realpathSync(mkdtempSync(join(tmpdir(), 'bras-'))));
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`${construire()} : la page est prête`);

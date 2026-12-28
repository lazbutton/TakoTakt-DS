// TakoTakt Atelier, la maquette de l'établi : la page prête à ouvrir.
//
//   node outils/maquettes_etabli/construire.mjs      écrit build/maquettes-etabli/ (index.html, à servir : `chrome.mjs` le fait)
//
// La maquette n'a pas de copie des dessins du Pupitre : elle prend ceux de l'app (mac/app/src/interface/pupitre/ecrans/),
// tels quels. `mac/app/outils/pupitre.mjs` y a changé une seule chose, le morceau qu'ils lisent ('./musique.js' est devenu
// '../morceau', le vrai) ; ce passage fait le chemin inverse, et leur donne le morceau de la maquette (dessins/musique.js).
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url)), RACINE = join(ICI, '..', '..');
export const SORTIE = join(RACINE, 'build', 'maquettes-etabli');
const DESSINS = join(RACINE, 'mac', 'app', 'src', 'interface', 'pupitre', 'ecrans');
/** Ce qui est à la maquette : sa page, ses lois, ses quatre écrans, et le morceau qu'elle donne aux dessins. */
const SOURCES = ['index.html', 'style.css', 'page.js', 'sonore.js', 'morceau.js', 'theorie.js', 'sons.js', 'outils.js', 'ecrans', 'dessins'];

/** Rend public ce qu'un dessin gardait pour lui : la ligne qui commence par `debut`, une seule fois. */
function exporter(code, debut, f) {
  if (code.split(`\n${debut}`).length !== 2) throw new Error(`${f} : « ${debut} » ne s'y trouve plus une fois : la recette est à revoir`);
  return code.replace(`\n${debut}`, `\nexport ${debut}`);
}

/** Écrit la page dans `sortie`. Rend le nombre de fichiers pris à l'app. */
export function construire(sortie = SORTIE) {
  rmSync(sortie, { recursive: true, force: true }); mkdirSync(join(sortie, 'dessins'), { recursive: true });
  let pris = 0;
  for (const f of readdirSync(DESSINS)) {
    if (!f.endsWith('.js') || f === 'musique.js') continue; // son morceau de démonstration : la maquette a le sien
    let code = readFileSync(join(DESSINS, f), 'utf8').replaceAll("'../morceau'", "'./musique.js'");
    // la page se sert du ciel de PICK pour dessiner ses onglets : ses étoiles et son tracé lui sont ouverts
    if (f === 'ciel.js') code = exporter(exporter(code, 'const CIEL = {', f), 'function constellation(', f);
    if (/from '\.\.\//.test(code)) throw new Error(`${f} importe hors de son dossier : la recette est à revoir`);
    writeFileSync(join(sortie, 'dessins', f), code); pris++;
  }
  for (const f of SOURCES) cpSync(join(ICI, f), join(sortie, f), { recursive: true });
  return pris;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`build/maquettes-etabli : la page, et ${construire()} fichiers de dessins pris à l'app`);

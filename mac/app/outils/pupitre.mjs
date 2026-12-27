// TakoTakt Atelier : apporte dans l'app les dessins du Pupitre (« node outils/pupitre.mjs <dossier des écrans> »).
//
// Les dessins naissent à part, avec leurs outils (le rendu en points de la dalle, les contrôles, les planches). L'app
// n'en prend que le code, tel quel, dans src/interface/pupitre/ecrans/ : ne rien y modifier à la main, refaire ce
// passage. Une seule chose change : le morceau. Celui de démonstration (musique.js) laisse la place au vrai
// (../morceau.ts), qui porte les mêmes noms.
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const de = process.argv[2];
const vers = join(import.meta.dirname, '..', 'src', 'interface', 'pupitre', 'ecrans');
/** Ce que tous partagent ; le reste est un dessin par fichier. */
const COMMUNS = ['toile', 'toile-hd', 'lettres', 'poulpe', 'musique', 'passages', 'pages'];

if (de === undefined || !existsSync(join(de, 'pages.js'))) {
  console.error('node outils/pupitre.mjs <dossier des écrans du Pupitre>');
  process.exit(1);
}
for (const f of readdirSync(vers)) if (f.endsWith('.js')) rmSync(join(vers, f));

const noms = readdirSync(de)
  .filter((f) => f.endsWith('.js'))
  .map((f) => f.slice(0, -3))
  .sort();
const dessins = [];
for (const n of noms) {
  const code = readFileSync(join(de, `${n}.js`), 'utf8');
  writeFileSync(join(vers, `${n}.js`), n === 'musique' ? code : code.replaceAll("'./musique.js'", "'../morceau'"));
  if (COMMUNS.includes(n)) continue;
  if (!/export const FICHE\b/.test(code) || !/export function dessiner\b/.test(code)) {
    console.error(`${n}.js : ni un dessin, ni un fichier commun connu`);
    process.exit(1);
  }
  dessins.push(n);
}
const lignes = [
  '// Fabriqué par outils/pupitre.mjs : ne pas modifier.',
  ...dessins.map((n, i) => `import * as e${i} from './${n}.js';`),
  '/** Tous les dessins, par leur nom. */',
  `export const ECRANS = { ${dessins.map((n, i) => `'${n}': e${i}`).join(', ')} };`,
];
writeFileSync(join(vers, 'tous.js'), `${lignes.join('\n')}\n`);
console.log(`${dessins.length} dessins`);

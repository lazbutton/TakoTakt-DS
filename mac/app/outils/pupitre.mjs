// TakoTakt Atelier : apporte dans l'app les dessins du Pupitre (« node outils/pupitre.mjs <dossier des écrans> »).
//
// Les dessins naissent à part, avec leurs outils (le rendu en points de la dalle, les contrôles, les planches). L'app
// n'en prend que le code, tel quel, dans src/interface/pupitre/ecrans/ : ne rien y modifier à la main, refaire ce
// passage. Deux choses changent : le morceau de démonstration (musique.js) laisse la place au vrai (../morceau.ts), qui
// porte les mêmes noms ; et ce que RETOUCHES apprend à un dessin, sans rien changer à ce qu'il montrait.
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

/** Ce que l'app sait et que le Pupitre ne sait pas : par dessin, ce qu'on cherche et ce qu'on met à la place, partout. */
const RETOUCHES = {
  // Le phrygien dominant (S700) : le huitième choix de « morceau.mode ».
  metronome: [
    ["'HARM. MIN.'], app:", "'HARM. MIN.', 'PHRYG. DOM.'], app:"],
    ['[0, 2, 3, 5, 7, 8, 11]];', '[0, 2, 3, 5, 7, 8, 11], [0, 1, 4, 5, 7, 8, 10]];'],
  ],
  // Le départ d'une scène à 8 mesures (S630) : le quatrième choix de « morceau.depart ».
  roue: [
    ["choix: ['BAR', '4 BARS', 'END']", "choix: ['BAR', '4 BARS', 'END', '8 BARS']"],
    [
      'quand === 1 ? (Math.floor(ici / 4) + 1) * 4 : mesures',
      'quand === 1 ? (Math.floor(ici / 4) + 1) * 4 : quand === 3 ? (Math.floor(ici / 8) + 1) * 8 : mesures',
    ],
  ],
  // Une note plus courte qu'un pas (« pas.part ») : LENGTH commence à un vingtième. Rien d'autre ne change à l'écran.
  oiseaux: [["nom: 'LENGTH', de: 1, a: 16", "nom: 'LENGTH', de: 0.05, a: 16"]],
  // La compression multibande (fil A) prend les arbres de l'EQ : son écriteau, et une dose sous le quatrième.
  arbres: [
    ['grisNombre, petit, petitAuCentre }', 'grisNombre, largeurPetit, petit, petitAuCentre }'],
    [
      'export function dessiner(T, { v, actif, bandes }, t) {',
      "/** Pour Multi, qui prend ces arbres : `mot`, celui de l'écriteau ; `nombres`, ce qui s'écrit sous un arbre qui n'est pas une bande. */\nexport function dessiner(T, { v, actif, bandes, mot = 'EQ', nombres }, t) {",
    ],
    ["(db > 0 ? '+' : '') + Math.round(db), 2,", "String(nombres?.[i] ?? (db > 0 ? '+' : '') + Math.round(db)), 2,"],
    [
      "const n = actif < 0 ? 7 : 3; T.trait(cadre(57, 13, 14, 9), n); petit(T, 60, 15, 'EQ',",
      'const n = actif < 0 ? 7 : 3, l = largeurPetit(mot), g = Math.round(64 - l / 2); T.trait(cadre(g - 3, 13, l + 6, 9), n); petit(T, g, 15, mot,',
    ],
  ],
};
function retoucher(n, code) {
  for (const [avant, apres] of RETOUCHES[n] ?? []) {
    if (code.includes(apres)) continue;
    if (!code.includes(avant)) {
      console.error(`${n}.js : la retouche de l'app n'y trouve plus « ${avant} »`);
      process.exit(1);
    }
    code = code.replaceAll(avant, apres);
  }
  return code;
}

const noms = readdirSync(de)
  .filter((f) => f.endsWith('.js'))
  .map((f) => f.slice(0, -3))
  .sort();
const dessins = [];
for (const n of noms) {
  const code = readFileSync(join(de, `${n}.js`), 'utf8');
  writeFileSync(
    join(vers, `${n}.js`),
    n === 'musique' ? code : retoucher(n, code.replaceAll("'./musique.js'", "'../morceau'")),
  );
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

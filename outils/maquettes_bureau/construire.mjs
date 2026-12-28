// TakoTakt sur Mac, le bureau, la maquette jouable : la page prête à ouvrir.
//
//   node outils/maquettes_bureau/construire.mjs [sortie]     écrit build/maquettes-bureau/ (index.html, à servir : les essais le font)
//
// Elle part de la maquette de l'iPhone à huit bras (outils/maquettes_bras) : son morceau, son synthé, ses réglages, ses dessins. Ce qui en
// est repris tel quel l'est par ici, avec quelques retouches dites une à une ; rien n'y est recopié à la main. Les dessins du Pupitre viennent
// de l'app, par la construction de la maquette de l'établi. `source/` : ce qui est au Mac.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construire as etabli } from '../maquettes_etabli/construire.mjs';

const ICI = dirname(fileURLToPath(import.meta.url)), BRAS = join(ICI, '..', 'maquettes_bras');
export const SORTIE = join(ICI, '..', '..', 'build', 'maquettes-bureau');
const lire = (f) => readFileSync(join(BRAS, f), 'utf8');
function changer(f, code, ...L) { for (const [a, b] of L) { if (code.split(a).length !== 2) throw new Error(`${f} : « ${a.slice(0, 70)} » s'y trouve ${code.split(a).length - 1} fois, pas une`); code = code.replace(a, () => b); } return code; }

export function construire(sortie = SORTIE) {
  rmSync(sortie, { recursive: true, force: true }); mkdirSync(join(sortie, 'ds'), { recursive: true });
  for (const f of ['ecran.js', 'reglages.js', 'musique.js', 'sons.js', 'synthe.js']) cpSync(join(BRAS, f), join(sortie, f));
  cpSync(join(BRAS, 'emprunts'), join(sortie, 'ds'), { recursive: true });
  const t = mkdtempSync(join(tmpdir(), 'bureau-')); etabli(t); cpSync(join(t, 'dessins'), join(sortie, 'ds', 'pupitre'), { recursive: true }); rmSync(t, { recursive: true });
  writeFileSync(join(sortie, 'ds', 'pupitre', 'musique.js'), "export * from '../../musique.js';\n");
  // l'écran de l'iPhone : le Mac en reprend les pièces ; le panneau d'un pas s'y pose sur une seule ligne
  const app = changer('app.js', lire('app.js'), ['sync(S, i); dire({ tempo: Mo.M.tempo }); };', 'sync(S, i); dire({ tempo: Mo.M.tempo }, Mo.mixage()); };'], ['X.cible(190, y + ph, 62, ph, { nom: \'CATCH\'', 'X.cible(190, y + ph, 62, ph, { nom: \'CATCH \''], ["regl(X, 4 + k * 62, y + ph, 62, ph, r, { teinte, id, vain })); if (q.type === 'LOOP') {", "regl(X, X.large ? 4 + (4 + k) * 62 : 4 + k * 62, X.large ? y : y + ph, 62, ph, r, { teinte, id, vain })); if (q.type === 'LOOP' && !X.large) {"], ["const DESSINS = [...['tablette-joue',", "const DESSINS = [...['pigeon', 'bouteille', 'prise', 'goutte', 'ronds', 'verres', 'annonce-bravo', 'annonce-casque', 'phare', 'plafond', 'diapason', 'kaleidoscope', 'parapluie', 'escargot', 'ruban', 'ruban2', 'coucou', 'disques', 'tablette-joue',"]);
  writeFileSync(join(sortie, 'telephone.js'), `${app}\nexport const preregle = (n) => Mo_SONS[n];\nexport { FICHES, SIGNES, QUOI, INSTRUMENT, AXES, lib, sous, plus, chevron, corbeille, choix, court, sync, syncTout, piste, clip, moment, oublier, table, ici, pasNeuf, toucher, duSon, lie, regl, tenirNotes, ecrire, cycle, raconter, panneau, ligneClip, feuilleBras, feuilleSons, lequel, vue, entendreAccord, essayer, presente, t5, FRAPPE };\n`);
  // les mots de l'interface se comptent, pour l'essai qui cherche deux mots l'un sur l'autre
  writeFileSync(join(sortie, 'ds', 'outils.js'), changer('outils.js', lire(join('emprunts', 'outils.js')), ['petit(T, 0, 0, s, n); T.finir(); return w;', 'petit(T, 0, 0, s, n); T.finir(); globalThis.MOTS?.push([E.x + x0, E.y + y, w, 5 * z, String(s), n]); return w;'], ['fin(T, 0, 0, s, r, n); T.finir(); return w;', 'fin(T, 0, 0, s, r, n); T.finir(); globalThis.MOTS?.push([E.x + x0, E.y + y, w, (4 * r + 1) * z, String(s), n]); return w;']));
  // le moteur : les vingt-cinq effets du site, puis celui du Mac
  writeFileSync(join(sortie, 'moteur.js'), lire('effets-du-site.js') + readFileSync(join(ICI, 'source', 'moteur-mac.js'), 'utf8'));
  for (const f of readdirSync(join(ICI, 'source'))) if (f !== 'moteur-mac.js') cpSync(join(ICI, 'source', f), join(sortie, f));
  return sortie;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`${construire(process.argv[2] ? resolve(process.argv[2]) : undefined)} : la page est prête`);

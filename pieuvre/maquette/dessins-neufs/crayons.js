// L'ACCENT : des crayons de couleur. Un crayon par teinte ; celui qu'on a choisi est sorti du rang, la pointe sur la feuille,
// et c'est lui qui trace : le trait qui part de sa pointe est de sa couleur, comme tous ceux du jeu qui disent « ici ».
import { arc } from '../dessins/toile.js';
import { fin, petit } from '../dessins/lettres.js';
import { pas, secondes } from '../dessins/musique.js';
import { mini } from '../dessins/poulpe.js';

const RIEN = { nom: '' }, NOMS = ['ROSE', 'LILAC', 'MINT', 'AMBER'];
export const FICHE = {
  titre: 'SETUP · ACCENT', figure: 'des crayons de couleur',
  molettes: [{ nom: 'ACCENT', choix: NOMS, app: 'la teinte d’accent', clic: 'la suivante' }, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'noms', quoi: 'les noms des teintes, quatre au plus', quand: 'jamais' },
    { cle: 'teintes', quoi: 'là où l’écran a des couleurs (la DS) : la teinte de chaque crayon, rouge, vert, bleu de 0 à 1', quand: 'jamais' },
  ],
  repos: { v: [0, 0, 0, 0], noms: NOMS, t: secondes(2) },
  tourne: { actif: 0, v: [2, 0, 0, 0] },
  boucle: 32,
};
const XS = [73, 87, 101, 115], FEUILLE = 55;

/** Un crayon debout, la pointe en bas, en (x, y). */
function crayon(T, x, y, n) {
  T.trait([[x - 3, y - 7], [x - 3, y - 32], ...arc(x, y - 32, 3, 2.2, -0.25, 0.25), [x + 3, y - 7], [x, y], [x - 3, y - 7], [x + 3, y - 7]], n);
  T.trait([[x - 3, y - 28], [x + 3, y - 28]], n * 0.7); T.trait([[x, y - 28], [x, y - 8]], n * 0.4); T.trait([[x - 1.1, y - 2.6], [x + 1.1, y - 2.6]], n * 0.8);
}

export function dessiner(T, { v, actif, noms = NOMS, teintes }, t) {
  const choisi = v[0], couleur = (k) => { if (teintes && 'teinte' in T) { T.finir(); T.teinte = k === null ? [1, 1, 1] : teintes[k]; } };
  noms.slice(0, 4).forEach((_, k) => { const la = k === choisi; couleur(k); crayon(T, XS[k], la ? FEUILLE - 1 : FEUILLE - 13, la ? 15 : 7); });
  // ce qu'il trace : un trait souple, de sa pointe jusqu'au bord de la feuille, qui ondule à peine
  const x0 = XS[choisi], p = pas(t), P = []; for (let x = x0; x >= 3; x -= 1) { const d = x0 - x; P.push([x, FEUILLE + 2.6 * Math.min(1, d / 12) * Math.sin(d / 6.5 - p * 0.2) * (0.55 + 0.45 * Math.sin(d / 23))]); }
  couleur(choisi); T.trait(P, 15); couleur(null);
  fin(T, 1, 1, noms[choisi] ?? '', 4, 15); petit(T, 2, 22, FICHE.molettes[0].nom, actif === 0 ? 15 : 7);
}

/** La pieuvre cachée : elle entre par le bord de la feuille et marche sur le trait, comme sur un fil, vers le crayon. */
export function cachette(T, { v }, t, vie) {
  if (vie <= 0) return; const p = pas(t), x = 12 + ((p * 1.2) % 40);
  mini(T, x - (1 - vie) * 26, FEUILLE - 0.5, { pose: 'marche', r: 3.2, temps: p / 2, du: 0.4 });
}

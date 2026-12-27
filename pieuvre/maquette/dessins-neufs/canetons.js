// LE GROUPE : une cane et ses canetons, sur l'eau. Celui qui mène nage devant, les autres le suivent à la file. Le nôtre est
// blanc. Seul, il n'y a que lui. Tant qu'on cherche les autres, ils sont en pointillé. En miroir, on n'est que le reflet de
// celui qui mène : il nage, et nous dessous.
import { arc, borne } from '../dessins/toile.js';
import { fin, petit } from '../dessins/lettres.js';
import { pas, secondes } from '../dessins/musique.js';
import { mini } from '../dessins/poulpe.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'SETUP · GROUP', figure: 'une cane et ses canetons',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'role', quoi: 'ALONE (seul), LEAD (on mène), FOLLOW (on suit), MIRROR (on montre ce que fait celui qui mène)', quand: 'quand il change' },
    { cle: 'nb', quoi: 'combien d’autres sont dans le groupe (0 à 4)', quand: 'quand l’un arrive ou s’en va' },
    { cle: 'cherche', quoi: 'vrai tant qu’on cherche les autres', quand: 'quand la recherche commence et finit' },
    { cle: 'box', quoi: 'vrai : le groupe passe par la box', quand: 'quand il change' },
  ],
  repos: { v: [0, 0, 0, 0], role: 'LEAD', nb: 3, cherche: false, box: false, t: secondes(2) },
  tourne: { role: 'FOLLOW', nb: 2, t: secondes(5) },
  autres: [{ role: 'ALONE', nb: 0 }, { role: 'MIRROR', nb: 1, box: true }, { role: 'LEAD', nb: 2, cherche: true }],
  boucle: 16,
};
const EAU = 44, DEVANT = 106, SUITE = [80, 61, 42, 23], GRAND = 1.9, PETIT = 1.15;

/** Un canard qui nage vers la droite, posé sur l'eau en (x, y) ; `s` : sa taille ; `m` : −1, son reflet. */
function canard(T, x, y, s, n, o = {}, m = 1) {
  const tete = arc(x + 4.4 * s, y - 5.7 * s * m, 2.2 * s);
  T.trait([[x - 4.5 * s, y - 2.1 * s * m], [x - 7.2 * s, y - 3.2 * s * m], [x - 5.5 * s, y], ...arc(x, y, 5.5 * s, 3.7 * s * m, -0.25, 0.25).slice(1)], n, o);
  T.cacher(tete); T.trait(tete, n, o);
  T.trait([[x + 6.4 * s, y - 6.3 * s * m], [x + 8.7 * s, y - 5.4 * s * m], [x + 6.5 * s, y - 4.8 * s * m]], n, o);
  if (!o.tirets) T.pt(x + 5 * s, y - 6.2 * s * m, n);
}

export function dessiner(T, { role, nb, cherche, box }, t) {
  const p = pas(t), seul = role === 'ALONE', miroir = role === 'MIRROR', suit = role === 'FOLLOW', autres = seul ? 0 : borne(nb, 0, 4), nage = (k) => 0.5 * Math.sin((p / 4 + k * 0.3) * 2 * Math.PI);
  const attendu = cherche ? { tirets: [1.5, 1.4] } : {};
  // l'eau, et le sillage de chacun
  T.trait([[0, EAU + 0.5], [127, EAU + 0.5]], 5);
  for (const [x, y] of [[18, 49], [60, 53], [96, 48], [38, 58], [110, 56]]) T.trait([[x + 2 * Math.sin(p / 8 + x), y], [x + 9 + 2 * Math.sin(p / 8 + x), y]], 3);
  if (seul) { canard(T, 64, EAU + nage(0), GRAND, 15); }
  else {
    // celui qui mène, devant ; puis la file
    canard(T, DEVANT, EAU + nage(0), GRAND, suit || miroir ? (cherche ? 7 : 10) : 15, suit || miroir ? attendu : {});
    if (miroir) { T.fenetre(0, EAU + 1, 127, 63); canard(T, DEVANT, EAU + 2 - nage(0), GRAND, 15, {}, -1); T.fenetre(); }
    const file = miroir ? Math.max(0, autres - 1) : autres;
    for (let k = 0; k < file; k++) { const moi = suit && k === 0; canard(T, SUITE[k], EAU + nage(k + 1), PETIT, moi ? 15 : cherche ? 6 : 8, moi ? {} : attendu); }
  }
  fin(T, 1, 1, role, 3, 15);
  petit(T, 2, 17, cherche ? 'SEARCHING' : seul ? '' : `${autres + 1} PLAYERS${box ? ' · VIA BOX' : ''}`, 7);
}

/** La pieuvre cachée : elle fait le dernier caneton. Sa tête dépasse de l'eau, au bout de la file, et suit comme les autres. */
export function cachette(T, { role, nb }, t, vie) {
  if (vie <= 0 || role === 'MIRROR') return; const n = role === 'ALONE' ? 0 : borne(nb, 0, 4); if (n > 3) return;
  const x = role === 'ALONE' ? 40 : SUITE[n] ?? 12, p = pas(t);
  T.fenetre(0, 24, 127, EAU); mini(T, x, EAU + (1 - vie) * 8 + 0.5 * Math.sin((p / 4 + n * 0.3) * 2 * Math.PI), { pose: 'guette', r: 3.6, cache: false, du: 0.5 }); T.fenetre();
}

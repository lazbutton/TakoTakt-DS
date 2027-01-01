// UN PAS : un seul des oiseaux de la page d'avant, vu de près. Le poteau est l'heure juste : l'avance ou le retard l'en
// écarte. Moins il a de chances de jouer, plus son trait se perd ; les répétitions le suivent en file ; la glisse est le
// chemin de son vol jusqu'à l'oiseau suivant, posé sur le fil de sa note.
import { bezier, borne, cadre, grille, lisse, mel } from './toile.js';
import { finAuCentre, grisMot, grisNombre, largeurPetit, petit, petitAuCentre } from './lettres.js';
import { nomDeNote, pas, secondes } from './musique.js';
import { mini } from './poulpe.js';

export const FICHE = {
  titre: 'STEPS · STEP', figure: 'un oiseau, de près',
  molettes: [
    { nom: 'CHANCE', de: 0, a: 100, app: 'note.chance', clic: 'revient à 100' },
    { nom: 'REPEAT', de: 1, a: 8, app: 'note.repetitions', clic: 'revient à 1' },
    { nom: 'TIMING', de: -125, a: 125, app: 'note.decalage, en centièmes de pas', clic: 'revient à 0' },
    { nom: 'GLIDE', choix: ['OFF', 'ON'], app: 'note.glisse', clic: 'l’allume, l’éteint' },
  ],
  donnees: [
    { cle: 'step, n, l', quoi: 'le pas choisi (1 à 16), sa note, sa durée en pas', quand: 'quand on en change' },
    { cle: 'suivante', quoi: 'la note qui la suit', quand: 'quand le motif change' },
    { cle: 'joue', quoi: 'faux si la chance l’a fait taire cette fois', quand: 'quand son tour vient' },
    { cle: 't', quoi: 'la position dans le motif', quand: 'message position' },
  ],
  repos: { v: [100, 3, 18, 1], step: 13, n: 69, l: 4, suivante: 78, t: secondes(15.55) },
  tourne: { actif: 0, v: [45, 3, 18, 1], t: secondes(8) },
  boucle: 16,
};
const FIL = 37, POTEAU = 80;
// l'oiseau, les pattes en (0, 0) : la tête, le dos, la queue, le ventre, la gorge, le bec
const CORPS = [...bezier([10, -20], [9, -26], [-2, -26], [-1, -17]), ...bezier([-1, -17], [-1, -12], [-8, -12], [-16, -17]), ...bezier([-14, -12], [-10, -8], [-7, -4], [1, -4]), ...bezier([1, -4], [9, -4], [13, -10], [10, -17]), [15, -18], [10, -20]];
/** Le même, en haute définition : la queue s'arrondit, le bec rejoint la joue. */
const CORPS_FIN = [...bezier([10.2, -20], [9, -26], [-2, -26], [-1, -17], 40), ...bezier([-1, -17], [-1, -12.4], [-8.4, -12.4], [-16.4, -17.4], 40), ...bezier([-16.4, -17.4], [-15, -9.4], [-8.4, -4], [1, -4], 40), ...bezier([1, -4], [9, -4], [12.8, -10], [10.6, -16.6], 40), [15.4, -18.2], [10.2, -20]];
const AILE = bezier([-5, -11], [-3, -6], [4, -7], [5, -12]);
const poser = (P, x, y, k = 1) => P.map(([a, b]) => [x + a * k, y + b * k]);

/** Un trait qui se perd : entier à 100, puis un point de moins sur huit à chaque marche, jusqu'à un seul. */
function semer(T, P, n, c) {
  if (c >= 0.995) return T.trait(P, n);
  const reste = Math.max(1, Math.round(c * 7.4));
  if (T.hd) { // des grains à égale distance, à leur vraie place
    let s = 0, i = 0; for (let k = 1; k < P.length; k++) { const [a, b] = P[k - 1], [u, w] = P[k], d = Math.hypot(u - a, w - b); for (; s <= d; s += 1.25) if ([0, 4, 2, 6, 1, 5, 3, 7][i++ % 8] < reste) T.rond(mel(a, u, s / (d || 1)), mel(b, w, s / (d || 1)), 0.12, n); s -= d; } return;
  }
  let i = 0, X = -9, Y = -9;
  for (let k = 1; k < P.length; k++) {
    const [a, b] = P[k - 1], [u, w] = P[k], N = Math.ceil(4 * Math.hypot(u - a, w - b)) || 1;
    for (let j = 0; j <= N; j++) { const x = Math.round(mel(a, u, j / N)), y = Math.round(mel(b, w, j / N)); if (Math.max(Math.abs(x - X), Math.abs(y - Y)) < 1 || (Math.abs(x - X) + Math.abs(y - Y) === 1 && j < N && Math.max(Math.abs(mel(a, u, j / N) - X), Math.abs(mel(b, w, j / N) - Y)) < 0.8)) continue; X = x; Y = y; if ([0, 4, 2, 6, 1, 5, 3, 7][i++ % 8] < reste) T.pt(x, y, n); }
  }
}
function oiseau(T, x, y, n, chance = 1, saut = 0) {
  const Y = y - 1 - saut, corps = poser(T.hd ? CORPS_FIN : CORPS, x, Y), pied = T.hd ? 0.8 : 0;
  T.cacher(corps); semer(T, corps, n, chance); semer(T, poser(AILE, x, Y), n * 0.7, chance); T.pt(x + 5, Y - 19, n);
  for (const a of [-1, 3]) semer(T, [[x + a, Y - (T.hd ? 3.9 : 3)], [x + a, Y - (saut ? 1 : -pied)]], n, chance);
}

export function dessiner(T, { v, actif, step, n, l, suivante, nom, joue = true }, t) {
  const [chance, fois, retard, glisse] = v, libre = actif < 0, c = chance / 100, part = (i, a = 15, b = 6) => (libre || actif === i ? a : b);
  const age = (((pas(t) - (step - 1) - retard / 100) % 16) + 16) % 16, x = POTEAU + grille(retard / 6);
  const monte = suivante - n, haut = monte ? grille(borne(monte > 0 ? 34 - monte * 1.1 : 40 - monte / 4, 24, 42)) : FIL, xs = 116;

  // les fils et le poteau, l'écart entre les deux
  const fil = libre ? 5 : 3, X = POTEAU + (((pas(t) - step + 1 + 8) % 16 + 16) % 16 - 8) * 16;
  T.trait([[0, FIL], [haut > FIL ? xs - 14 : 127, FIL]], (_, x) => mel(fil, 15, Math.max(0, 1 - Math.abs(x - X) / 7) ** 2));
  if (haut !== FIL) T.trait([[xs - 12, haut], [127, haut]], fil);
  T.trait([[POTEAU, FIL], [POTEAU, FIL + 5]], part(2, 12)); T.trait([[POTEAU - 3, FIL + 2], [POTEAU + 3, FIL + 2]], part(2, 12));
  if (retard) T.trait([[POTEAU, FIL], [x, FIL]], part(2));

  // la file, du dernier au premier ; chacun sautille à son tour
  for (let k = fois - 1; k >= 0; k--) {
    const a = age * fois - k, saut = joue && a > 0 && a < 1 ? grille(4 * Math.sin(a * Math.PI)) : 0;
    const g = k ? [0, 9, 7, 5, 4, 3, 3, 2][k] * (libre || actif === 1 ? (actif === 1 ? 1.5 : 1) : 0.6) : libre || actif <= 2 ? 15 : 8;
    oiseau(T, x - k * 9, FIL, g, c, saut);
  }
  // l'oiseau d'après, et le vol qui y mène
  const la = age - l, loin = poser(T.hd ? CORPS_FIN : CORPS, xs, haut - 1 - (la > 0 && la < 1 ? grille(3 * Math.sin(la * Math.PI)) : 0), 0.5); T.cacher(loin); T.trait(loin, part(3, 9, 5)); if (T.hd) T.pt(xs + 2.5, loin[0][1] - -0.4, part(3, 9, 5));
  if (glisse) {
    const vol = bezier([x + 11, 8], [x + 15, -2], [xs - 5, -1], [xs + 2, haut - 16], 40), u = lisse((age - l + 1.6) / 1.6);
    semer(T, vol, part(3, 10), 0.5); if (joue && u > 0 && u < 1) { const [a, b] = vol[Math.round(u * 40)]; if (T.hd) { for (const [q, w, r] of [[1, 0, 2], [0, 1, 2], [0.7, 0.7, 1], [0.7, -0.7, 1]]) T.trait([[a - q * r, b - w * r], [a + q * r, b + w * r]], (z) => 15 * (1 - 0.75 * Math.abs(1 - 2 * z))); } else { T.trait([[a - 1, b], [a + 1, b]], 15); T.pt(a, b - 1, 15); T.pt(a, b + 1, 15); } }
  }

  const qui = `${step} ${nom ?? nomDeNote(n)}`, q = 16 - Math.floor((largeurPetit(qui) + 5) / 2); T.trait(cadre(q, 54, largeurPetit(qui) + 6, 9), 7); petit(T, q + 3, 56, qui, 7);
  petitAuCentre(T, 16, 5, 'CHANCE', grisMot(actif, 0)); finAuCentre(T, 16, 12, String(chance), 3, grisNombre(actif, 0));
  [[1, String(fois)], [2, (retard > 0 ? '+' : '') + retard], [3, FICHE.molettes[3].choix[glisse]]].forEach(([i, m]) => { petitAuCentre(T, 16 + i * 32, 45, FICHE.molettes[i].nom, grisMot(actif, i)); finAuCentre(T, 16 + i * 32, 51, m, 3, grisNombre(actif, i)); });
}

/** La pieuvre cachée : au bout de la file, elle fait comme si elle était la répétition de plus. */
export function cachette(T, { v, step }, t, vie) {
  if (!vie) return; const [, fois, retard] = v, age = (((pas(t) - (step - 1) - retard / 100) % 16) + 16) % 16, a = age * fois - fois, saut = a > 0 && a < 1.4 ? 4 * Math.sin((a / 1.4) * Math.PI) : 0;
  const X = POTEAU + grille(retard / 6) - (fois - 1) * 9 - 24, r = X < 36 ? 2.8 : 3.7;
  T.fenetre(0, 0, 127, FIL - 1); mini(T, Math.max(6, X), FIL - 1 - saut + (1 - vie) * 15, { r, du: 0.35, cache: vie === 1 }); T.fenetre();
}

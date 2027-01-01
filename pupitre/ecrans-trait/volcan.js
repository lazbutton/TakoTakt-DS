// QUAND LE SON SATURE : un volcan. Un peu trop fort, il fume ; vraiment trop fort, il crache à chaque coup, et la lave coule.
import { arc, bezier, borne, mel } from './toile.js';
import { bref, fin, finADroite, petit, petitADroite } from './lettres.js';
import { frappe, pas, secondes } from './musique.js';
import { fluide } from './chat.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'MOMENT · CLIP', figure: 'un volcan',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'trop', quoi: 'ce qui dépasse 0 dB, en dB : la plus forte crête depuis une seconde', quand: '25 fois par seconde tant que ça sature' }, { cle: 'ou', quoi: 'ce qui sature : MASTER, ou le nom de la piste', quand: 'avec lui' }, { cle: 'coup', quoi: 'l’âge de la dernière crête, en pas', quand: 'à chaque crête' }],
  repos: { v: [0, 0, 0, 0], trop: 4, ou: 'BASS', t: secondes(17) }, tourne: { trop: 1, ou: 'MASTER', t: secondes(18) }, boucle: 16,
};
const X = 64, C = 33, L = 7; // le cratère : son milieu, sa hauteur, sa demi-largeur
export function dessiner(T, { trop, ou, coup }, t) {
  const p = pas(t), age = coup ?? frappe(0, t).age, fort = borne((trop - 1.5) / 3.5);
  // la montagne : deux flancs, un bord de cratère, des arêtes
  const flanc = (s, a = 0) => bezier([X + s * (L + a), C + a], [X + s * (17 + a), 48], [X + s * 34, 57], [X + s * 64, 63]);
  T.trait([...bezier([X - L, C], [X - 4, C + 3], [X + 3, C + 2], [X + L, C])], 15);
  for (const s of [-1, 1]) T.trait(flanc(s), 14);
  T.trait(T.hd ? bezier([X - L, C], [X - 4, C - 2], [X + 4, C - 2], [X + L, C]) : [[X - L, C], [X - 3, C - 1], [X + 1, C], [X + L, C]], 6);
  for (const [a, b, c, d] of [[-13, 47, -21, 57], [-6, 54, -9, 62], [14, 50, 24, 60], [22, 52, 30, 58]]) T.trait([[X + a, b], [X + c, d]], 4);
  // la fumée : des bouffées qui montent, s'élargissent et se perdent, la plus jeune devant
  if (!fort) for (let i = 4; i >= 0; i--) {
    const u = (i + (p / 4) % 1) / 5, r = mel(2, 7, u), x = X + 12 * u * u + (((i - Math.floor(p / 4)) % 2 ? 1 : -1) * (1 + 4 * u)), y = C - 3 - u * 26, n = 13 * Math.min(1, u * 9) * (1 - u) ** 0.8;
    const B = arc(x, y, r); T.cacher(B); if (n > 2) T.trait(B, n);
  }
  if (fort > 0) {
    // la gerbe : des jets qui jaillissent au coup, s'arquent et retombent en gouttes
    const H = mel(12, 27, fort), N = 2;
    for (let j = -N; j <= N; j++) {
      const d = j / N, h = H * [1, 0.86, 0.5][Math.abs(j)], dx = d * mel(14, 25, fort), au = (u) => [X + d * 6 + dx * u, C - 2 - 4 * h * u * (1 - u) + [10, 11, 17][Math.abs(j)] * u * u], fin = j ? 1 : 0.5;
      const tete = borne((age + 0.6) / 2.6) * fin, queue = borne((age - 0.8) / 2.6) * fin;
      if (tete > queue) T.trait(Array.from({ length: 25 }, (_, k) => au(mel(queue, tete, k / 24))), (u) => mel(3, 15, u) * (j ? 1 : 1 - queue * 2));
      if (tete > queue) { const [a, b] = au(tete); T.trait([[a, b]], 15 * (j ? 1 : 1 - queue * 2), { e: 1.8 }); }
    }
    // la lave : deux filets, qui battent
    const bat = 0.6 + 0.4 * Math.exp(-age * 0.6), coule = [[X - 2, C + 2], [X - 3, C + 9], [X + 1, C + 14], [X - 2, C + 21], [X + 2, C + 30]], autre = [[X + 4, C + 2], [X + 8, C + 10], [X + 7, C + 15], [X + 13, C + 22]];
    const doux = (P) => (T.hd ? fluide(P) : P); T.trait(doux(coule.slice(0, Math.round(mel(2, 5, fort)))), 15 * bat); if (fort > 0.5) T.trait(doux(autre.slice(0, Math.round(mel(2, 4, fort)))), 13 * bat);
  }
  fin(T, 3, 3, 'CLIP', 4, 15); const n = `+${Math.max(1, Math.round(trop))}`; finADroite(T, 125, 3, n, 4, 15); petitADroite(T, 125, 24, 'DB', 7); petit(T, 4, 24, bref(ou, 36), 8);
}

// QUAND ON ÉTEINT : sous une lampe, elle s'étire jusqu'au cordon et tire. Noir. Ses deux yeux restent un instant, clignent, et
// se ferment. Gravé dans la carte ; la dernière image est noire.
import { arc, borne, lisse, mel } from './toile.js';
import { bras, corps, tete, yeux } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, LAMPE = 86, SOL = 58, CLIC = 7;
export const FICHE = {
  titre: 'À L’EXTINCTION · LAMP', figure: 'elle tire le cordon de la lampe',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [],
  repos: { v: [0, 0, 0, 0], t: secondes(5) }, tourne: { t: secondes(9) }, boucle: 24,
};
export function dessiner(T, _, t) {
  const p = pas(t) % 24, etire = lisse((p - 1) / 2.6), tire = lisse((p - 5.4) / 1.6), bas = 26 + 9 * tire;
  // elle se hausse vers le cordon, puis se laisse peser dessus
  const C = { x: 42 + 7 * etire, y: mel(42, 39, etire) + 5 * tire, r: 11, rot: 0.035 * etire - 0.02 * tire, ey: 1 + 0.08 * etire - 0.16 * tire, ex: 1 - 0.04 * etire + 0.08 * tire };
  if (p < CLIC) {
    // la lampe, sa lumière au sol, son cordon
    T.trait([[LAMPE, 0], [LAMPE, 8]], 8); T.trait([[LAMPE - 5, 8], [LAMPE + 5, 8], [LAMPE + 15, 18], [LAMPE - 15, 18], [LAMPE - 5, 8]], 15); T.trait(arc(LAMPE, 18, 5, 4, 0.25, 0.75), 11);
    for (const c of [-1, 1]) T.trait([[LAMPE + c * 18, 22], [LAMPE + c * 34, 52]], (u) => 7 - 5 * u, { tirets: [2, 3] });
    T.trait(arc(LAMPE, SOL, 40, 4), 6);
    T.trait([[LAMPE - 11, 19], [LAMPE - 11, bas]], 9); T.rond(LAMPE - 11, bas + 1.5, 1.5, 15);
    const main = [mel(C.x + 17, LAMPE - 11.5, etire), mel(46, bas + 2, etire)];
    T.cacher(tete(C)); T.trait(corps(C, bras(C, -1, { sol: SOL }), bras(C, 1, { sol: SOL, main, coude: mel(5, 1, etire) })), 15);
    yeux(T, C, { du: 1.8 * lisse(p) * (1 - tire), dv: 2 * etire * (1 - tire), og: tire > 0.4 && tire < 0.9 ? 0 : 1, od: tire > 0.4 && tire < 0.9 ? 0 : 1 }); return;
  }
  // le filament met un instant à mourir
  const reste = 1 - lisse((p - CLIC) / 1.6); if (reste > 0) T.trait(arc(LAMPE, 18, 5, 4, 0.25, 0.75), 12 * reste);
  if (p < 17) { const D = { ...C, y: 44, rot: 0, ex: 1, ey: 1 }, clos = (p > 11 && p < 11.7) || p > 14.6; yeux(T, D, { og: clos ? 0 : 1, od: clos ? 0 : 1, du: p > 8.6 && p < 9.8 ? -2 : p >= 9.8 && p < 11 ? 2 : 0, n: 15 * (1 - lisse((p - 15.4) / 1.5)) }); }
}

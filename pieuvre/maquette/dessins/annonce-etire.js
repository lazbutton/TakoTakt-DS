// UNE ANNONCE, quand on double un motif : la pieuvre l'étire à deux bras jusqu'à ce qu'il soit deux fois plus long.
import { borne, cadre, grille, lisse, mel } from './toile.js';
import { fin, petitADroite } from './lettres.js';
import { regard, souple, tete } from './poulpe.js';
import { NOTES, pas, secondes } from './musique.js';

const RIEN = { nom: '' }, Y = 27;
export const FICHE = {
  titre: 'MOMENT · DOUBLE', figure: 'la pieuvre étire le motif',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'mesures', quoi: 'la nouvelle longueur du motif, en mesures', quand: 'au début' }, { cle: 'piste', quoi: 'le motif doublé : ses notes', quand: 'au début' }, { cle: 't', quoi: 'l’âge de l’annonce', quand: 'à chaque image' }],
  repos: { v: [0, 0, 0, 0], mesures: 2, piste: 'BASS', t: secondes(8) }, tourne: { mesures: 4, piste: 'CHORDS', t: secondes(3.6) }, boucle: 16,
};
export function dessiner(T, { mesures, piste }, t) {
  const p = pas(t) % 16, u = borne((p - 2.5) / 3), tire = lisse(u) * (1 - lisse((p - 14) / 1.8)), force = p > 2 && p < 6, l = Math.round(mel(28, 59, tire) - 2 * lisse(p / 2) * (p < 2.5)) + (force ? Math.round(Math.sin(p * 14) * 0.6) : 0), a = 64 - l, b = 64 + l;
  // sa tête, qui dépasse en bas, et s'élargit avec l'effort
  const C = { x: 64, y: 72, r: 12, ex: mel(1, 1.22, tire), ey: mel(1.02, 0.9, tire) }; T.trait(T.hd ? souple(tete(C), 5) : tete(C), 15); regard(T, C, force ? 'effort' : tire > 0.5 ? 'ouverts' : 'clos', { dv: tire > 0.9 ? 2.5 : 0 });
  for (const [c, x] of [[-1, a], [1, b]]) T.trait(souple([[64 + c * 17, 70], [64 + c * 22, 58], [mel(64 + c * 26, x, 0.5), 50 - 4 * tire], [x - c * 1, 41], [x + c * 2, Y + 7], [x, Y - 2]]), 15);
  // le motif : ses notes, puis les mêmes encore, qui naissent
  const F = cadre(a, Y, b - a + 1, 12); T.cacher(F); T.trait(F, 11);
  const N = NOTES[piste] ?? NOTES.BASS, bas = Math.min(...N.map((q) => q.n)), h = Math.max(...N.map((q) => q.n)) - bas || 1, L = 2 * l - 6, pas1 = L / mel(16, 32, tire);
  for (const m of [0, 1]) for (const q of N) { const x = Math.round(a + 3 + (q.p + 16 * m) * pas1), e = Math.max(1, grille(q.l * pas1) - 2), y = Y + 9 - grille(((q.n - bas) / h) * 6); if (x + e < b - 1) T.trait([[x, y], [x + e, y]], m ? 15 * tire : 9); }
  fin(T, 2, 2, 'DOUBLE', 4, 15); petitADroite(T, 125, 13, `${mesures} BARS`, 8);
}

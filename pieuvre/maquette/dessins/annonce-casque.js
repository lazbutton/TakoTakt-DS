// UNE ANNONCE, quand on écoute un son avant de le prendre : la pieuvre, de tout près, sous un casque trop grand pour elle.
import { arc, cadre, lisse, mel, TOUR } from './toile.js';
import { bref, finADroite, petitADroite } from './lettres.js';
import { regard, souple, tete } from './poulpe.js';
import { note, pas, secondes } from './musique.js';

const RIEN = { nom: '' }, X = 31;
export const FICHE = {
  titre: 'MOMENT · LISTEN', figure: 'la pieuvre sous un casque trop grand',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'nom', quoi: 'le nom du son qu’on écoute', quand: 'quand il change' }, { cle: 't', quoi: 'la position dans le temps (elle hoche la tête), les notes du son', quand: 'à chaque image' }],
  repos: { v: [0, 0, 0, 0], nom: 'SIFFLEUR', piste: 'MELODY', t: secondes(0.8) }, tourne: { nom: 'CARILLON GRAVE', t: secondes(6.6) }, boucle: 16,
};
export function dessiner(T, { nom, piste }, t) {
  const p = pas(t) % 4, bas = p < 1 ? lisse(p) : 1 - lisse((p - 1) / 2.6), q = note(piste, t), a = 0.012 * Math.sin((pas(t) / 8) * TOUR);
  const C = { x: X, y: 74 + 2.5 * bas, r: 24, rot: a, ey: 1 - 0.02 * bas }; T.trait(T.hd ? souple(tete(C), 5) : tete(C), 15); regard(T, C, 'clos', { dv: -0.6 });
  // le casque : il glisse, un peu en retard sur la tête
  const tard = 3 * (1 - lisse(Math.min(1, Math.abs(p - 1.6) / 1.6))), y = 41 + tard, c = Math.cos(a * 7), s = Math.sin(a * 7), P = ([u, v]) => [X + u * c - v * s, y + u * s + v * c];
  for (const r of [29, 26]) T.trait(arc(0, 0, r, r + 3, 0.755, 1.245).map(P), r > 27 ? 15 : 8);
  for (const e of [-1, 1]) { const F = cadre(e < 0 ? -31 : 23, -8, 9, 21, 3).map(P); T.cacher(F); T.trait(F, 15); const M = [P([e * 22, -5]), P([e * 20, -1]), P([e * 20, 6]), P([e * 22, 10])]; T.trait(T.hd ? souple(M, 12) : M, 8); }
  // le son s'en échappe
  for (let i = 0; i < 2; i++) { const g = 13 * Math.exp(-((q.age * 1.3 - i) ** 2)) * q.f; if (g > 2.5) T.trait(arc(X + 30, y + 2, 5 + i * 4, 5 + i * 4, 0.13, 0.37), g); }
  finADroite(T, 126, 19, 'LISTEN', 3, 15); petitADroite(T, 125, 38, bref(nom, 46), 8);
}

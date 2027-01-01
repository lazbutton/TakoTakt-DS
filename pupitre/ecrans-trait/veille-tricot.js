// LE REPOS, elle tricote : ses huit bras tiennent chacun un fil, un par fût. Chaque rang de l'écharpe est un pas, chaque
// maille un coup du motif qui vient de jouer : c'est la vraie partition de la batterie qui descend, sans fin.
import { TOUR, bezier, grille, lisse, mel } from './toile.js';
import { regard, souple, tete } from './poulpe.js';
import { pas, RYTHME, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'VEILLE', figure: 'la pieuvre tricote le motif de la batterie',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'motif', quoi: 'le motif de la batterie : seize pas pour chacun des huit fûts, la force de chaque coup (0 à 9)', quand: 'quand la veille commence' },
    { cle: 'ou', quoi: 'où elle se met, de −1 à 1 : autre part à chaque fois', quand: 'quand la veille commence' },
  ],
  repos: { v: [0, 0, 0, 0], ou: 0, t: secondes(35) }, tourne: { ou: 0.8, t: secondes(76) }, boucle: 128,
};
const RANG = 5, MAILLE = 6, HAUT = 35;

export function dessiner(T, { ou, motif }, t) {
  const M = motif ?? RYTHME, p = pas(t) % 128, X = grille(64 + ou * 36), r = p / 8, ici = Math.floor(r) % 16, f = r % 1, tire = lisse(Math.min(1, f * 2.5));
  const coup = (d, s) => { const c = M[d][((s % 16) + 16) % 16]; return c === '.' || c === '0' ? 0 : +c / 9; }, x = (d) => X + (d - 3.5) * MAILLE;
  // l'écharpe : le rang qu'elle fait en haut, les autres descendent d'un cran
  for (let k = 0; k < 7; k++) for (let d = 0; d < 8; d++) {
    const s = ici - k, y = grille(HAUT + 1 + (k + tire - 1) * RANG + 2), q = coup(d, s); if (y < HAUT + 2 || y > 66) continue; const X0 = grille(x(d)), n = mel(9, 3, k / 7);
    // en haute définition, un vrai point de jersey : deux brins qui se rejoignent, sur toute la surface
    if (T.hd) { const g = q ? n * mel(0.7, 1.15, q) : 2.4; for (const c of [-1, 1]) T.trait(bezier([X0 + c * 2.3, y - 2.6], [X0 + c * 2.5, y - 0.4], [X0 + c * 0.6, y + 0.4], [X0 + c * 0.25, y + 2]), g); continue; }
    if (q) { T.trait([[X0 - 2, y - 1], [X0, y + 1]], n * mel(0.6, 1, q)); T.trait([[X0, y + 1], [X0 + 2, y - 1]], n * mel(0.6, 1, q)); } else T.pt(X0, y, 3);
  }
  for (const c of [-1, 1]) T.trait([[X + c * 25, HAUT + 2], [X + c * 25, 64]], (u) => mel(5, 3, u));
  // l'aiguille, qui va et vient d'un cran
  const a = grille(Math.sin((p / 8) * TOUR) * 1.4); T.trait([[X - 32 + a, HAUT], [X + 32 + a, HAUT]], 6); for (const c of [-1, 1]) T.rond(X + c * 34 + a, HAUT, 1.4, 7);
  // elle : une main par fil ; celle qui fait une maille la lève
  const leve = (d) => coup(d, ici) * Math.sin(Math.min(1, f * 2.5) * Math.PI) * 5, C = { x: X, y: 21 + 0.4 * Math.sin((p / 16) * TOUR), r: 7.5, rot: 0.012 * Math.sin((p / 32) * TOUR) };
  for (let d = 0; d < 8; d++) { const c = d < 4 ? -1 : 1, q = d < 4 ? d : 7 - d, X0 = x(d), h = HAUT - 1 - leve(d) * 0.8; T.trait(souple([[X + c * 2.1, C.y], [mel(X + c * 2.5, X0, 0.55), C.y + 1.5 + q * 1.6], [X0, Math.min(h - 2, C.y + 6 + q * 1.7)], [X0, h]]), coup(d, ici) ? 11 : 6); }
  T.cacher(tete(C)); T.trait(tete(C), 10); const vu = Array.from({ length: 8 }, (_, d) => d).filter((d) => coup(d, ici)), m = vu.length ? vu.reduce((s, d) => s + d - 3.5, 0) / vu.length : 0, leveLesYeux = p > 100 && p < 112;
  regard(T, C, p > 60 && p < 61.5 || p > 111 && p < 112.5 ? 'clos' : 'ouverts', { du: leveLesYeux ? 0 : m * 0.7, dv: leveLesYeux ? 1.5 : -3, n: 13 });
}

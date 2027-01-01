// UNE SECONDE, quand on garde quelque chose : une luciole dans un bocal, dont le couvercle vient de se poser.
import { arc, bezier, borne, cadre, grille, lisse, mel } from './toile.js';
import { fin, petit } from './lettres.js';
import { secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'GARDÉ', figure: 'une luciole dans un bocal',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'quoi', quoi: 'CAPTURED : ce qu’on vient de jouer ; SAVED : le morceau ; KEPT : le son', quand: 'à chaque fois qu’on garde' }, { cle: 'nom', quoi: 'son nom, court', quand: 'avec lui' }],
  repos: { v: [0, 0, 0, 0], quoi: 'KEPT', nom: 'ACID', t: 0.9 }, tourne: { quoi: 'CAPTURED', nom: '2 BARS', t: 0.32 }, boucle: 16,
};
export function dessiner(T, { quoi, nom }, t) {
  const u = t % secondes(16), pose = lisse(borne((u - 0.15) / 0.3)), x = 10, y = 14, L = 27, H = 46;
  // le verre : des épaules rondes, un fond épais ; le couvercle descend dessus
  T.trait([[x + 5, y], [x + 5, y + 2], ...bezier([x + 5, y + 2], [x + 5, y + 6], [x, y + 5], [x, y + 11]), [x, y + H - 4], ...arc(x + 4, y + H - 4, 4, 4, 0.75, 0.5), [x + L - 5, y + H], ...arc(x + L - 5, y + H - 4, 4, 4, 0.5, 0.25), [x + L - 1, y + 11], ...bezier([x + L - 1, y + 11], [x + L - 1, y + 5], [x + L - 6, y + 6], [x + L - 6, y + 2]), [x + L - 6, y]], 12);
  T.trait([[x + 4, y + 14], [x + 4, y + 22]], 5);
  const c = grille(mel(1, 9, pose)); T.trait(cadre(x + 3, c, L - 6, 5, 1), 13);
  // la luciole : un point et sa lueur, qui bat ; elle va et vient, posée sur la grille
  const lx = grille(x + 14 + 4 * Math.sin(u * 4.1)), ly = grille(y + 27 + 6 * Math.sin(u * 5.3 + 1)), n = 0.5 + 0.5 * Math.sin(u * 9);
  if (T.hd) {
    // de près : un corps, deux ailes qui battent, et huit rayons qui respirent
    const bat = 0.5 + 0.5 * Math.sin(u * 40); T.trait([[lx, ly - 0.5], [lx, ly + 0.8]], 15, { e: 1.7 });
    for (const s of [-1, 1]) T.trait(arc(lx + s * 1.5, ly - 1.1, 0.75, mel(1.1, 1.5, bat), 0, 1, s * mel(0.1, 0.2, bat)), 8);
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a), droit = i % 2 === 0, r0 = droit ? 4 : 4.1, r1 = r0 + (droit ? 0.8 + 1.6 * n : 0.1 + 1.3 * n); T.trait([[lx + c * r0, ly + s * r0], [lx + c * r1, ly + s * r1]], (droit ? 8 : 6) + (droit ? 7 : 5) * n); }
  } else {
  T.pt(lx, ly, 15); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) T.pt(lx + a, ly + b, 9);
  for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) T.trait([[lx + a * 4, ly + b * 4], [lx + a * (n > 0.4 ? 6 : 5), ly + b * (n > 0.4 ? 6 : 5)]], 8 + 7 * n);
  for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { T.pt(lx + a * 3, ly + b * 3, 6 + 6 * n); if (n > 0.6) T.pt(lx + a * 4, ly + b * 4, 8 * n); }
  }
  fin(T, 50, 20, quoi, quoi.length > 6 ? 3 : 4, 15, quoi.length > 6 ? 2 : 3); petit(T, 51, 45, nom, 8);
}

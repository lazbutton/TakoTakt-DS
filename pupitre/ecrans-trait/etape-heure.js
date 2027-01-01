// UNE ÉTAPE, une fois : une heure qu'on joue. Elle entre, un gâteau à bout de bras, sans le quitter des yeux ; une bougie
// pour une heure. La flamme tremble au tempo.
import { arc, bezier, borne, grille, lisse, mel } from './toile.js';
import { fin, petit } from './lettres.js';
import { bras, corps, regard, tete } from './poulpe.js';
import { frappe, pas, secondes } from './musique.js';

const RIEN = { nom: '' }, SOL = 59;
export const FICHE = {
  titre: 'MILESTONE · 1 HOUR', figure: 'elle apporte un gâteau',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'heures', quoi: 'depuis combien d’heures on joue (1 à 9)', quand: 'à chaque heure' }, { cle: 'mesures', quoi: 'les mesures jouées depuis', quand: 'avec elles' }],
  repos: { v: [0, 0, 0, 0], heures: 1, mesures: 2100, t: secondes(17) }, tourne: { heures: 3, mesures: 6300, t: secondes(13) }, boucle: 32,
};
export function dessiner(T, { heures, mesures }, t) {
  const p = pas(t) % 32, vient = lisse(p / 9), marche = 1 - lisse((p - 8) / 1.5), w = Math.sin((p / 2) * Math.PI) * marche, pose = lisse((p - 9) / 2), coup = Math.exp(-frappe(0, t).age * 1.2);
  const x = mel(-34, 18, vient), C = { x, y: 43 - Math.abs(w) * 2 + coup * (1 - marche), r: 11, rot: -0.012 + 0.02 * w, ey: 1 - 0.04 * coup };
  // le gâteau : deux étages, une nappe de crème, une assiette ; il penche quand elle marche
  const gx = marche > 0 ? x + 32 : 50, gy = marche > 0 ? 47 - Math.abs(w) * 1.5 : 47 + grille(coup), a = 0.07 * w, q = ([u, v]) => [gx + u * Math.cos(a) - v * Math.sin(a), gy + u * Math.sin(a) + v * Math.cos(a)];
  const main = (u) => q([u, 2.5]);
  T.trait([[-14, 1], [14, 1]].map(q), 15);
  for (const [l, y0, h] of [[11, 0, 9], [7, -9, 7]]) {
    const B = T.hd ? (l === 11 ? -0.4 : 0.3) : 1;
    T.trait([[-l, y0 - B], [-l, y0 - h], [l, y0 - h], [l, y0 - B]].map(q), 12);
    const n = l === 11 ? 3 : 2; for (let i = 0; i < n; i++) { const u = -l + (2 * l * i) / n, v = u + (2 * l) / n; T.trait(bezier([u, y0 - h + 2], [u + 0.5, y0 - h + 5], [v - 0.5, y0 - h + 5], [v, y0 - h + 2], 8).map(q), 7); }
  }
  // autant de bougies que d'heures
  const N = borne(heures, 1, 5); for (let i = 0; i < N; i++) {
    const u = (i - (N - 1) / 2) * Math.min(4, Math.floor(12 / N)), f = 0.8 * Math.sin(p * 2.6 + i * 2) + 1.6 * w, h = 5.5 + 1.5 * coup;
    T.trait([[u, T.hd ? -16.4 : -17], [u, -21]].map(q), 12); if (N === 1) T.trait([...bezier([u, -23], [u - 3, -25], [u - 1 - f * 0.5, -26 - h * 0.4], [u - f, -23 - h], 8), ...bezier([u - f, -23 - h], [u + 1 - f * 0.5, -26 - h * 0.4], [u + 3, -25], [u, -23], 8)].map(q), 15); else if (T.hd) T.trait([...bezier([u, -22.6], [u - 1.7, -23.6], [u - 0.6 - f * 0.3, -25], [u - f * 0.5, -26.2 - coup], 10), ...bezier([u - f * 0.5, -26.2 - coup], [u + 0.6 - f * 0.3, -25], [u + 1.7, -23.6], [u, -22.6], 10)].map(q), 15); else { const [X, Y] = q([u, -24]); T.pt(X, Y, 15); T.pt(X, Y - 1, 15); T.pt(X, Y - 2, 6 + 7 * coup); }
  }
  T.trait(corps(C, bras(C, -1, { sol: SOL, pied: w * 1.5 }), bras(C, 1, { sol: SOL, pied: w * -1.5, main: main(-4), coude: 3 })), 15);
  regard(T, C, p > 11 && p < 20 ? 'ouverts' : p > 20 && p < 20.8 ? 'clos' : 'ouverts', { du: 2 * (p < 11 || p > 24 ? 1 : 0), dv: p < 11 ? -1 : 0 });
  const k = lisse((p - 9) / 1.5); if (k > 0) { if (heures === 1) fin(T, 66, 17, '1 HOUR', 4, 15 * k); else { fin(T, 68, 13, heures, 5, 15 * k); fin(T, 84, 25, 'HOURS', 2, 15 * k); } }
  const m = lisse((p - 11) / 1.5); if (m > 0) petit(T, 67, 41, `${mesures} BARS`, 8 * m);
}

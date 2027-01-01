// AU REPOS : une graine dans un pot. Elle l'arrose, la plante monte, la fleur s'ouvre plus haut qu'elle ; elle la regarde, les
// pétales tombent un à un, et le cœur lâche une graine dans le pot : tout recommence.
import { arc, bezier, borne, lisse, mel, sur } from './toile.js';
import { pieuvre, souple } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, B = 192;
export const FICHE = {
  titre: 'AU REPOS', figure: 'la pieuvre arrose une fleur',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [{ cle: 'place', quoi: 'où elle s’installe, de −1 à 1, au hasard à chaque arrêt', quand: 'au début' }],
  repos: { v: [0, 0, 0, 0], place: 0, t: secondes(66) }, tourne: { t: secondes(122) }, boucle: B,
};
const cle = (u, K) => { let i = 1; while (i < K.length - 1 && u > K[i][0]) i++; const [a, p] = K[i - 1], [b, q] = K[i]; return mel(p, q, lisse((u - a) / (b - a))); };

export function dessiner(T, { place = 0 }, t) {
  const p = ((pas(t) % B) + B) % B, u = p / B, dx = Math.round(place * 9), X = 92 + dx;
  // le pot ; la tige qui monte et penche ; ses feuilles
  T.trait([[X - 7, 50], [X + 7, 50], [X + 7, 52], [X + 5, 52], [X + 4, 62], [X - 4, 62], [X - 5, 52], [X - 7, 52], [X - 7, 50]], 7);
  const fane = cle(u, [[0.86, 0], [0.97, 1]]), h = cle(u, [[0.08, 0], [0.2, 7], [0.26, 7], [0.42, 22], [0.46, 22], [0.58, 35]]) * (1 - fane), vent = Math.sin(u * 16 * Math.PI) * 1.2;
  const tige = (s) => { const y = s * h; return [X + (3 * Math.sin(y * 0.13) + vent * (y / 35) ** 2) * borne(y / 6), (T.hd ? 49.6 : 49) - y]; }, S = Array.from({ length: 21 }, (_, i) => tige(i / 20)), F = S[20];
  if (h > 1) T.trait(S, 9);
  for (const [y, c, l] of [[6, -1, 9], [14, 1, 8], [21, -1, 6]]) { const g = borne((h - y - 1) / 6) * l; if (g < 1.5) continue; const [a, b] = tige(y / h), e = [a + c * g, b - g * 0.55]; T.trait([...bezier([a, b], [a + c * g * 0.2, b - g * 0.7], [a + c * g * 0.6, b - g * 0.9], e, 10), ...bezier(e, [a + c * g * 0.9, b], [a + c * g * 0.4, b + 0.5], [a, b], 10)], 7); }
  // la fleur : six pétales, qui tombent l'un après l'autre
  const ouvre = cle(u, [[0.54, 0], [0.64, 1]]), coeur = [F[0], F[1] - 1];
  if (ouvre > 0 && fane < 1) {
    for (let k = 0; k < 6; k++) {
      const chute = (u - 0.76 - k * 0.013) / 0.075, a = ((k * 5) % 6) / 6 + 0.04, r = 7 * ouvre; if (chute >= 1) continue;
      const c = sur(...coeur, r * 0.9 + 0.6, a), q = chute > 0 ? chute : 0, x = c[0] + (k % 2 ? 1 : -1) * 15 * q + 3 * Math.sin(q * 9 + k) * q, y = mel(c[1], 62, q ** 1.3);
      if (T.hd) T.cacher(arc(x, y, 1.9 * ouvre + 0.4, 3.2 * ouvre, 0, 1, a + q * (k % 2 ? 0.8 : -0.7))); T.trait(arc(x, y, 1.9 * ouvre + 0.4, 3.2 * ouvre, 0, 1, a + q * (k % 2 ? 0.8 : -0.7)), 12 * (1 - 0.6 * q));
    }
    if (T.hd) T.cacher(arc(...coeur, 1.5)); T.rond(...coeur, T.hd ? 1.7 : 1.4, 12 * (1 - fane));
  }
  const graine = (u - 0.875) / 0.05; if (graine > 0 && graine < 1) T.pt(X, mel(16, 49, graine * graine), 15);
  // elle, son arrosoir ; trois fois elle le penche
  const verse = Math.max(...[0.1, 0.29, 0.47].map((d) => cle(u, [[d - 0.03, 0], [d, 1], [d + 0.09, 1], [d + 0.12, 0]]))), pose = cle(u, [[0.62, 0], [0.67, 1], [0.95, 1], [1, 0]]), admire = cle(u, [[0.6, 0], [0.67, 1], [0.86, 1], [0.92, 0]]);
  const C = { x: 34 + dx + 2 * verse + 5 * admire, y: 45, r: 11, rot: 0.02 * verse + 0.02 * admire }, A = [mel(C.x + 26 + 6 * verse, 67 + dx, pose), mel(mel(48, 38, verse), 58, pose)], ang = 0.1 * verse, c = Math.cos(ang * 2 * Math.PI), s = Math.sin(ang * 2 * Math.PI), M = ([a, b]) => [A[0] + a * c - b * s, A[1] + a * s + b * c];
  const anse = M(T.hd ? [-5.5, 0.5] : [-3, -7]), clin = [0.05, 0.4, 0.7, 0.8, 0.94].some((q) => Math.abs(u - q) < 0.006);
  pieuvre(T, C, { sol: 61, d: { main: pose > 0.3 ? [C.x + 18, mel(A[1] - 6, 48, borne(pose * 1.5 - 0.5))] : anse, coude: 4 }, humeur: clin ? 'clos' : 'ouverts', du: 1.6, dv: mel(-1.2, 2.4, borne(h / 34)) * (1 - fane * 0.6), n: 11 });
  // l'arrosoir passe devant son bras ; l'eau, en gouttes
  const boite = [[-5, -4], [4, -4], [4, 4], [-5, 4], [-5, -4]].map(M); T.cacher(boite); T.trait(boite, 8); T.trait([[4, 2], [11, -5]].map(M), 8); T.trait([[9.5, -7], [13, -3.5]].map(M), 8);
  T.trait(souple([[-4, -4], [-4, -8], [2, -8], [3, -4]]).map(M), 8);
  if (verse > 0.85) { const J = M([12, -5]); for (let k = 0; k < 5; k++) { const q = (p * 0.5 + k / 5) % 1, x = J[0] + 1 + [0, 2, 1, 3, 0][k] + q * 6, y = J[1] + 1 + (q * 0.4 + q * q * 0.6) * (46 - J[1]); if (T.hd) T.trait([[x - 0.2, y - 0.4], [x + 0.2, y + 0.9]], 10 * (1 - 0.3 * q), { e: 1.15 }); else { T.pt(x, y, 11); T.pt(x, y + 1, 8); } } }
}

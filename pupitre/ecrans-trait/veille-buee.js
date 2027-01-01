// LE REPOS : elle souffle sur la vitre, dessine du bout du bras un triangle de lecture dans la buée, tape dessus et nous
// regarde. On joue ?
import { borne, hasard, lisse, mel } from './toile.js';
import { pieuvre } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, X = 31, CX = 88, CY = 30;
export const FICHE = {
  titre: 'VEILLE', figure: 'la pieuvre dessine la lecture dans la buée', molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [],
  repos: { v: [0, 0, 0, 0], t: secondes(27) }, tourne: { t: secondes(15) }, boucle: 72,
};
const S = [[CX - 9, CY - 14], [CX + 14, CY], [CX - 9, CY + 14], [CX - 9, CY - 14]], LONG = S.slice(1).map(([x, y], i) => Math.hypot(x - S[i][0], y - S[i][1])), TOUT = LONG.reduce((a, b) => a + b, 0);
/** Le triangle jusqu'à la part `k` de son tour, et le bout du doigt. */
function jusque(k) { let d = k * TOUT; const P = [S[0]]; for (let i = 0; i < 3; i++) { const u = Math.min(1, d / LONG[i]); P.push([mel(S[i][0], S[i + 1][0], u), mel(S[i][1], S[i + 1][1], u)]); if (u < 1) break; d -= LONG[i]; } return P; }
/** Les grains de buée : leur place, leur distance au milieu (0 à 1), leur taille. */
const GRAINS = Array.from({ length: 420 }, (_, i) => { const a = hasard(i, 1) * 2 * Math.PI, q = Math.sqrt(hasard(i, 2)); return [CX + 1 + Math.cos(a) * q * 36, CY + 1 + Math.sin(a) * q * 27, q, 0.6 + 0.9 * hasard(i, 3)]; });
const loin = (x, y, P) => { let m = 99; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], u = P[i][0] - a, v = P[i][1] - b, k = borne(((x - a) * u + (y - b) * v) / (u * u + v * v || 1)); m = Math.min(m, Math.hypot(x - a - u * k, y - b - v * k)); } return m; };
export function dessiner(T, _, t) {
  const p = pas(t) % 72, souffle = lisse(p / 2.5) * (1 - lisse((p - 6) / 2)), buee = lisse((p - 2.5) / 4) * (1 - lisse((p - 52) / 9)), k = lisse((p - 10) / 12), trace = p > 10 ? jusque(k) : null, reste = 1 - lisse((p - 54) / 9);
  if (buee > 0) for (const [x, y, q, e] of GRAINS) { if (q > lisse((p - 2.5) / 4) + 0.1 || (trace && loin(x, y, trace) < 2.6)) continue; const g = 5.5 * buee * (1 - q * 0.45); if (T.hd) T.trait([[x, y]], g, { e }); else T.pt(x, y, g); }
  const tape = [24.5, 26].reduce((m, c) => Math.max(m, 1 - Math.abs(p - c) / 0.6), 0), appel = p > 24.5 ? 0.5 + 0.5 * Math.cos((p - 24.5) * Math.PI * 0.25) : 0;
  if (trace && reste > 0) T.trait(trace, mel(11, 15, appel) * reste);
  // du doigt : il va au triangle, le suit, tape au milieu, puis montre
  const main0 = [X + 18, 57], doigt = trace ? trace[trace.length - 1] : S[0], vise = p < 10 ? S[0] : p < 22 ? doigt : [CX - 4 + 2 * tape, CY + 1], va = lisse((p - 8) / 2) * (1 - lisse((p - 29) / 3)), q = p >= 22 ? lisse((p - 22) / 1.6) : 1, but = [mel(doigt[0], vise[0], q), mel(doigt[1], vise[1], q)];
  const d = va > 0.02 ? { main: [mel(main0[0], but[0], va), mel(main0[1], but[1], va)], coude: 9 } : {};
  const nous = p > 26.6 && !(p > 34 && p < 37) && !(p > 44 && p < 47), clin = [30, 40, 49, 64].some((c) => Math.abs(p - c) < 0.4), regarde = p < 7 || (p > 7 && !nous && p < 47);
  const C = { x: X + 1.5 * souffle, y: 43, r: 11.5 * (1 + 0.05 * souffle), rot: 0.03 * souffle + (nous && p < 52 ? -0.012 : 0), ex: 1 + 0.05 * souffle };
  pieuvre(T, C, { sol: 58, d, humeur: souffle > 0.4 ? 'effort' : clin ? 'clos' : 'ouverts', du: regarde ? mel(1.2, 2.2, lisse(va)) : 0, dv: regarde ? borne((36 - but[1]) / 12, -1, 1.2) * va : 0, n: 11 });
  T.trait([[X - 24, 60], [X + 24, 60]], 4);
}

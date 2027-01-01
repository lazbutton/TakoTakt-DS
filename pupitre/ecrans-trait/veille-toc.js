// LE REPOS : elle toque. Trois petits coups à la vitre ; elle attend, vient voir de tout près s'il y a quelqu'un, nous
// trouve, recule et nous fait signe.
import { arc, borne, lisse, mel } from './toile.js';
import { pieuvre } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, COUPS = [9, 10.5, 12];
export const FICHE = {
  titre: 'VEILLE', figure: 'la pieuvre toque à la vitre', molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'ou', quoi: 'où elle se met, de −1 à 1 : autre part à chaque fois', quand: 'quand la veille commence' }],
  repos: { v: [0, 0, 0, 0], ou: -0.2, t: secondes(10.6) }, tourne: { ou: 0.5, t: secondes(29) }, boucle: 72,
};
const cle = (p, K) => { let i = 0; while (i + 1 < K.length && K[i + 1][0] <= p) i++; const [a, x] = K[i], [b, y] = K[i + 1] ?? [a + 1, x]; return mel(x, y, lisse((p - a) / (b - a))); };
export function dessiner(T, { ou }, t) {
  const p = pas(t) % 72, X = 58 + ou * 26, pres = cle(p, [[0, 0], [20, 0], [25, 1], [37, 1], [42, 0], [72, 0]]);
  const leve = cle(p, [[0, 0], [5, 0], [8, 1], [13.5, 1], [16, 0], [72, 0]]), signe = cle(p, [[0, 0], [43, 0], [46, 1], [58, 1], [61, 0], [72, 0]]);
  const coup = COUPS.reduce((m, c) => Math.max(m, 1 - Math.abs(p - c) / 0.55), 0), r = mel(11.5, 44, pres);
  const C = { x: mel(X, 64, pres), y: mel(42.5, 86, pres) + (p > 61 ? 0.4 * Math.sin(p * 0.8) : 0), r, rot: cle(p, [[0, 0], [16, 0], [18, 0.03], [20, 0], [26, 0], [28, -0.012], [31, 0.012], [34, 0], [43, 0], [46, -0.02], [61, 0], [72, 0]]) };
  // la main sur la vitre : elle vient vers nous à chaque coup ; plus tard, elle fait signe
  const vague = Math.sin((p - 46) * Math.PI * 0.5) * 6, m = Math.max(leve, signe), repos = [C.x + 18, 57], la = signe > leve ? [C.x + 23 + vague, 13] : [C.x + 26 + 2.5 * coup, 25 + 1.5 * coup];
  const d = m > 0.02 ? { main: [mel(repos[0], la[0], m), mel(repos[1], la[1], m)], coude: 6 } : {};
  const du = cle(p, [[0, 0], [1, 0], [2, -1.8], [3.5, -1.8], [4.5, 1.8], [8, 1.8], [13, 1], [15, 0], [26, 0], [27, -2.6], [29, -2.6], [30.5, 2.6], [32.5, 2.6], [33.5, 0], [72, 0]]);
  const clin = [17.5, 34.6, 35.8, 65].some((c) => Math.abs(p - c) < 0.35), n = 11;
  pieuvre(T, C, { sol: mel(58, 130, pres), d, humeur: clin ? 'clos' : signe > 0.5 ? 'rire' : 'ouverts', du, dv: pres * -0.5, n });
  for (const c of COUPS) { const a = p - c; if (a > 0 && a < 3) for (const q of [0, 1]) { const R = 4 + a * 3 + q * 3.5, g = 11 * (1 - a / 3) - q * 3; if (g > 1) for (const z of [0.02, 0.27]) T.trait(arc(X + 28, 24, R, R, z, z + 0.2), g); } }
  const sol = 1 - borne(pres * 3); if (sol > 0) T.trait([[X - 26, 60], [X + 26, 60]], 4 * sol);
}

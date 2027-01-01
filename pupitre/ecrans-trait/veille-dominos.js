// AU REPOS : elle pose ses dominos un à un, prend du recul, en pousse un du bout du bras. Tous tombent, sauf le premier, qui
// vacille et reste debout. Elle le regarde. Elle nous regarde. Et elle tend le bras, très loin, jusqu'à lui.
import { lisse, mel } from './toile.js';
import { bras, corps, onde, regard, souple, tete } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, B = 224, N = 10;
export const FICHE = {
  titre: 'AU REPOS', figure: 'la pieuvre et ses dominos',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [{ cle: 'place', quoi: 'à quelle hauteur est le sol, de −1 à 1, au hasard à chaque arrêt', quand: 'au début' }],
  repos: { v: [0, 0, 0, 0], place: 0, t: secondes(119.5) }, tourne: { t: secondes(170) }, boucle: B,
};
const cle = (u, K) => { let i = 1; while (i < K.length - 1 && u > K[i][0]) i++; const [a, p] = K[i - 1], [b, q] = K[i]; return mel(p, q, lisse((u - a) / (b - a))); };
const POSE = (i) => 10 + i * 8, LA = (i) => 14 + i * 8, DEGRE = Math.PI / 180;

export function dessiner(T, { place = 0 }, t) {
  const p = ((pas(t) % B) + B) % B, SOL = 58 - Math.round((place + 1) * 5);
  T.trait([[0, SOL], [127, SOL]], 4);
  // où elle est : un pas de côté par domino, puis du recul, puis dehors
  let x = p < 10 ? mel(-14, LA(0) + 14, lisse(p / 10)) : 0; if (p >= 10 && p < 90) { const i = Math.floor((p - 10) / 8), s = (p - 10) % 8; x = LA(i) + 14 + (i < N - 1 ? 8 * lisse((s - 5) / 3) : 0); } if (p >= 90) x = cle(p, [[90, LA(9) + 14], [97, 110], [204, 110], [217, 146]]);
  const marche = p < 10 || (p > 10 && p < 82 && (p - 10) % 8 > 5) || (p > 90 && p < 97) || p > 204, saute = p > 180 && p < 192 ? Math.abs(Math.sin(((p - 180) / 6) * Math.PI)) * 3 : 0;
  // les dominos : ils tombent vers la gauche, chacun sur le suivant ; le premier vacille
  const balai = cle(p, [[195, 2], [215, 150]]);
  for (let i = 0; i < N; i++) {
    const s = p - POSE(i); if (s < 0.5) continue; const bas = SOL - (s < 4 ? mel(7, 0, lisse((s - 0.5) / 3)) : 0);
    let a = 0; if (i) a = cle(p, [[112 + (9 - i) * 1.5, 0], [115 + (9 - i) * 1.5, Math.min(72, 33 + (i - 1) * 6)], [174 + i * 0.9, Math.min(72, 33 + (i - 1) * 6)], [177 + i * 0.9, 82]]);
    else a = p > 173 ? cle(p, [[173, 0], [177, 86]]) : p > 126 && p < 142 ? 11 * Math.sin((p - 126) * 1.5) * Math.exp(-(p - 126) * 0.2) : 0;
    const X = p > 195 ? Math.max(LA(i), balai + 3 + (i % 3)) : LA(i), c = Math.cos(a * DEGRE), z = Math.sin(a * DEGRE), D = [[0, 0], [2, 0], [2, -11], [0, -11], [0, 0]].map(([u, v]) => [X + u * c + v * z, Math.min(SOL - 1, bas - 1 - u * z * 1 + v * c)]);
    T.cacher(D); T.trait(D, 8);
  }
  // ses bras : l'un pose, pousse, puis s'allonge jusqu'au premier, et balaie tout en partant
  const C = { x, y: SOL - 9 - saute, r: 6.4, rot: marche ? 0.02 * Math.sin(p * Math.PI / 1.5) : cle(p, [[96, 0], [99, 0.025], [106, 0.025], [109, 0], [130, 0], [136, -0.03], [150, -0.03], [153, 0]]) }, i = Math.floor((p - 10) / 8), s = (p - 10) % 8;
  let main; if (p >= 10 && p < 90) { const q = s < 4.5 ? lisse(s / 1) : 1 - lisse((s - 4.5) / 2); main = [mel(x - 9, LA(i) + 3, q), mel(SOL - 6, SOL - 12 - (s < 4 ? mel(7, 0, lisse((s - 0.5) / 3)) : 0), q)]; }
  else { const pousse = cle(p, [[107, 0], [111, 1], [114, 1], [119, 0]]); main = [mel(x - 9, LA(9) + 3, pousse), mel(SOL - 5, SOL - 10, pousse)]; }
  const loin = p > 154 && p < 217 ? cle(p, [[154, 0], [170, 0.985], [172, 0.97], [173.5, 1], [179, 1], [180, 1]]) : 0, doigt = p > 195 ? [Math.min(balai, x - 8), SOL - 2] : [mel(x - 9, LA(0) + 3, loin), mel(SOL - 5, mel(SOL - 11, SOL - 2, cle(p, [[182, 0], [194, 1]])), loin)];
  if (p > 194) doigt[0] = Math.min(x - 8, mel(LA(0) + 3, balai, lisse((p - 194) / 3)));
  const k = C.r / 11, g = loin > 0.02 && T.hd ? [...onde([[x - 3 * k, C.y], [x - 6 * k, SOL - 1], [x - 10 * k, C.y + 5 * k]], 14), ...souple([[x - 10 * k, C.y + 5 * k], [mel(x - 9.5, doigt[0], 0.04), SOL - 6.5 - Math.min(4, (x - doigt[0]) * 0.03)], [mel(x - 9, doigt[0], 0.25), SOL - 6 - Math.min(26, (x - doigt[0]) * 0.24)], [mel(x - 9, doigt[0], 0.7), SOL - 8 - Math.min(22, (x - doigt[0]) * 0.2)], doigt], 24).slice(1)] : loin > 0.02 ? [...bras(C, -1, { sol: SOL - 1, main: [x - 8, SOL - 5], coude: 1 }).slice(0, -8), ...souple([[x - 8.4, SOL - 7], [mel(x - 9, doigt[0], 0.25), SOL - 6 - Math.min(26, (x - doigt[0]) * 0.24)], [mel(x - 9, doigt[0], 0.7), SOL - 8 - Math.min(22, (x - doigt[0]) * 0.2)], doigt], 14)] : bras(C, -1, { sol: SOL - 1, main, coude: 2 });
  T.cacher(tete(C)); T.trait(corps(C, g, bras(C, 1, { sol: SOL - 1 })), 12);
  const clin = [6, 38, 70, 101, 143, 147, 188, 200].some((q) => Math.abs(p - q) < 0.6), du = cle(p, [[0, 1], [10, -1.6], [97, -1.6], [99, 0], [106, 0], [109, -2], [148, -2], [150, 0], [153, 0], [156, -2], [181, -2], [184, 0], [193, 0], [196, -1], [204, 1.6], [224, 1]]);
  regard(T, C, clin ? 'clos' : 'ouverts', { du, dv: p > 10 && p < 90 ? -1.2 : 0 });
}

// UNE SECONDE OU DEUX, quand un morceau arrive de la DS par le Wi-Fi : un pigeon voyageur. Il entre en battant des ailes,
// la lettre au bec, se pose, la laisse à ses pieds, et repart. Dans la lettre, le nom du morceau.
import { arc, bezier, borne, grille, lisse, mel, TOUR } from './toile.js';
import { fin, largeurPetit, petit } from './lettres.js';
import { pas, secondes } from './musique.js';
import { bordLisse, os, pointe, souder } from './chat.js';

const RIEN = { nom: '' }, BOUCLE = 40;
export const FICHE = {
  titre: 'MOMENT · FROM DS', figure: 'un pigeon voyageur',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'nom', quoi: 'le nom du morceau reçu', quand: 'quand il arrive' }, { cle: 'depuis', quoi: 'l’instant où il est arrivé, en secondes', quand: 'avec lui' }],
  repos: { v: [0, 0, 0, 0], nom: 'MOON', t: secondes(16.4) }, tourne: { nom: 'RED BLUE', t: secondes(4) }, boucle: BOUCLE,
};
const SOL = 58, POSE = 98, LETTRE = [60, SOL - 12, 19, 12];

/** Le contour d'une forme, donnée par sa distance ; elle cache ce qui est derrière. */
function contour(T, f, x0, y0, x1, y1, n) {
  if (T.hd) { bordLisse(T, f, n, [x0, y0, x1, y1], 1.1); return; }
  for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(63, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(127, x1); x++) {
    const d = f(x, y); if (d >= 1.1) { x += Math.max(0, Math.floor(d - 2)); continue; }
    const i = y * 128 + x, c = borne(1.1 - Math.abs(d)); if (d < 0.5) T.p[i] *= borne(0.5 + d); if (c) T.p[i] = Math.max(T.p[i], n * c ** 0.8);
  }
}
function lettre(T, x, y, n) {
  const [, , l, h] = LETTRE, X = x + l - 1, Y = y + h - 1, R = [[x, y], [X, y], [X, Y], [x, Y], [x, y]];
  T.cacher(R); T.trait(R, n); T.trait([[x + 1, y + 1], [x + (l - 1) / 2, y + 6], [X - 1, y + 1]], n * 0.8);
}
/** Le pigeon, tourné vers la gauche, sa poitrine en (x, y). `vol` : 0 posé, 1 en l'air ; `aile` : de −1 (en bas) à 1 (en haut) ; `salue` : la tête descend. */
function pigeon(T, x, y, vol, aile, salue, n = 15) {
  const m = (a, b) => mel(a, b, vol), queue = [x + m(17, 20), y + m(9, 2), 2.4], bout = [x + m(25, 30), y + m(14, 3), 1.7];
  const tete = [x + mel(m(-3.5, -11), -13, salue), y + mel(m(-14, -5), 3, salue), 4.5], bec = [tete[0] - 4, tete[1] + 1 + salue];
  const battue = (k) => { const h = -aile * 25, b = [x + 13 + 4 * Math.abs(aile), y - 3 + h]; return [...bezier([x, y - 3], [x - 3, y - 3 + h * 0.5], [x + 3, y - 3 + h * 0.85], b), ...bezier(b, [x + 15, y - 1 + h * 0.6], [x + 20, y + h * 0.35], [x + 16, y + 1])]; };
  // l'aile de derrière, puis les pattes, puis le corps
  if (vol > 0.4) { const A = battue(1).map(([a, b]) => [a - 4, b + 1]); T.cacher(A); T.trait(A, n * 0.45); }
  if (vol < 0.6) for (const a of [1, 6]) { T.trait([[grille(x) + a, y + 6], [grille(x) + a, SOL - 1]], 11 * (1 - vol)); if (!vol) T.trait([[grille(x) + a - 2, SOL - 1], [grille(x) + a + 1, SOL - 1]], 11); }
  const corps = (a, b) => souder(souder(souder(os(a, b, [x, y, 8], [x + 8, y + m(2, 0), 7]), os(a, b, [x + 8, y + m(3, 0), 5.5], queue), 6), os(a, b, queue, bout), 2), os(a, b, [x - 1, y - 3, 5.5], [tete[0], tete[1], tete[2]]), 6);
  const B = [[bec[0] + 2, bec[1] - 1.6], ...bezier([bec[0] + 1.4, bec[1] - 1.8], [bec[0], bec[1] - 1.6], [bec[0] - 2.4, bec[1] - 0.4], [bec[0] - 4, bec[1] + 1], 8), ...bezier([bec[0] - 4, bec[1] + 1], [bec[0] - 2.4, bec[1] + 1.4], [bec[0] - 1, bec[1] + 1.6], [bec[0] + 1.4, bec[1] + 1.9], 8), [bec[0] + 2, bec[1] + 1.6]];
  if (T.hd) { T.cacher(B); T.trait(B, n); contour(T, corps, x - 23, y - 22, x + 35, y + 20, n); T.trait([[tete[0] - 1.4, tete[1] - 0.8]], n, { e: 1.5 }); }
  else contour(T, (a, b) => Math.min(corps(a, b), pointe(a, b, [[bec[0] + 1, bec[1] - 2], [bec[0] - 4, bec[1] + 1], [bec[0] + 1, bec[1] + 1.5]])), x - 23, y - 22, x + 35, y + 20, n);
  if (!T.hd) T.pt(tete[0] - 1.4, tete[1] - 0.8, n);
  if (vol > 0.4) { const A = battue(0); T.cacher(A); T.trait(A, n); }
  else { // l'aile pliée, ses deux barres
    T.trait(bezier([x + 2, y - 4], [x + 2, y + 6], [x + 12, y + 7], [x + 21, y + 9]), 9);
    T.trait([[x + 9, y - 1], [x + 7.5, y + 3]], 7); T.trait([[x + 13, y + 1], [x + 11.5, y + 5]], 7);
  }
  return bec;
}

/** L'aile, haute puis basse, une fois par croche ; elle ne s'attarde pas à plat. */
const battre = (p) => { const c = Math.cos((p / 2) * TOUR); return Math.sign(c) * Math.sqrt(Math.abs(c)) * (c > 0 ? 1 : 0.7); };
export function dessiner(T, { nom, depuis = 0 }, t) {
  const p = (((pas(t - depuis)) % BOUCLE) + BOUCLE) % BOUCLE, vient = borne(p / 7), part = borne((p - 32) / 7), Y0 = SOL - 14;
  T.trait([[50, SOL + 1], [127, SOL + 1]], 5);
  // il vient d'en haut à droite, freine, se pose ; à la fin il s'envole tout droit
  const k = 1 - (1 - vient) ** 2, x = part ? mel(POSE, 112, part) : mel(150, POSE, k), y = part ? mel(Y0, -40, part ** 1.3) : mel(4, Y0, lisse(k) ** 1.5), vol = part ? borne(part * 5) : 1 - lisse((p - 6) / 1.5);
  const salue = lisse((p - 9) / 1.5) * (1 - lisse((p - 11.5) / 1.5)), porte = p < 11, coup = Math.max(0, 1 - ((p % 4) / 1.6)) * (p > 14 && !part ? 1 : 0);
  if (!porte) lettre(T, LETTRE[0], LETTRE[1], 15);
  const [bx, by] = pigeon(T, x - coup * 1.2, y, vol, battre(p), salue);
  if (porte) lettre(T, grille(mel(bx - 21, LETTRE[0], lisse((p - 9) / 1.6))), grille(mel(by, LETTRE[1], lisse((p - 9) / 1.6))), 15);
  fin(T, 3, 6, 'FROM DS', 3, 15); let s = nom; while (largeurPetit(s) > 60) s = s.slice(0, -1); petit(T, 4, 26, s.trim(), 8);
}

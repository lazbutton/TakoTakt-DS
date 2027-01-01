// LE LIVE EN IMAGES : une aurore boréale. Le spectre du morceau, du grave à gauche à l'aigu à droite, pend dans le ciel en
// rideaux de rayons : chaque bande allonge les siens. Le kick dresse le bord gauche, les charleys font frémir le droit, les
// notes montent entre les deux. Le lac en dessous n'en garde que le reflet.
import { borne, hasard, lisse, mel, TOUR } from './toile.js';
import { NOTES, pas, RYTHME, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' }, BANDES = 32, SOL = 53;
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'une aurore boréale',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'spectre', quoi: 'le spectre de la sortie en trente-deux bandes, de 40 Hz à 16 kHz, en octaves égales, chacune de 0 à 1 (la démonstration le calcule d’après les notes et les coups)', quand: '25 fois par seconde' },
    { cle: 't', quoi: 'la position du morceau : les rideaux dérivent avec elle', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], scenes: ['BREAK', 'DROP'], t: secondes(8.6) },
  tourne: { t: secondes(24.5) },
  boucle: 32,
};
// la démonstration : une mesure par scène, et ce qui y joue
const mod = (a, b) => ((a % b) + b) % b;
const joue = (scenes, i) => scenes.map((s) => SCENES.find((q) => q.nom === s).jouent[i]);
/** Le spectre : une bosse par coup et par note (la bande où elle est, sa largeur, sa force, ce qu'elle met à retomber). */
const FUT = [[1.5, 2.6, 1, 0.5], [16, 5, 0.6, 0.7], [29, 2.2, 0.75, 1], [27.5, 3, 0.8, 0.4], [18, 4, 0.55, 0.7], [6, 2.4, 0.7, 0.6], [22, 1.8, 0.6, 0.9], [25, 2, 0.45, 0.7]];
export function spectre(scenes, t) {
  const S = new Float32Array(BANDES), p = pas(t), N = scenes.length * 16;
  const bosse = (c, l, f) => { for (let k = Math.max(0, Math.floor(c - 2.5 * l)); k <= Math.min(BANDES - 1, c + 2.5 * l); k++) S[k] = Math.max(S[k], f * Math.exp(-(((k - c) / l) ** 2))) + 0.25 * Math.min(S[k], f * Math.exp(-(((k - c) / l) ** 2))); };
  joue(scenes, 4).forEach((oui, m) => oui && RYTHME.forEach((r, f) => [...r].forEach((c, s) => { if (c === '.') return; const a = mod(p - s - m * 16, N), [b, l, q, d] = FUT[f]; if (a < 9) bosse(b, l, q * (0.5 + c / 18) * lisse(a / 0.45) * Math.exp(-a * d)); })));
  Object.keys(NOTES).forEach((nom, i) => joue(scenes, i).forEach((oui, m) => oui && NOTES[nom].forEach((n) => { const a = mod(p - n.p - m * 16, N), e = lisse(a / 0.7) * (a < n.l ? 1 - (0.25 * a) / n.l : 0.75 * Math.exp((n.l - a) * 0.45)); if (e > 0.03) [[0, 0.72], [5, 0.4], [9, 0.25]].forEach(([h, k]) => bosse(4 + (n.n - 40) * 0.36 + h, 1.5, n.f * e * k)); })));
  return S;
}

export function dessiner(T, { scenes, bandes }, t) {
  const S = bandes ?? spectre(scenes, t), u = pas(t) / 32, onde = (k, n, d) => Math.sin((k * n + u + d) * TOUR);
  const en = (x) => { const k = borne((x / 127) * (BANDES - 1), 0, BANDES - 1.001), i = Math.floor(k); return borne(mel(S[i], S[i + 1], k - i), 0, 1.15); };
  // les étoiles, puis deux rideaux, le lointain et le proche : un ourlet, et ses rayons, tous sur les mêmes colonnes
  for (const [i, x, y] of [[0, 9, 7], [1, 33, 4], [2, 58, 10], [3, 79, 5], [4, 97, 12], [5, 118, 6]]) T.pt(x, y, 4 + 7 * en(127) * hasard(i, 2) + 3 * Math.max(0, onde(0, 0, hasard(i, 1))));
  if (T.hd) for (let i = 0; i < 22; i++) T.trait([[hasard(i, 21) * 127, hasard(i, 22) * 26]], 2.5 + 3 * hasard(i, 23) + 5 * en(127) * hasard(i, 24) ** 2, { e: 0.7 }); // en haute définition, le ciel a plus d'étoiles
  for (const [i, bas, long, n, d, A] of [[0, 20, 18, 1, 0.55, 5], [1, 41, 40, 1, 0, 13]]) {
    // l'ourlet se replie sur lui-même : une même colonne peut le croiser trois fois
    const P = []; for (let k = -14; k <= 142; k++) { const q = k / 127; P.push([k + A * onde(q, 2 * n + 1, d * 2), bas + (4 + 2 * i) * onde(q, n, d) + [1.4, T.hd ? 5.7 : 5][i] * onde(q, 2 * n + 1, d * 2)]); }
    { const g = (k, x) => [2.5, 5][i] + [6, 11][i] * en(x); T.trait(P, T.hd ? (k, x) => Math.round(g(k, x) / 1.5) * 1.5 : g); }
    for (let k = 1; k < P.length; k++) {
      const [x0, y0] = P[k - 1], [x1, y1] = P[k];
      if (T.hd) { // des rayons plus serrés, chacun en quelques dégradés
        const e0 = [3, 2][i], a = Math.min(x0, x1), b = Math.max(x0, x1); for (let x = Math.ceil(a / e0) * e0; x < b; x += e0) { if (x < -1 || x > 128) continue; const y = mel(y0, y1, (x - x0) / (x1 - x0)), e = en(borne(x, 0, 127)), h = 2 + long * e * mel(0.86, 1.1, hasard(x, i)), g = [1.5, 3][i] + [7, 13][i] * e, m = e < 0.12 ? 1 : e < 0.4 ? 2 : [2, 4][i]; T.trait([[x, y], [x, y - h]], (k) => g * (Math.ceil((1 - k) ** 1.1 * m) / m), { e: 0.75 }); }
        continue;
      }
      for (let x = Math.ceil(Math.min(x0, x1)); x < Math.max(x0, x1); x++) {
        if (x % 3 !== 1 || x < 0 || x > 127) continue;
        const y = mel(y0, y1, (x - x0) / (x1 - x0)), e = en(x), h = 2 + long * e, g = [1.5, 3][i] + [7, 13][i] * e; T.trait([[x, y], [x, y - h]], (k) => g * (1 - k) ** 1.1);
      }
    }
  }
  // l'horizon, trois sapins, et le reflet
  T.trait(T.hd ? [[-1, SOL], [128, SOL]] : [[0, SOL], [127, SOL]], 6);
  if (T.hd) for (const [x, h] of [[93.5, 4.6], [98, 7], [106, 11], [113.5, 8], [119, 5]]) { // des sapins aux branches qui tombent
    const l = h * 0.3, S = [[x, SOL - h], [x - l * 1.15, SOL - 0.6], [x + l * 1.15, SOL - 0.6]]; T.cacher(S); T.trait([[x, SOL - h], [x, SOL]], 8); const n = Math.round(h / 1.5); for (let j = 1; j <= n; j++) { const y = SOL - h + (h - 1.4) * (j / n), w = l * (0.18 + 0.9 * (j / n)); T.trait([[x - w, y + 0.7], [x, y - 0.5], [x + w, y + 0.7]], 9, { e: 0.8 }); }
  } else
  for (const [x, h] of [[98, 6], [106, 10], [114, 7]]) { T.cacher([[x - 3, SOL - 1], [x - 2, SOL - h], [x + 2, SOL - h], [x + 3, SOL - 1]]); T.trait([[x, SOL - h], [x, SOL - 1]], 9); for (let y = SOL - h + 2, l = 1; y < SOL - 1; y += 2, l = Math.min(3, l + 1)) T.trait([[x - l, y], [x + l, y]], 9); }
  for (let x = 1; x < 128; x += 3) { const e = en(x), h = 9 * e; if (h > 1) T.trait([[x, SOL + 2], [x, SOL + 2 + h]], T.hd ? (k) => (2 + 6 * e) * (Math.ceil((1 - k) * 2) / 2) : (k) => (2 + 6 * e) * (1 - k)); }
}

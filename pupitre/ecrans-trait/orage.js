// LE LIVE EN IMAGES : un orage sur la mer. La basse est la houle, la caisse l'éclair, les charleys la pluie. Le kick est la
// vague qui se brise sur le rocher, à gauche. Les accords gonflent les nuages ; l'arpège scintille sur l'eau ; la mélodie
// est une mouette, à la hauteur de ses notes.
import { arc, bezier, borne, grille, hasard, lisse, mel, TOUR } from './toile.js';
import { NOTES, pas, RYTHME, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'un orage sur la mer',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'coups', quoi: 'chaque coup de batterie : son fût, sa force', quand: 'au coup' },
    { cle: 'notes', quoi: 'chaque note jouée : le rôle de sa piste (basse, accords, arpège, mélodie), sa hauteur, sa durée, sa force', quand: 'à la note' },
    { cle: 'basse', quoi: 'le niveau de la basse, de 0 à 1 : la houle', quand: '25 fois par seconde' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], scenes: ['BREAK', 'DROP'], t: secondes(9.4) },
  tourne: { t: secondes(28.8) },
  boucle: 32,
};
// la démonstration : une mesure par scène, et ce qui y joue ; un coup a un âge en pas
const mod = (a, b) => ((a % b) + b) % b;
const joue = (scenes, i) => scenes.map((s) => SCENES.find((q) => q.nom === s).jouent[i]);
const coups = (scenes, f, t) => joue(scenes, 4).flatMap((oui, m) => (oui ? [...RYTHME[f]].flatMap((c, s) => (c === '.' ? [] : [{ s, q: +c / 9, a: mod(pas(t) - s - m * 16, scenes.length * 16) }])) : []));
const notes = (scenes, i, t) => joue(scenes, i).flatMap((oui, m) => (oui ? NOTES[Object.keys(NOTES)[i]].map((n) => ({ s: n.p, n: n.n, l: n.l, q: n.f, a: mod(pas(t) - n.p - m * 16, scenes.length * 16) })) : []));

const MER = 41; // l'horizon
/** Les deux nuages : leurs bosses (x, y, rayon), de gauche à droite ; leur ventre est plat. */
const NUAGES = [[[17, 15, 4], [24, 11, 6], [34, 9, 7], [44, 12, 5], [50, 15, 3]], [[68, 15, 4], [76, 11, 6], [88, 9, 7], [100, 10, 6], [109, 13, 5], [116, 15, 3]]];

export function dessiner(T, { scenes }, t) {
  const p = pas(t), u = p / 32, K = RYTHME.map((_, f) => coups(scenes, f, t)), A = [0, 1, 2, 3].map((i) => notes(scenes, i, t));
  const tient = (n, d = 0.4) => n.q * lisse(n.a / 0.8) * (n.a < n.l ? 1 : Math.exp((n.l - n.a) * d)), basse = borne(A[1].reduce((s, n) => s + 0.5 * n.q * lisse(n.a / 2) * Math.exp(-n.a * 0.2), 0)), accords = Math.max(0, ...A[0].map((n) => tient(n)));
  const eclair = [...K[1], ...K[4]].sort((a, b) => a.a - b.a)[0], flash = eclair ? eclair.q * Math.exp(-eclair.a * 0.9) : 0;

  // l'éclair : du nuage de droite à la mer ; il s'éteint par le haut
  if (eclair && eclair.a < 3) {
    const e = eclair.a, x0 = 88, P = [[x0, 16]]; for (let i = 1; i <= 6; i++) P.push([x0 + (i % 2 ? -5 : 4) + (hasard(eclair.s, i) - 0.5) * 6 - i, 16 + ((MER - 16) * i) / 6]);
    const n = 15 * Math.exp(-Math.max(0, e - 1) * 1.1); T.trait(P, (k) => n * borne(1.6 - e * 0.5 + k * 0.5)); if (T.hd) for (const [i, a, b] of [[1, -6, 5], [3, 6, 6], [4, 9, 5], [5, -7, 4]]) { const [q, w] = P[i], s = hasard(eclair.s, i + 9); T.trait([[q, w], [q + a * 0.5, w + b * 0.35], [q + a * (0.45 + 0.3 * s), w + b * 0.7], [q + a, w + b]], n * 0.45, { e: 0.7 }); } T.trait([P[2], [P[2][0] + 7, P[2][1] + 4], [P[2][0] + 6, P[2][1] + 9], [P[2][0] + 12, P[2][1] + 13]], n * 0.7);
  }
  // les nuages : les accords les gonflent, l'éclair les éclaire
  NUAGES.forEach((B, i) => {
    const g = mel(4.5, 9, accords) + 6 * flash * (i ? 1 : 0.4), d = 2 * Math.sin((u + i * 0.4) * TOUR), gros = 1.2 * accords, C = [];
    // le contour : à chaque colonne, la bosse la plus haute
    const x0 = d + Math.min(...B.map(([x, , r]) => x - r - gros)), x1 = d + Math.max(...B.map(([x, , r]) => x + r + gros));
    for (let x = x0; x <= x1; x += T.hd ? 0.12 : 0.5) { let y = 15; for (const [bx, by, r] of B) { const R = r + gros, dx = x - bx - d; if (Math.abs(dx) <= R) y = Math.min(y, by - Math.sqrt(R * R - dx * dx)); } C.push([x, y]); }
    C.push([x1, 15], [x0, 15]); T.cacher(C); T.trait(C, g); if (T.hd) for (const [x, y, r] of B.slice(1, -1)) T.trait(arc(x + d - r * 0.1, y + r * 0.35, r * 0.55, r * 0.5, 0.78, 0.98), g * 0.5, { e: 0.75 }); // le creux de chaque bosse
  });
  // la mouette : la mélodie
  { const N = [...A[3]].sort((a, b) => a.a - b.a), h = (n) => mel(34, 20, borne((n - 69) / 9)), n = N[0] ?? { n: 73, a: 99, l: 1, q: 0 }, y = mel(h((N[1] ?? n).n), h(n.n), lisse(n.a / 1.8)), x = 58 + 5 * Math.sin((u * 2 + 0.2) * TOUR), b = 2.6 * Math.cos(Math.min(1, n.a / 2.5) * TOUR), g = mel(5, 14, tient(n, 0.25)); if (T.hd) { for (const z of [-1, 1]) T.trait(bezier([x, y], [x + z * 1.8, y - 2.4 - b * 0.7], [x + z * 4.2, y - 2.2 - b * 0.5], [x + z * 7.4, y + b * 0.8]), g); T.trait(bezier([x - 1.6, y + 1], [x - 0.5, y + 1], [x + 0.6, y + 0.3], [x + 1.9, y - 0.4]), g); T.trait([[x + 1.9, y - 0.4], [x + 2.7, y - 0.3]], g, { e: 0.7 }); } else T.trait([[x - 7, y + b * 0.8], [x - 3, y - 1.6 - b * 0.4], [x, y], [x + 3, y - 1.6 - b * 0.4], [x + 7, y + b * 0.8]], g); }

  // la mer : quatre lames, de plus en plus hautes vers nous ; la basse les soulève
  [[MER, 0, 1.2, 64, 4.5], [46, 0.6, 3, 42.7, 4], [52, 0.9, 5, 64, 5.5], [59, 1.2, 6, 64, 7]].forEach(([y0, calme, fort, long, g], i) => {
    const h = calme + fort * basse, y = (x) => { const q = (x / long - u * (4 - i % 2) + i * 0.37) * TOUR; return y0 - h * (0.62 * Math.sin(q) + 0.38 * Math.sin(q * 2 + 1) * basse); }, P = []; for (let x = T.hd ? -1 : 0; x < (T.hd ? 130 : 128); x++) P.push([x, y(x)]);
    T.cacher([...P, [127, 64], [0, 64]]); T.trait(P, (k) => g + 2 * basse + 5 * basse * borne((y0 - y(k * 127)) / Math.max(1, h)) + (i === 0 ? 6 * flash * Math.exp(-(((k * 127 - 82) / 16) ** 2)) : 0));
    if (T.hd && i) for (let j = 0; j < 5; j++) { const X = (((j * 27 + i * 11 - u * 128) % 140) + 140) % 140 - 6, l = 3 + 3 * hasard(j, i); T.trait([-1, -0.5, 0, 0.5, 1].map((q) => [X + q * l, y(X + q * l) + 2.4 + 0.3 * i]), g * 0.6, { e: 0.7 }); } // des rides entre les lames
    // l'arpège scintille entre les lames
    if (i < 3) for (const n of A[2]) if (n.s % 6 === i * 2) { const v = tient(n, 0.6); if (v > 0.1) { const x = 48 + ((n.s * 23) % 72), Y = grille(y(x) + 3); T.trait([[x - 4 * v, Y], [x + 4 * v, Y]], 15 * Math.sqrt(v)); } }
  });
  T.fenetre(0, 17);
  // la pluie, devant la mer : chaque charley en lâche une volée, chaque goutte tombe à sa distance
  for (const [f, n, l] of [[2, 15, 6], [3, 26, 8], [7, 8, 4], [6, 6, 4]]) for (const c of K[f]) for (let i = 0; i < n; i++) {
    const x0 = 10 + ((i + hasard(i, c.s)) / n) * 116, y = 17 + c.a * 11 - hasard(c.s, i) * 26, fin = MER + 2 + hasard(i, 9) * 12; if (y < 18 || y - l * 0.5 > fin) continue;
    const y1 = Math.min(y, fin), y0 = Math.max(16, y - l), x = (q) => x0 - (q - 16) * 0.25; T.trait([[x(y0), y0], [x(y1), y1]], T.hd ? (k) => (4 + 9 * c.q) * (k > 0.6 ? 1 : k > 0.3 ? 0.7 : 0.4) : (k) => (4 + 9 * c.q) * (0.3 + 0.7 * k), T.hd ? { e: 0.75 } : {}); if (T.hd && y > fin - 1) T.trait(arc(x(fin), fin, 1.8, 0.6), 8 * c.q, { e: 0.7 });
  }
  // le rocher, et la vague du kick
  T.fenetre();
  const R = [[-2, 64], [-2, 44], [3, 40], [7, 41], [11, 46], [16, 49], [19, 55], [25, 64]]; T.cacher(R); T.trait(R.slice(1), 9); T.trait([[4, 47], [7, 51], [6, 56]], 5); if (T.hd) for (const L of [[[7, 41], [8.5, 45], [12, 47.5]], [[11, 46], [10.5, 51], [13, 55], [12.4, 60]], [[7, 51], [9.6, 53.5]], [[16, 49], [15.4, 54], [18, 58.5]], [[0, 50], [2.2, 53], [1.6, 58]]]) T.trait(L, 5, { e: 0.75 });
  T.fenetre(0, 17);
  for (const c of K[0]) {
    const vie = 3.9, k = c.a / vie; if (k > 1) continue; const z = 1.05 * k ** 0.5, g = 15 * c.q * (1 - k) ** 0.55;
    const N = T.hd ? 17 : 9; for (let i = 0; i < N; i++) { // neuf jets, en éventail au-dessus du rocher
      const an = (0.9 - 0.7 * (i / (N - 1))) * Math.PI, v = T.hd ? [30, 25, 42, 33, 38, 29, 52, 41, 44, 35, 50, 30, 36, 45, 42, 26, 28][i] : [30, 42, 38, 52, 44, 50, 36, 42, 28][i], q = (w) => [14 + Math.cos(an) * v * 0.72 * w, 46 - Math.sin(an) * v * 1.5 * w + 38 * w * w], P = []; for (let j = 0; j <= 8; j++) P.push(q(mel(Math.min(z, Math.max(0.09, z - mel(0.4, 0.1, k))), z, j / 8)));
      T.trait(P, T.hd ? (w) => g * (w > 0.66 ? 1 : w > 0.33 ? 0.7 : 0.42) : (w) => g * (0.35 + 0.65 * w), T.hd ? { e: 0.8 } : {}); if (T.hd && k > 0.15) T.trait([P[8]], g, { e: 1.2 });
    }
  }
  T.fenetre();
}

// LE LIVE EN IMAGES : un feu d'artifice au-dessus de l'eau. Chaque fût a sa place et sa forme : le kick est la grande gerbe
// du milieu, la caisse un anneau à gauche, les charleys crépitent à droite. La fusée part avant le coup, elle éclate dessus.
// Les notes sont des chandelles : une étincelle monte à leur hauteur. L'eau en garde le reflet.
import { arc, borne, grille, hasard, lisse, mel, TOUR } from './toile.js';
import { NOTES, pas, RYTHME, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' }, EAU = 55;
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'un feu d’artifice',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nb', quoi: 'le nombre de pistes, de 1 à 8 (5 dans la démonstration)', quand: 'quand il change' },
    { cle: 'coups', quoi: 'les coups de chaque fût, et les prochains : le motif (la fusée part deux pas avant)', quand: 'quand le motif change, puis la position ; un coup joué à la main éclate sans fusée' },
    { cle: 'notes', quoi: 'chaque note jouée : sa piste, sa hauteur, sa force', quand: 'à la note' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nb: 5, scenes: ['BREAK', 'DROP'], t: secondes(9.6) },
  tourne: { t: secondes(29.2) },
  boucle: 32,
};
// la démonstration : une mesure par scène, et ce qui y joue ; un coup a un âge en pas
const mod = (a, b) => ((a % b) + b) % b;
const joue = (scenes, i) => scenes.map((s) => SCENES.find((q) => q.nom === s).jouent[i]);
const coups = (scenes, f, t) => joue(scenes, 4).flatMap((oui, m) => (oui ? [...RYTHME[f]].flatMap((c, s) => (c === '.' ? [] : [{ s, q: +c / 9, a: mod(pas(t) - s - m * 16, scenes.length * 16) }])) : []));
// au-delà de cinq pistes, la démonstration reprend une des premières, deux pas plus tard
const source = (i) => (i < 5 ? i : [2, 0, 3][i - 5]);
const notes = (scenes, i, t) => joue(scenes, source(i)).flatMap((oui, m) => (oui ? NOTES[Object.keys(NOTES)[source(i)]].map((n) => ({ s: n.p, n: n.n, l: n.l, q: n.f, a: mod(pas(t) - n.p - (i < 5 ? 0 : 2) - m * 16, scenes.length * 16) })) : []));

// chaque fût : où il éclate, d'où il part, son rayon, ce qu'il dure (en pas)
const PLACES = [
  { x: 64, y: 25, r: 25, vie: 5.5 }, { x: 27, y: 21, r: 13, vie: 6 }, { x: 0, y: 11, r: 4, vie: 2.4 }, { x: 105, y: 15, r: 15, vie: 7 },
  { x: 20, y: 43, r: 8, vie: 5 }, { x: 43, y: 44, r: 9, vie: 4 }, { x: 91, y: 42, r: 7, vie: 4 }, { x: 0, y: 5, r: 1, vie: 2 },
];

export function dessiner(T, { scenes, nb = 5 }, t) {
  T.trait(T.hd ? [[-1, EAU], [128, EAU]] : [[0, EAU], [127, EAU]], 5);
  const palier = (g, q = 3) => (T.hd ? (s) => Math.round(g(s) / q) * q : g); // en haute définition, un dégradé en quelques marches
  const reflet = (x, n, l) => { for (let k = 0; k < 3; k++) { const d = l * (1 - k * 0.25) * (0.7 + 0.3 * Math.sin(pas(t) * TOUR / 4 + k * 2)); if (n > 1) T.trait([[grille(x - d), EAU + 2 + k * 3], [grille(x + d), EAU + 2 + k * 3]], n * (1 - k * 0.28)); } };
  /** Un rayon qui s'ouvre : sa pointe court devant, sa queue la suit, tout retombe un peu. */
  const rayon = (x, y, r, an, a, vie, n, chute = 3, queue = 0.8) => {
    const o = (u) => 1 - Math.exp(-u * 1.5), tete = o(a), pied = Math.max(0.16, o(Math.max(0, (a - queue) * 0.55))), k = a / vie, P = [];
    for (let i = 0; i <= 6; i++) { const u = mel(pied, tete, i / 6); P.push([x + Math.cos(an) * r * u, y + Math.sin(an) * r * u + chute * u * u * k * k * 4]); }
    T.trait(P, palier((s) => n * (0.45 + 0.55 * s) * (1 - k) ** 0.7)); if (T.hd && k > 0.12) T.trait([P[6]], n * (1 - k) ** 0.7, { e: 1.25 });
  };
  for (let f = 0; f < 8; f++) for (const { s, q, a } of coups(scenes, f, t)) {
    const N = scenes.length * 16, avant = N - a, p = PLACES[f], x = f === 2 ? [96, 108, 118, 101][Math.floor(s / 4)] : f === 7 ? [86, 122, 92, 114][Math.floor(s / 4)] : p.x, y = f === 2 ? p.y + [16, 24, 13, 27][Math.floor(s / 4)] : f === 7 ? [6, 5, 28, 34][Math.floor(s / 4)] : p.y;
    if (avant < 2 && f !== 2 && f !== 7) { const u = 1 - avant / 2, h = (v) => mel(EAU - 1, y, 1 - (1 - borne(v)) ** 1.6); T.trait([[x, h(u - 0.22)], [x, h(u)]], palier((k) => 10 * k * q)); }
    if (a >= p.vie) continue;
    const r = p.r * (0.6 + 0.4 * q), n = 15 * (0.55 + 0.45 * q), k = a / p.vie, ouvre = 1 - Math.exp(-a * 1.5);
    if (f === 0) { const N = T.hd ? 24 : 16; for (let i = 0; i < N; i++) rayon(x, y, r * (i % 2 ? 0.62 : 1) * (T.hd ? mel(0.9, 1.06, hasard(i, 6)) : 1), ((i + 0.5) / N) * TOUR, a, p.vie, i % 2 ? n * 0.75 : n); if (a < 0.6) T.rond(x, y, 1 + a * 3, 15 * (1 - a / 0.6)); reflet(x, 11 * (1 - k), 16); }
    if (f === 1) { const N = T.hd ? 22 : 14; for (let i = 0; i < N; i++) { const an = (i / N) * TOUR, X = x + Math.cos(an) * r * ouvre, Y = y + Math.sin(an) * r * ouvre + 4 * k * k; if (T.hd) T.trait([[X, Y]], n * (1 - k), { e: 1.3 }); else T.pt(X, Y, n * (1 - k)); T.trait([[X, Y], [X - Math.cos(an) * 1.6, Y - Math.sin(an) * 1.6]], n * (1 - k) * 0.7); } if (a < 1.4) T.rond(x, y, r * ouvre * 0.45, 9 * (1 - a / 1.4)); reflet(x, 8 * (1 - k), 8); }
    if (f === 2 && T.hd) for (let i = 0; i < 9; i++) { const an = (i / 9 + hasard(s, 3)) * TOUR, d = (1 + a * 1.9) * mel(0.7, 1.2, hasard(i, s)); T.trait([[x + Math.cos(an) * d, y + Math.sin(an) * d], [x + Math.cos(an) * (d + 1.1), y + Math.sin(an) * (d + 1.1)]], n * (1 - k), { e: 0.8 }); }
    else if (f === 2) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const b = 1 + grille(a * 1.6); T.trait([[x + dx * b, y + dy * b], [x + dx * (b + 1), y + dy * (b + 1)]], n * (1 - k)); T.pt(x, y, n * (1 - k * 2)); }
    if (f === 3) { const N = T.hd ? 15 : 9, J = T.hd ? 30 : 14; for (let i = 0; i < N; i++) { const an = -TOUR / 2 * (i + 0.5) / N, P = []; for (let j = 0; j <= J; j++) { const u = mel(T.hd ? 0 : 0.2, 1, j / J) * Math.min(1, a / 2.4); P.push([x + Math.cos(an) * r * u * 1.1, y + Math.sin(an) * r * u * 0.7 + 26 * u * u * u]); } T.trait(P, palier((u) => n * (0.15 + 0.85 * u ** 2) * (1 - k)), T.hd ? { e: 0.8 } : {}); } reflet(x, 7 * (1 - k), 9); }
    if (f === 4) for (const [dx, dy, d] of [[-9, 1, 0], [9, -1, 0.5]]) if (a > d) for (let i = 0; i < 8; i++) rayon(x + dx, y + dy, r, (i / 8) * TOUR, a - d, p.vie - d, n * 0.9, 2);
    if (f === 5) for (let i = 0; i < 5; i++) { const an = -TOUR * (0.12 + 0.065 * i), P = []; for (let j = 0; j <= 10; j++) { const u = (j / 10) * ouvre; P.push([x + (s > 14 ? 12 : 0) + Math.cos(an) * r * 1.2 * u, y + Math.sin(an) * r * 1.6 * u + 9 * u * u]); } T.trait(P, (u) => n * (0.3 + 0.7 * u) * (1 - k)); }
    if (f === 6) for (const [z, g] of [[1, 1], [0.5, 0.6]]) { const d = r * ouvre * z; T.trait([[x, y - d], [x + d, y], [x, y + d], [x - d, y], [x, y - d]], n * g * (1 - k)); }
    if (f === 7 && T.hd) for (const [q, l] of [[0, 1.8], [0.125, 0.9], [0.25, 1.8], [0.375, 0.9]]) { const c = Math.cos(q * TOUR) * l * (1 - k), z = Math.sin(q * TOUR) * l * (1 - k); T.trait([[x - c, y - z], [x + c, y + z]], n * (1 - k) * 1.2, { e: 0.8 }); }
    else if (f === 7) T.pt(x, y, n * (1 - k) * 1.4);
  }
  // les chandelles : une par piste, au bord de l'eau ; l'étincelle monte à la hauteur de la note, et sa trace reste un moment
  [[0, 46], [1, 12], [2, 82], [3, 114], [5, 29], [6, 98], [7, 64]].forEach(([i, x]) => {
    if (i >= nb) return;
    T.trait([[x, EAU - 3], [x, EAU]], 8);
    for (const n of notes(scenes, i, t)) {
      const vie = i === 2 || i > 4 ? 3.6 : 4 + n.l; if (n.a > vie) continue;
      const h = mel(12, 43, borne((n.n - 40) / 38)), monte = 1 - (1 - borne(n.a / 2)) ** 2.2, k = n.a / vie, g = 15 * (0.4 + 0.6 * n.q), y = EAU - 4 - h, penche = Math.sin(n.s * 2.3) * 5, pied = borne((n.a - 1) / 3), P = [];
      for (let j = 0; j <= 12; j++) { const u = mel(pied, 1, j / 12) * monte; P.push([x + penche * u * u, EAU - 4 - h * u]); }
      T.trait(P, palier((u) => g * (0.2 + 0.8 * u) * (1 - k))); T.pt(x + penche * monte * monte, EAU - 4 - h * monte, g * (1 - k));
      // en haut, elle s'ouvre en petite étoile
      const o = borne((n.a - 1.6) / 1.2); if (o > 0) for (let j = 0; j < 8; j++) { const an = (j / 8) * TOUR, d = (j % 2 ? 2.8 : 4.5) * (1 - (1 - o) ** 2) * (0.6 + 0.5 * n.q) * (i === 2 || i > 4 ? 0.6 : 1), c = Math.cos(an), z = Math.sin(an); T.trait([[grille(x + penche) + c * d * 0.45, grille(y) + z * d * 0.45], [grille(x + penche) + c * d, grille(y) + z * d]], g * (1 - k)); }
      reflet(x, g * 0.6 * (1 - k), 3);
    }
  });
}

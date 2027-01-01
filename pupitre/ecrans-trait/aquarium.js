// LE LIVE EN IMAGES : un aquarium. Un poisson par piste, qui nage à la hauteur de ses notes et ouvre la bouche à chacune ;
// la batterie est le poisson-globe : le kick le gonfle. Les charleys sont les bulles, la caisse claque le coquillage. L'eau
// bouge avec le niveau.
import { arc, bezier, borne, grille, lisse, mel, TOUR } from './toile.js';
import { NOTES, pas, RYTHME, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'un aquarium',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nb', quoi: 'le nombre de pistes, de 1 à 8 (5 dans la démonstration)', quand: 'quand il change' },
    { cle: 'jouent', quoi: 'celles qui jouent (un poisson chacune ; celle qui se tait dort près du fond, à peine visible)', quand: 'quand elles changent' },
    { cle: 'notes', quoi: 'chaque note jouée : sa piste, sa hauteur, sa durée, sa force', quand: 'à la note' },
    { cle: 'coups', quoi: 'chaque coup de batterie : son fût, sa force', quand: 'au coup' },
    { cle: 'niveau', quoi: 'le niveau général, de 0 à 1 : la houle de la surface', quand: '25 fois par seconde' },
    { cle: 't', quoi: 'la position du morceau : la traversée des poissons', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nb: 5, scenes: ['BREAK', 'DROP'], t: secondes(9.2) },
  tourne: { t: secondes(24.7) },
  boucle: 32,
};
// la démonstration : une mesure par scène, et ce qui y joue ; un coup a un âge en pas
const mod = (a, b) => ((a % b) + b) % b;
const joue = (scenes, i) => scenes.map((s) => SCENES.find((q) => q.nom === s).jouent[i]);
const coups = (scenes, f, t) => joue(scenes, 4).flatMap((oui, m) => (oui ? [...RYTHME[f]].flatMap((c, s) => (c === '.' ? [] : [{ s, q: +c / 9, a: mod(pas(t) - s - m * 16, scenes.length * 16) }])) : []));
// au-delà de cinq pistes, la démonstration reprend une des premières, deux pas plus tard
const source = (i) => (i < 5 ? i : [2, 0, 3][i - 5]);
const notes = (scenes, i, t) => joue(scenes, source(i)).flatMap((oui, m) => (oui ? NOTES[Object.keys(NOTES)[source(i)]].map((n) => ({ s: n.p, n: n.n, l: n.l, q: n.f, a: mod(pas(t) - n.p - (i < 5 ? 0 : 2) - m * 16, scenes.length * 16) })) : []));

// les poissons : leur piste, le milieu de leur course, sa largeur, son départ, la hauteur de leurs notes (la plus grave, la plus aiguë)
const POISSONS = [
  { i: 0, x: 23, dx: 8, de: 0.1, bas: 33, haut: 22, notes: [66, 73], l: 11, h: 10 }, // les accords : un scalaire, tout en hauteur
  { i: 1, x: 100, dx: 8, de: 0.45, bas: 50, haut: 44, notes: [40, 49], l: 22, h: 7 }, // la basse : long, près du fond
  { i: 2, x: 101, dx: 14, de: 0.8, bas: 33, haut: 23, notes: [66, 78], l: 8, h: 3 }, // l'arpège : petit et vif
  { i: 3, x: 74, dx: 26, de: 0.62, bas: 20, haut: 12, notes: [69, 78], l: 15, h: 4 }, // la mélodie : fin, il fait le tour
];

// les pistes six à huit : chacune sa bête, dans un coin que les poissons laissent libre
const autres = [
  (T, { eveil, coup, h }, u) => { const x = 81, y = mel(38, mel(38, 26, h), eveil) + 0.8 * Math.sin((u * 4 + 0.3) * TOUR), g = mel(4.5, 10, eveil) + 5 * coup * eveil, q = (P) => souple(P.map(([a, b]) => [x + a, y + b])); T.trait(q([[-5, -5], [-2, -6], [0, -8], [2, -6], [1, -3], [3, 1], [2, 5], [-1, 7], [-3, 5], [-1, 4]]), g); T.trait(q([[3, -1], [6, 0 + coup], [3, 3]]), g * 0.7); T.pt(x, y - 6, g + 3); },
  (T, { eveil, coup, h }, u) => { const x = 40, y = mel(58, mel(57, 53, h), eveil), g = mel(4.5, 10, eveil) + 5 * coup * eveil, l = 22, A = [], B = []; for (let k = 0; k <= 22; k++) { const s = k / 22, w = 1.9 * Math.sin(Math.PI * Math.min(1, s * 0.62 + 0.38)) ** 0.7, X = x + l / 2 - s * l, Y = y + mel(0.5, 1.7, eveil) * Math.sin((s * 1.4 + u * 8) * TOUR) * lisse(s * 2 + 0.2); A.push([X, Y - w]); B.push([X, Y + w]); } const C = [...A, ...B.reverse()]; T.cacher(C); T.trait([...C, C[0]], g); T.pt(x + l / 2 - 2, y, g + 3); },
  (T, { eveil, coup, h }, u) => { const x = 100 + Math.round(4 * Math.sin(u * TOUR)), y = 59, g = mel(4.5, 10, eveil) + 5 * coup * eveil, C = arc(x, y, 5, 3, -0.25, 0.25); T.cacher(C); T.trait([...C, C[0]], g); for (const c of [-1, 1]) { const b = 3 + 3 * h * eveil + 2 * coup * eveil; T.trait([[x + c * 5, y - 1], [x + c * 7, y - b], [x + c * 6, y - b - 2]], g); T.trait([[x + c * 7, y - b], [x + c * 9, y - b - 2]], g); T.trait([[x + c * 3, y + 1], [x + c * 4, y + 2]], g); T.pt(x + c * 2, y - 4, g + 3); } },
];
/** Une courbe souple par des points. */
function souple(P) { const R = [P[0]]; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], p = P[i - 1] ?? a, q = P[i + 2] ?? b; R.push(...bezier(a, [a[0] + (b[0] - p[0]) / 6, a[1] + (b[1] - p[1]) / 6], [b[0] - (q[0] - a[0]) / 6, b[1] - (q[1] - a[1]) / 6], b, 6).slice(1)); } return R; }

/** Un petit rond vraiment rond, en haute définition. */
const cercle = (x, y, r) => Array.from({ length: 25 }, (_, i) => [x + r * Math.sin((i / 24) * TOUR), y - r * Math.cos((i / 24) * TOUR)]);

export function dessiner(T, { scenes, nb = 5 }, t) {
  const p = pas(t), u = p / 32, K = RYTHME.map((_, f) => coups(scenes, f, t)), bat = (f, d) => Math.max(0, ...K[f].map((c) => c.q * lisse(c.a / 0.35) * Math.exp(-c.a * d)));
  const kick = bat(0, 0.75), fort = Math.max(kick * 0.6, ...[0, 1, 2, 3].flatMap((i) => notes(scenes, i, t).map((n) => 0.5 * n.q * lisse(n.a) * Math.exp(-n.a * 0.2))));
  // le verre, la surface, le sable
  const S = []; for (let x = 3; x <= 124; x++) S.push([x, 6 + (0.4 + 1.9 * kick + 0.5 * fort) * Math.sin((x / 40 + u * 4) * TOUR) * Math.sin((x - 3) / 121 * Math.PI)]);
  if (T.hd) { S.unshift([2, S[0][1]]); S.push([125, S[S.length - 1][1]]); } T.trait([[2, 1], [2, 62], [125, 62], [125, 1]], 6); T.trait(S, mel(6, 12, kick));
  if (T.hd) { // le sable, en dunes, et ses galets
    const D = (x) => 60.2 + 0.7 * Math.sin(x * 0.09 + 1) + 0.4 * Math.sin(x * 0.21); T.trait(Array.from({ length: 62 }, (_, i) => [2 + i * 2.016, D(2 + i * 2.016)]), 4, { e: 0.8 }); for (const [x, r] of [[34, 1.5], [37, 0.9], [66, 1.1], [105, 1.6], [102.4, 0.8], [120.5, 1.1]]) { const G = arc(x, D(x) - r * 0.4, r * 1.3, r, -0.32, 0.32); T.cacher(G); T.trait(G, 5, { e: 0.8 }); }
  } else for (let i = 0; i < 9; i++) T.pt(9 + i * 13 + (i % 3) * 2, 60 - (i % 2), 4);
  // les algues, qui penchent
  for (const [x, h, d] of [[11, 24, 0], [16, 15, 0.2], [116, 19, 0.5], [111, 11, 0.7]]) { const P = []; for (let k = 0; k <= 16; k++) { const s = k / 16; P.push([x + (1.4 + 2.2 * kick) * s * Math.sin((s * 0.8 - u * 2 + d) * TOUR), 61 - h * s]); } T.trait(P, (s) => mel(7, 4, s)); if (T.hd) for (let k = 3; k < 16; k += 2) { const [a, b] = P[k], c = k % 4 === 1 ? 1 : -1, l = 3.2 * (1 - k / 22); T.trait(bezier([a, b], [a + c * l * 0.5, b - 0.2], [a + c * l, b - l * 0.5], [a + c * l * 0.9, b - l], 8), 5, { e: 0.8 }); } }
  // le coquillage : la caisse l'ouvre, sa perle brille
  const o = Math.max(bat(1, 0.5), bat(4, 0.5)), cx = 77, cy = 59, c = Math.cos(o), z = Math.sin(o);
  T.trait([...arc(cx, cy, 6, 2, 0.25, 0.75), [cx + 6, cy]], mel(6, 15, o)); T.trait([...arc(-6, 0, 6, 4, -0.25, 0.25), [-12, 0]].map(([a, b]) => [cx + 6 + a * c - b * z, cy + a * z + b * c]), mel(6, 15, o));
  if (T.hd) { for (const d of [-0.16, -0.08, 0, 0.08, 0.16]) { const [q, w] = [-6 + 5.6 * Math.sin(d * TOUR), -3.6 * Math.cos(d * TOUR)]; T.trait([[-6 + (q + 6) * 0.35, w * 0.25], [q, w]].map(([a, b]) => [cx + 6 + a * c - b * z, cy + a * z + b * c]), mel(4, 9, o), { e: 0.75 }); } if (o > 0.15) T.trait([[cx - 2.4, cy - 1.9]], 15 * o, { e: 2.4 }); }
  else if (o > 0.15) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) T.pt(cx - 3 + a, cy - 3 + b, 15 * o);
  // les bulles : une par charley, elle monte de la pierre à la surface
  for (const [f, x, r] of [[2, 26, 1], [3, 29, 2], [7, 23, 0], [6, 32, 1]]) for (const c of K[f]) { const vie = 9, k = c.a / vie; if (k > 1) continue; const y = 58 - 49 * k ** 0.9, X = x + 2 * Math.sin((k * 2 + c.s / 5) * TOUR) * k * 1.6, g = 15 * (0.4 + 0.6 * c.q) * (1 - 0.6 * k); if (T.hd) { const R = [0.55, 1.1, 1.9][r]; T.trait(cercle(X, y, R), g, { e: 0.8 }); if (r) T.trait(arc(X, y, R * 0.55, R * 0.55, 0.08, 0.24), g, { e: 0.7 }); } else if (r) T.rond(grille(X), grille(y), r, g); else T.pt(X, y, g); }

  /** Où en est une piste : son éveil, l'éclat de sa note, sa hauteur de 0 à 1. */
  const etatDe = (i) => { const N = notes(scenes, i, t).sort((a, b) => a.a - b.a), vie = joue(scenes, source(i)), m = Math.floor(mod(p, 32) / 16), f = mod(p, 16), av = vie[mod(m - 1, 2)], h = (n) => borne((n.n - 66) / 12); return { eveil: vie[m] ? (av ? 1 : lisse(f / 1.5)) : av ? 1 - lisse((f - 0.5) / 3) : 0, coup: N[0] ? N[0].q * lisse(N[0].a / 0.3) * Math.exp(-N[0].a * 0.5) : 0, h: N[0] ? mel(h(N[1] ?? N[0]), h(N[0]), lisse(N[0].a / 1.6)) : 0 }; };
  // les poissons
  for (const P of POISSONS) {
    if (P.i >= nb) continue;
    const [mx, dx] = P.i === 2 && nb > 5 ? [106, 8] : [P.x, P.dx]; // l'hippocampe est à sa gauche
    const N = notes(scenes, P.i, t).sort((a, b) => a.a - b.a), ici = N[0], avant = N[1], vie = joue(scenes, P.i), m = Math.floor(mod(p, 32) / 16), f = mod(p, 16), eveil = vie[m] ? (vie[mod(m - 1, 2)] ? 1 : lisse(f / 1.5)) : vie[mod(m - 1, 2)] ? 1 - lisse((f - 0.5) / 3) : 0;
    const haut = (n) => mel(P.bas, P.haut, borne((n - P.notes[0]) / (P.notes[1] - P.notes[0]))), note = ici ? mel(haut(avant?.n ?? ici.n), haut(ici.n), lisse(ici.a / 1.6)) : P.bas;
    const y = mel(P.bas + 3, note, eveil) + 0.7 * Math.sin((u * 4 + P.de) * TOUR), an = (u + P.de) * TOUR, x = mx + dx * Math.sin(an), sens = borne(Math.cos(an) * 9, -1, 1), s = Math.abs(sens) < 0.45 ? 0.45 * (Math.sign(sens) || 1) : sens;
    const coup = ici ? ici.q * lisse(ici.a / 0.3) * Math.exp(-ici.a * 0.5) * eveil : 0, g = mel(4.5, 10, eveil) + 5 * coup, q = Math.sin((u * (P.i === 2 ? 16 : 8) + P.de) * TOUR) * mel(0.5, 1.6, eveil), l = P.l, h = P.h * (1 + 0.15 * coup);
    const pt = (a, b) => [x + a * s, y + b], bouche = 1.8 * coup;
    const corps = P.i === 0
      ? [...bezier(pt(l * 0.6, -bouche / 2), pt(l * 0.2, -h * 0.5), pt(-l * 0.1, -h), pt(-l * 0.5, -h - 2), 10), ...bezier(pt(-l * 0.5, -h - 2), pt(-l * 0.25, -h * 0.5), pt(-l * 0.35, -2), pt(-l * 0.5, 0), 8), ...bezier(pt(-l * 0.5, 0), pt(-l * 0.35, 2), pt(-l * 0.25, h * 0.5), pt(-l * 0.5, h + 2), 8), ...bezier(pt(-l * 0.5, h + 2), pt(-l * 0.1, h), pt(l * 0.2, h * 0.5), pt(l * 0.6, bouche / 2), 10)]
      : [...bezier(pt(l / 2, -bouche / 2), pt(l * 0.25, -h * 0.75), pt(-l * 0.2, -h * 0.7), pt(-l / 2, 0), 14), ...bezier(pt(-l / 2, 0), pt(-l * 0.2, h * 0.7), pt(l * 0.25, h * 0.75), pt(l / 2, bouche / 2), 14)];
    T.cacher(corps);
    if (T.hd) { // la bouche s'ouvre pour de vrai ; une queue souple, une ouïe, une nageoire, des rayures
      const w = P.i === 0 ? l * 0.6 : l / 2, C = [...corps, pt(w - 0.6 - 0.8 * bouche, 0), corps[0]], fin = { e: 0.8 }, B = (a, b, c, d) => bezier(pt(...a), pt(...b), pt(...c), pt(...d), 10); T.trait(C, g);
      const a = -l / 2, c = [4, 5.5, 3.2, 4.5][P.i], e = [3.4, 4.2, 2.6, 3.2][P.i], Q = [...B([a + 0.4, 0], [a - c * 0.4, -e * 0.2], [a - c * 0.6, -e], [a - c, -e + q]), ...B([a - c, -e + q], [a - c * 0.75, q * 0.5 - 0.6], [a - c * 0.75, q * 0.5 + 0.6], [a - c, e + q]), ...B([a - c, e + q], [a - c * 0.6, e], [a - c * 0.4, e * 0.2], [a + 0.4, 0])]; T.trait(Q, g); T.trait([pt(a - 0.6, q * 0.1), pt(a - c * 0.62, q * 0.45)], g * 0.55, fin);
      const o = P.i === 0 ? 0.28 : 0.3; T.trait([pt(l * o, -1)], Math.min(15, g + 3), { e: P.i === 1 ? 2 : 1.6 });
      if (P.i === 0) { for (const [d, z] of [[0.7, 0.42], [-0.9, 0.62], [-2.6, 0.72]]) T.trait(B([d, -h * z], [d + 0.9, -h * z * 0.4], [d + 0.9, h * z * 0.4], [d, h * z]), g * 0.55, fin); T.trait(B([-l * 0.3, -h * 0.98], [-l * 0.6, -h - 3], [-l * 0.8, -h - 4], [-l * 0.95, -h - 3.4]), g * 0.8, fin); T.trait(B([-l * 0.3, h * 0.98], [-l * 0.6, h + 3], [-l * 0.8, h + 4], [-l * 0.95, h + 3.4]), g * 0.8, fin); }
      else { T.trait(B([l * 0.17, -h * 0.42], [l * 0.1, -h * 0.15], [l * 0.1, h * 0.15], [l * 0.17, h * 0.42]), g * 0.6, fin); T.trait(B([l * 0.02, h * 0.1], [-l * 0.08, h * 0.05], [-l * 0.2, h * 0.3 + q * 0.4], [-l * 0.17, h * 0.42 + q * 0.4]), g * 0.7, fin); if (P.i === 3) T.trait(B([l * 0.1, -h * 0.56], [-l * 0.02, -h * 1.05], [-l * 0.18, -h * 0.95], [-l * 0.24, -h * 0.36]), g * 0.8, fin); }
      if (P.i === 1) { T.trait([...B([2.4, -h * 0.56], [0.5, -h * 0.8], [-1.5, -h - 0.8], [-3.2, -h - 1.4]), ...B([-3.2, -h - 1.4], [-3, -h * 0.8], [-3.6, -h * 0.6], [-4.8, -h * 0.5])], g); for (const d of [0, 1.1, 2.2]) T.trait([pt(l * 0.1 - d, -h * 0.18), pt(l * 0.08 - d, h * 0.12)], g * 0.5, fin); }
      continue;
    }
    T.trait(corps, g);
    const a = -l / 2, c = [0, 5, 3, 4][P.i], e = [0, 4, 2.5, 3][P.i];
    if (P.i === 0) { T.trait([pt(a, 0), pt(a - 3, -3 + q)], g); T.trait([pt(a, 0), pt(a - 3, 3 + q)], g); T.trait([pt(-0.5, -h * 0.55), pt(-0.5, h * 0.55)], g * 0.55); } else T.trait([pt(a, 0), pt(a - c, -e + q), pt(a - c + 1, q * 0.6), pt(a - c, e + q), pt(a, 0)], g);
    if (P.i === 1) T.trait([pt(2, -h * 0.55), pt(-2, -h - 1), pt(-5, -h * 0.5)], g);
    T.pt(...pt(l * (P.i === 0 ? 0.28 : 0.3), -1), g + 3);
  }
  // les trois suivantes : un hippocampe, une anguille au fond, un crabe qui lève les pinces
  for (let i = 5; i < nb; i++) autres[i - 5](T, etatDe(i), u, p);
  // le poisson-globe : le kick
  if (nb > 4) { const N = joue(scenes, 4), m = Math.floor(mod(p, 32) / 16), e = N[m] ? 1 : 0.0, x = 56 + 3 * Math.sin((u + 0.3) * TOUR), y = 44 - 4 * kick, r = 4 + 9 * kick, g = mel(e ? 8 : 5, 15, kick), C = arc(x, y, r + 1, r);
    if (T.hd) { // gonflé, ses piques sortent de la peau ; une nageoire bat, l'œil est rond
      const q = Math.sin((u * 16) * TOUR), Q = [...bezier([x - r - 0.6, y], [x - r - 2.6, y - 0.6], [x - r - 3, y - 2.2], [x - r - 4.6, y - 2.6 + q * 0.6]), ...bezier([x - r - 4.6, y - 2.6 + q * 0.6], [x - r - 3.6, y - 0.6], [x - r - 3.6, y + 0.6], [x - r - 4.6, y + 2.6 + q * 0.6]), ...bezier([x - r - 4.6, y + 2.6 + q * 0.6], [x - r - 3, y + 2.2], [x - r - 2.6, y + 0.6], [x - r - 0.6, y])]; T.trait(Q, g);
      const n = 22, l = 4.2 * lisse(kick * 1.6); if (l > 0.3) for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TOUR, d = 0.016 * TOUR, b = (a, z) => [x + Math.cos(a) * (r + 1 + z), y + Math.sin(a) * (r + z)]; if (Math.abs(Math.cos(a)) > 0.96) continue; T.trait([b(a - d, 0), b(a, l), b(a + d, 0)], g, { e: 0.85 }); }
      T.cacher(C); T.trait([...C, C[1]], g); const R = mel(0.9, 2, lisse(kick * 1.5)), ex = x + r * 0.45, ey = y - r * 0.3; T.trait(cercle(ex, ey, R), g, { e: 0.85 }); T.trait([[ex + R * 0.2, ey]], g, { e: 1.1 + R * 0.3 }); T.trait(cercle(x + r + 0.6, y + 1, 0.8), e ? 15 : g, { e: 0.85 }); T.trait(bezier([x - r * 0.05, y + r * 0.12], [x - r * 0.35, y - r * 0.05 + q * 0.6], [x - r * 0.55, y + r * 0.3 + q], [x - r * 0.15, y + r * 0.45]), g * 0.7, { e: 0.85 }); return;
    }
    T.cacher(C); T.trait(C, g); if (kick > 0.12) for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TOUR, c = Math.cos(a), s = Math.sin(a); T.trait([[x + c * (r + 2.4), y + s * (r + 1.4)], [x + c * (r + 2.4 + 3 * kick), y + s * (r + 1.4 + 3 * kick)]], g); }
    T.trait([[x - r - 1, y], [x - r - 4, y - 2], [x - r - 4, y + 2], [x - r - 1, y]], kick > 0.3 ? 0 : g); T.rond(x + r * 0.45, y - r * 0.3, kick > 0.35 ? 1 : 0.3, g); T.pt(x + r + 1, y + 1, 15 * e); }
}

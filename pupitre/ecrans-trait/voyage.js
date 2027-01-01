// LIVE, en images : un voyage entre les étoiles, vers une galaxie qu'on n'atteint jamais. Chaque kick est un bond : les
// étoiles s'étirent, puis on plane jusqu'au suivant. La caisse penche le vaisseau, d'un bord puis de l'autre. Chaque note
// est un astre qu'on voit venir de loin et qui passe tout près au moment où elle sonne : les lunes de la basse en bas à
// gauche, les planètes à anneau des accords en haut à droite, les étincelles de l'arpège en haut à gauche, les comètes de
// la mélodie en bas à droite, et trois cristaux pour les pistes en plus. Le charley fait scintiller le ciel.
import { arc, borne, hasard, lisse, mel } from './toile.js';
import { frappe, NOTES, pas, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'un voyage entre les étoiles',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nb', quoi: 'le nombre de pistes, huit au plus ; cinq si rien n’est dit', quand: 'quand il change' },
    { cle: 'jouent', quoi: 'les pistes qui jouent dans la scène (vrai ou faux, une par piste)', quand: 'quand la scène change' },
    { cle: 'energie', quoi: 'l’énergie de la scène, de 0 à 1 : le nombre d’étoiles, la force des bonds', quand: 'quand elle change' },
    { cle: 'notes', quoi: 'les notes des quatre instruments, une mesure d’avance : piste, hauteur, force, pas', quand: 'à chaque mesure' },
    { cle: 'coups', quoi: 'chaque coup de kick, de caisse et de charley, sa force', quand: 'à chaque coup' },
    { cle: 't', quoi: 'la position du morceau, le tempo', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], jouent: SCENES[1].jouent, energie: 0.3, t: secondes(7) },
  tourne: { jouent: SCENES[6].jouent, energie: 1, t: secondes(4.35) },
  boucle: 32,
};

const mod = (a, b) => ((a % b) + b) % b, TOUR = 2 * Math.PI, CX = 66, CY = 31, FOND = 32, PRES = 2.5;
/** Les pistes en plus, de la sixième à la huitième, dans la démonstration : l'app y met leurs vraies notes. */
const AUTRES = [[[0, 62], [8, 57]], [[2, 74], [6, 78], [11, 71]], [[4, 66], [7, 69], [12, 73], [15, 64]]].map((P) => P.map(([p, n]) => ({ p, n, l: 1.5, f: 0.85 })));
/** En haute définition : une étoile à quatre branches fines, et un point de la taille qu'on veut. */
const etoile = (T, x, y, r, n, rot = 0) => { const P = []; for (let k = 0; k < 4; k++) { const a = k * TOUR / 4 + rot, b = a + TOUR / 4; for (let j = 0; j < 8; j++) { const u = j / 8, v = 1 - u, c = 0.09 * 2 * u * v; P.push([x + r * (v * v * Math.sin(a) + u * u * Math.sin(b) + c * (Math.sin(a) + Math.sin(b))), y - r * (v * v * Math.cos(a) + u * u * Math.cos(b) + c * (Math.cos(a) + Math.cos(b)))]); } } P.push(P[0]); T.trait(P, n, { e: 0.6 }); rondPlein(T, x, y, Math.max(0.35, r * 0.13), n); };
const rondPlein = (T, x, y, r, n) => T.trait([[x, y]], n, { e: (2 * r) / mel(0.56, 0.84, borne(n / 15)) });
/** Un petit ovale bien rond, même minuscule. */
const ovale = (cx, cy, rx, ry = rx, rot = 0) => Array.from({ length: 29 }, (_, i) => { const a = (i / 28) * 2 * Math.PI, u = Math.sin(a) * rx, v = -Math.cos(a) * ry, c = Math.cos(rot * 2 * Math.PI), s = Math.sin(rot * 2 * Math.PI); return [cx + u * c - v * s, cy + u * s + v * c]; });
/** Où passent les astres de chaque piste : l'angle (en tours, 0 en haut), le milieu et l'étendue de ses notes, l'écart au centre. */
const ASTRES = [{ nom: 'CHORDS', a: 0.17, mi: 69.5, et: 4, d: 100 }, { nom: 'BASS', a: 0.67, mi: 44, et: 5, d: 92 }, { nom: 'ARP', a: 0.85, mi: 72, et: 6, d: 86 }, { nom: 'MELODY', a: 0.35, mi: 74, et: 5, d: 92 }, null, { notes: AUTRES[0], a: 0.02, mi: 60, et: 5, d: 62 }, { notes: AUTRES[1], a: 0.25, mi: 74, et: 5, d: 104 }, { notes: AUTRES[2], a: 0.5, mi: 68, et: 6, d: 62 }];

export function dessiner(T, { nb = 5, jouent, energie }, t) {
  const p = mod(pas(t), 32), kit = jouent[4], k = kit ? frappe(0, t) : { age: 99, force: 0 }, ch = kit ? frappe(2, t).age : 99;
  // le chemin parcouru au pas q : un bond à chaque kick, puis on plane
  const bond = kit ? mel(0.45, 0.95, energie) : 0, route = (q) => { const n = Math.floor(q / 4), u = q / 4 - n; return 4 * (n + mel(u, 1 - (1 - u) ** 3.4, bond)); };
  const ici = route(p), pose = mel(0.35, 1.3, energie), avant = route(p - pose) - mel(0.3, 2.2, energie) * (kit ? k.force * Math.exp(-k.age * 1.1) : 0);
  // la caisse : un coup de barre, à gauche puis à droite
  const c = mod(p - 4, 8), bord = kit ? (mod(p - 4, 16) < 8 ? 1 : -1) * mel(0.07, 0.2, energie) * lisse(c / 0.9) * Math.exp(-c * 0.45) : 0, co = Math.cos(bord), si = Math.sin(bord), vu = (x, y) => [CX + x * co - y * si, CY + x * si + y * co];
  // les étoiles
  const N = Math.round(mel(46, 150, energie));
  for (let i = 0; i < N; i++) {
    const a = (i * 0.381966 + 0.07 * hasard(i, 3)) * TOUR, d = mel(22, 150, hasard(i, 1)), z0 = FOND * hasard(i, 2), z = mod(z0 - ici, FOND) + 0.6, zq = z + (ici - avant), f = 2.6;
    const [x, y] = vu((Math.sin(a) * d * f) / z, (-Math.cos(a) * d * f) / z), [u, v] = vu((Math.sin(a) * d * f) / zq, (-Math.cos(a) * d * f) / zq);
    if ((x < 0 || x > 127 || y < 0 || y > 63) && (u < 0 || u > 127 || v < 0 || v > 63)) continue;
    const loin = Math.hypot(x - CX, y - CY), g = mel(4, 12, borne((loin - 12) / 45)) * borne((loin - 11) / 5) * borne((FOND - z) / 3); if (g < 2.5) continue;
    const l = Math.hypot(x - u, y - v); if (T.hd) { if (l < 0.6) rondPlein(T, x, y, mel(0.3, 0.6, borne((loin - 10) / 60)), g); else { const q = (s) => [mel(u, x, s), mel(v, y, s)], e = mel(0.6, 1.15, borne((loin - 10) / 70)); T.trait([q(0), q(1)], g * 0.3, { e: e * 0.7 }); T.trait([q(0.4), q(1)], g * 0.6, { e: e * 0.85 }); T.trait([q(0.75), q(1)], g, { e }); } } else if (l < 1.3) T.pt(x, y, g); else T.trait([[u, v], [x, y]], (s) => mel(0, g, s));
    if (ch < 2 && i % 7 === 0 && loin > 16 && l < 3) { const e = 13 * Math.exp(-ch); if (T.hd) { etoile(T, x, y, 1 + 2.4 * Math.exp(-ch * 0.8), 6 + 9 * Math.exp(-ch)); continue; } T.pt(x, y, 15); for (const [m, n] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) T.pt(x + m, y + n, e); }
  }
  // la galaxie, au bout
  const force = k.force * Math.exp(-k.age * 0.6), rg = mel(8, 9, energie) + 1.5 * force;
  if (T.hd) { // deux bras continus, une poussière d'étoiles, un cœur
    const bras = (b, u, de = 0) => { const a = (b / 2 + u * 0.62 - p / 64) * TOUR, r = u * rg * 1.05 + de; return vu(Math.sin(a) * r, -Math.cos(a) * r * 0.45 + Math.sin(a) * r * 0.22); };
    for (const b of [0, 1]) { for (const [u0, u1, n] of [[0.12, 0.45, 12], [0.4, 0.75, 8], [0.7, 1.05, 5]]) T.trait(Array.from({ length: 14 }, (_, i) => bras(b, mel(u0, u1, i / 13))), n + 2 * force, { e: 0.8 }); for (let j = 0; j < 15; j++) { const u = mel(0.2, 1.1, hasard(j, 41 + b)), [x, y] = bras(b, u, 2.2 * (hasard(j, 43 + b) - 0.5)); rondPlein(T, x, y, mel(0.2, 0.42, hasard(j, 45 + b)), mel(12, 6, u) + 2 * force); } }
    rondPlein(T, CX, CY, 0.8 + 0.3 * force, 15); if (force > 0.05) etoile(T, CX, CY, 1.2 + 4.5 * force, 15 * borne(force * 1.6));
  } else for (let b = 0; b < 2; b++) for (let j = 0; j < 9; j++) { const u = (j + 1) / 9, a = (b / 2 + u * 0.62 - p / 64) * TOUR, r = u * rg; const [x, y] = vu(Math.sin(a) * r, -Math.cos(a) * r * 0.45 + Math.sin(a) * r * 0.22); T.pt(x, y, mel(13, 4, u) + 2 * force); }
  if (!T.hd) T.pt(CX, CY, 15); if (!T.hd && force > 0.35) for (const [m, n] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) T.pt(CX + m, CY + n, 15 * force);
  const plan = (x, y, r) => [x + r * co, y - r * 0.3 + r * si];
  // les astres : du plus loin au plus près, le plus proche cache les autres
  const L = [];
  ASTRES.forEach((A, i) => { if (A && i < nb && (jouent[i] ?? 1)) for (const q of A.notes ?? NOTES[A.nom]) for (let m = -1; m <= 2; m++) { const pq = q.p + 16 * m, z = PRES + route(pq) - ici; if (z > 0.35 && z < 9.5) L.push({ A, i, q, z, zq: z + ici - avant, age: p - pq }); } });
  L.sort((a, b) => b.z - a.z);
  for (const { A, i, q, z, zq, age } of L) {
    const a = (A.a + 0.075 * borne((q.n - A.mi) / A.et, -1, 1)) * TOUR, d = A.d * (0.9 + 0.2 * hasard(q.p, i)), [x, y] = vu((Math.sin(a) * d) / z, (-Math.cos(a) * d) / z), pres = borne((9.5 - z) / 3), g = age >= 0 ? 15 : mel(5, 10, borne(1.2 - z / 7)) * pres; if (g < (T.hd ? 1.5 : 3)) continue;
    if (T.hd && i !== 3) { // en grand, chaque astre a sa surface
      const r = (i === 1 ? 17 + 8 * q.f : i === 2 ? 9 + 6 * q.f : 13 + 5 * q.f) / z, fin = { e: 0.75 }, B = arc(x, y, r); if (r < 0.9) { rondPlein(T, x, y, r * 0.7, g); continue; }
      if (i === 2) { etoile(T, x, y, r, g); if (r > 3) etoile(T, x, y, r * 0.42, g * 0.8, TOUR / 8); continue; }
      if (i === 0) { const an = arc(x, y, r * 2, r * 0.56, 0, 1, -0.06), a2 = arc(x, y, r * 1.62, r * 0.43, 0, 1, -0.06), av = (P) => P.slice(Math.floor(P.length * 0.25), Math.ceil(P.length * 0.75) + 1); T.trait(an, g * 0.8); if (r > 3) T.trait(a2, g * 0.45, fin); T.cacher(B); if (r > 3) for (const [h, w] of [[-0.45, 0.4], [0.62, 0.35]]) { const l = Math.sqrt(1 - h * h) * 0.94; T.trait(Array.from({ length: 13 }, (_, m) => { const s = mel(-l, l, m / 12); return [x + r * s, y + r * (h + 0.13 * (1 - (s / l) ** 2) - s * 0.36)]; }).filter(([X, Y]) => Math.hypot(X - x, Y - y) < r * 0.98), g * w, fin); } T.trait(B, g); if (r > 3) T.trait(av(a2), g * 0.6, fin); T.trait(av(an), g); continue; }
      if (i === 1) { T.cacher(B); if (r > 2.5) { for (const [u, v, s, n] of [[-0.32, -0.28, 0.23, 0.6], [0.36, 0.3, 0.16, 0.6], [0.3, -0.45, 0.1, 0.45], [-0.35, 0.42, 0.12, 0.45], [-0.02, 0.08, 0.07, 0.4]]) { const o = Math.hypot(u, v), c = ovale(x + r * u, y + r * v, r * s, r * s * Math.sqrt(1 - o * o * 0.8), Math.atan2(v, u) / TOUR + 0.25); T.trait(c, g * n, fin); if (r > 7) T.trait(arc(x + r * u, y + r * v, r * s * 0.66, r * s * 0.62, 0.5, 0.86), g * n * 0.6, fin); } T.trait(arc(x, y, r * 0.88, r * 0.88, 0.3, 0.47), g * 0.4, fin); } T.trait(B, g); continue; }
      const c = [4, 6, 3][i - 5], w = (p / 32) * TOUR * (i % 2 ? 1 : -1), S = Array.from({ length: c + 1 }, (_, m) => [x + r * Math.sin((m / c) * TOUR + w), y - r * Math.cos((m / c) * TOUR + w)]), I = S.map(([X, Y]) => [mel(x, X, 0.42), mel(y, Y, 0.42)]); T.cacher(S); if (r > 2) { T.trait(I, g * 0.6, fin); for (let m = 0; m < c; m++) T.trait([I[m], S[m]], g * 0.45, fin); } T.trait(S, g); continue; // un cristal taillé
    }
    if (i === 0) { const r = (13 + 5 * q.f) / z; if (r < 1.6) { T.pt(x, y, g); continue; } if (r < 2.7) { T.rond(x, y, r * 0.8, g); T.trait([plan(x, y, -r * 2), plan(x, y, r * 2)], g); continue; } const an = arc(x, y, r * 1.9, r * 0.55, 0, 1, -0.06), m = an.length; T.trait(an, g * 0.8); T.cacher(arc(x, y, r)); T.trait(arc(x, y, r), g); T.trait(an.slice(Math.floor(m * 0.25), Math.floor(m * 0.76)), g); }
    else if (i === 1) { const r = (17 + 8 * q.f) / z; if (r < 1.7) { T.pt(x, y, g); continue; } const b = arc(x, y, r); T.cacher(b); T.trait(b, g); if (r > 6) { T.rond(x - r * 0.3, y - r * 0.25, r * 0.22, g * 0.55); T.rond(x + r * 0.35, y + r * 0.3, r * 0.16, g * 0.55); } }
    else if (i === 2) { const r = (9 + 6 * q.f) / z; T.pt(x, y, g); if (r > 0.9) { T.trait([[x - r, y], [x + r, y]], (s) => g * (1 - Math.abs(2 * s - 1) * 0.6)); T.trait([[x, y - r], [x, y + r]], (s) => g * (1 - Math.abs(2 * s - 1) * 0.6)); } }
    else if (i > 4) { const r = (13 + 5 * q.f) / z; if (r < 1.6) { T.pt(x, y, g); continue; } const c = [4, 6, 3][i - 5], w = (p / 32) * TOUR * (i % 2 ? 1 : -1), F = Array.from({ length: c + 1 }, (_, m) => [x + r * Math.sin((m / c) * TOUR + w), y - r * Math.cos((m / c) * TOUR + w)]); T.cacher(F); T.trait(F, g); if (r > 4) T.trait(F.map(([X, Y]) => [mel(x, X, 0.45), mel(y, Y, 0.45)]), g * 0.55); }
    else { const [u, v] = vu((Math.sin(a) * d) / (zq + 1.8), (-Math.cos(a) * d) / (zq + 1.8)), r = borne(6 / z, 0, 3); if (T.hd) { for (const e of [-1, -0.35, 0.35, 1]) { const A = [x + e * r * 0.95 * co, y - e * r * 0.75], Z = [u - e * r * 0.15, v + e * r * 0.1], P = Array.from({ length: 17 }, (_, m) => { const s = m / 16; return [mel(A[0], Z[0], s), mel(A[1], Z[1], s) + e * r * 0.22 * Math.sin(s * 7 + p * 0.8) * s]; }), c = Math.abs(e) > 0.5 ? 1 : 0.55; T.trait(P.slice(0, 9), g * c, { e: 0.8 }); T.trait(P.slice(8), g * c * 0.45, { e: 0.7 }); } const O = arc(x, y, Math.max(0.6, r)); T.cacher(O); T.trait(O, g); if (r > 1.5) rondPlein(T, x, y, r * 0.3, g); continue; }
      for (const e of r > 1.8 ? [-1, 1] : [0]) T.trait([[x + e * r * 0.9 * co, y - e * r * 0.7], [u, v]], (s) => mel(g, 2, s)); if (r > 1) { T.cacher(arc(x, y, r)); T.rond(x, y, r, g); } else T.pt(x, y, g); }
  }
}

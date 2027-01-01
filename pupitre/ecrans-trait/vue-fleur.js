// LE LIVE EN IMAGES : elle nage sur le dos, vue d'en haut, ses huit bras en étoile, comme dans un ballet. Un bras par piste,
// toujours au même endroit : il se déroule quand elle joue, et frémit jusqu'au bout à chaque note ; muet, il reste enroulé
// près d'elle, comme une fougère. Le kick ouvre toute la fleur et pousse un rond dans l'eau, la caisse en jette un second
// en pointillé, les charleys sont des gouttes au bord.
import { arc, borne, grille, lisse, mel, TOUR } from './toile.js';
import { regard } from './poulpe.js';
import { DONNEES, morceau } from './vue-danse.js';
import { secondes } from './musique.js';

const RIEN = { nom: '' }, X = 64, Y = 32;
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'la pieuvre en fleur, vue d’en haut',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: DONNEES,
  repos: { v: [0, 0, 0, 0], nb: 5, scenes: ['BREAK', 'DROP'], t: secondes(9.8) },
  tourne: { t: secondes(28.9) },
  boucle: 32,
};
/** La place de chaque piste autour d'elle, en huitièmes de tour : les premières s'écartent le plus. */
const PLACES = [6, 2, 0, 4, 7, 1, 3, 5];

export function dessiner(T, etat, t) {
  const { nb = 5 } = etat, { p, u, K, bat, pistes } = morceau(etat, t), kick = bat(0, 0.55), caisse = Math.max(bat(1, 0.5), bat(4, 0.5)), fete = Math.max(0, ...pistes.filter((q) => q.kit).map((q) => q.eveil));
  const tourne = 0.03 * Math.sin(u * TOUR), large = 1.85; // l'eau est vue un peu en biais : les ronds y sont des ovales
  // les ronds du kick, ceux de la caisse, et au calme, un seul, très lent
  for (const c of K[0]) if (c.a < 6) { const k = c.a / 6, r = mel(11, 38, 1 - (1 - k) ** 1.6); T.trait(arc(X, Y, r * large, r), 9 * c.q * (1 - k)); }
  for (const c of [...K[1], ...K[4]]) if (c.a < 6) { const k = c.a / 6, r = mel(16, 36, 1 - (1 - k) ** 1.6); T.trait(arc(X, Y, r * large, r), 14 * c.q * (1 - k), T.hd ? { tirets: [2.2, 4.8, 0], e: 1.1 } : { tirets: [2, 5, 0] }); }
  if (T.hd) for (const c of K[0]) if (c.a > 0.8 && c.a < 7) { const k = (c.a - 0.8) / 6.2, r = mel(14, 34, 1 - (1 - k) ** 1.6); T.trait(arc(X, Y, r * large, r), 5 * c.q * (1 - k), { e: 0.75 }); }
  if (fete < 1) { const k = (p / 16) % 1, r = mel(12, 36, k); T.trait(arc(X, Y, r * large, r), 6 * (1 - fete) * Math.sin(k * Math.PI)); }
  // les gouttes : seize autour, les charleys les allument
  for (const [f, z] of [[2, 1], [3, 0], [7, 2]]) for (const c of K[f]) { const g = 15 * c.q * Math.exp(-c.a * (f === 3 ? 0.4 : 0.8)); if (g < 1.5) continue; for (let j = 0; j < 16; j++) { if (f !== 3 && j % 4 !== z) continue; const a = ((j + 0.5) / 16) * TOUR, d = 29 + 1.5 * c.a; if (T.hd) { const X1 = X + Math.sin(a) * d * 2, Y1 = Y - Math.cos(a) * d, r = 0.7 + 0.7 * c.a; T.trait(arc(X1, Y1, r * 1.5, r), g, { e: 0.8 }); if (c.a < 1.5) T.trait([[X1, Y1]], g, { e: 1.2 }); continue; } const x = grille(X + Math.sin(a) * d * 2), y = grille(Y - Math.cos(a) * d); T.pt(x, y, g); T.pt(x + 1, y, g * 0.6); T.pt(x, y + 1, g * 0.6); } }
  // d'un seul trait : de chaque bras, un bord vers le bout, l'autre pour revenir ; dans l'ordre où ils sont autour d'elle
  const R = 11 - 0.8 * kick, contour = [], gris = [];
  for (let v = 0; v < 8; v++) {
    const i = PLACES.indexOf(v), q = pistes[i], a0 = (v / 8 + 1 / 16 + tourne) * TOUR, ev = q ? q.eveil : 0, e = q ? q.e * ev : 0, ouvre = borne(ev * (0.3 + 0.45 * e + 0.4 * kick));
    const cote = Math.abs(Math.sin(a0)), long = mel(12, mel(24, 54, cote), ouvre), sens = v < 4 ? 1 : -1, n = T.hd ? 84 : 30, A = [], B = [], w0 = 2.9;
    let x = X + Math.sin(a0) * R * 1.08, y = Y - Math.cos(a0) * R;
    for (let k = 0; k <= n; k++) {
      const s = k / n, cap = a0 + sens * mel(2.6, 0.35, lisse(ouvre * 1.3)) * s ** 1.6 + mel(0.08, 0.42, e) * Math.sin((s * 1.1 - p / 8 + i * 0.3) * TOUR) * lisse(s * 2);
      let b = 0; if (q) for (const w of q.notes) if (w.a < 5) b += 2.6 * w.q * ev * Math.exp(-(((s - 0.05 - w.a / 4.5) / 0.12) ** 2)) * lisse(s * 4);
      const w = w0 * (1 - s) ** 0.75 * mel(1, 0.8, s), c = Math.cos(cap), z = Math.sin(cap); A.push([x + c * (b - w), y + z * (b - w)]); B.push([x + c * (b + w), y + z * (b + w)]); x += (z * long) / n; y -= (c * long) / n;
    }
    if (T.hd) { A.splice(0, 5); B.splice(0, 5); }
    contour.push(...A, ...B.reverse(), [X + Math.sin(((v + 1) / 8 + tourne) * TOUR) * R * 0.95, Y - Math.cos(((v + 1) / 8 + tourne) * TOUR) * R * 0.88]); gris.push([[...A, ...B], q ? mel(6.5, 9.5, ev) + 5.5 * e : 5.5]);
  }
  T.cacher(contour); for (const [P, g] of gris) T.trait(P, g);
  gris.forEach(([P], v) => { const a = P[P.length - 1], b = gris[(v + 1) % 8][0][0]; const m = ((v + 1) / 8 + tourne) * TOUR; if (T.hd) { const q = [X + Math.sin(m) * R * 0.8, Y - Math.cos(m) * R * 0.76], g0 = gris[v][1], g1 = gris[(v + 1) % 8][1]; T.trait(Array.from({ length: 15 }, (_, i) => { const t = i / 14, u = 1 - t; return [u * u * a[0] + 2 * u * t * q[0] + t * t * b[0], u * u * a[1] + 2 * u * t * q[1] + t * t * b[1]]; }), (s) => Math.round(mel(g0, g1, s))); return; } T.trait([a, [X + Math.sin(m) * R * 0.95, Y - Math.cos(m) * R * 0.88], b], Math.max(gris[v][1], gris[(v + 1) % 8][1]) * 0.9); });
  // ses yeux, qui nous regardent
  const clos = fete < 0.5, dx = 1.2 * Math.sin((p / 16) * TOUR); if (T.hd) { regard(T, { x: X + dx, y: Y + 14.5, r: 11 }, clos ? 'clos' : caisse > 0.6 ? 'rire' : 'ouverts', { ecart: 4.2 }); return; } for (const s of [-1, 1]) { const x = grille(X + s * 4 + dx), y = Y; if (clos) T.trait([[x - 1, y], [x + 1, y]], 15); else for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) T.pt(x - (s > 0 ? 0 : 1) + i, y - 1 + j, 15); }
}

// LIVE, en images, avec elle : la nage. Une poussée par kick : elle ouvre les bras, les referme d'un coup, file, et plane.
// La mélodie est son chemin : plus la note est haute, plus elle nage haut. Sous elle défile le fond : une dune par note de
// basse, des algues qui se dressent sur les accords, un coquillage qui s'ouvre sur sa perle à chaque caisse. L'arpège est
// du plancton qui s'allume autour d'elle, le charley une grappe de bulles. Les pistes en plus (de la sixième à la
// huitième) sont ses petites, qui nagent devant elle et donnent leur coup de reins quand elles jouent.
import { arc, bezier, borne, grille, hasard, lisse, mel } from './toile.js';
import { nageuse } from './poulpe.js';
import { frappe, note, NOTES, pas, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'la pieuvre nage',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nb', quoi: 'le nombre de pistes, huit au plus', quand: 'quand il change' },
    { cle: 'jouent', quoi: 'les pistes qui jouent (vrai ou faux, une par piste)', quand: 'quand la scène change' },
    { cle: 'energie', quoi: 'l’énergie de la scène, de 0 à 1 : la force des poussées, sa taille', quand: 'quand elle change' },
    { cle: 'notes', quoi: 'les notes de chaque piste, une mesure d’avance : hauteur, longueur, force, pas', quand: 'à chaque mesure' },
    { cle: 'coups', quoi: 'les coups de kick, de caisse et de charley, une mesure d’avance', quand: 'à chaque mesure' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nb: 5, jouent: SCENES[1].jouent, energie: 0.2, t: secondes(6.6) },
  tourne: { jouent: SCENES[6].jouent, energie: 1, t: secondes(12.7) },
  boucle: 32,
};

const mod = (a, b) => ((a % b) + b) % b, TOUR = 2 * Math.PI;
/** En haute définition : une étoile à quatre branches fines, et un point de la taille qu'on veut. */
const etoile = (T, x, y, r, n, rot = 0) => { const P = []; for (let k = 0; k < 4; k++) { const a = k * TOUR / 4 + rot, b = a + TOUR / 4; for (let j = 0; j < 8; j++) { const u = j / 8, v = 1 - u, c = 0.09 * 2 * u * v; P.push([x + r * (v * v * Math.sin(a) + u * u * Math.sin(b) + c * (Math.sin(a) + Math.sin(b))), y - r * (v * v * Math.cos(a) + u * u * Math.cos(b) + c * (Math.cos(a) + Math.cos(b)))]); } } P.push(P[0]); T.trait(P, n, { e: 0.6 }); rondPlein(T, x, y, Math.max(0.35, r * 0.13), n); };
const rondPlein = (T, x, y, r, n) => T.trait([[x, y]], n, { e: (2 * r) / mel(0.56, 0.84, borne(n / 15)) });
/** Un petit ovale bien rond, même minuscule. */
const ovale = (cx, cy, rx, ry = rx, rot = 0) => Array.from({ length: 29 }, (_, i) => { const a = (i / 28) * 2 * Math.PI, u = Math.sin(a) * rx, v = -Math.cos(a) * ry, c = Math.cos(rot * 2 * Math.PI), s = Math.sin(rot * 2 * Math.PI); return [cx + u * c - v * s, cy + u * s + v * c]; });
/** Ce que jouent la sixième, la septième et la huitième piste, dans la démonstration : les pas de leurs notes. */
const AUTRES = [[0, 8], [2, 6, 11], [4, 7, 12, 15]];
const dernier = (P, p) => Math.min(...P.map((s) => mod(p - s, 16)));

export function dessiner(T, { nb = 5, jouent, energie }, t) {
  const p = mod(pas(t), 32), kit = jouent[4], k = kit ? frappe(0, t) : { age: 99, force: 0 }, ca = kit ? frappe(1, t) : { age: 99, force: 0 };
  // la nage : on file à chaque kick, on plane ensuite ; le fond défile de même
  const file = kit ? mel(0.35, 0.8, energie) : 0, route = (q) => { const n = Math.floor(q / 4), u = q / 4 - n; return 4 * (n + mel(u, 1 - (1 - u) ** 3, file)); }, ici = route(p), V = 6, X0 = 66;
  const passe = (liste, v, marge, f) => { for (let m = -4; m <= 4; m++) for (const q of liste) { const s = typeof q === 'number' ? q : q.p, x = X0 + (route(s + 16 * m) - ici) * v; if (x > -marge && x < 128 + marge) f(x, p - s - 16 * m, q); } };
  // la surface, loin au-dessus : quelques reflets
  for (let i = 0; i < 6; i++) { const x = mod(i * 27 - ici * 2, 160) - 16, l = 5 + 6 * hasard(i, 5); if (T.hd) { for (const [d, n] of [[0, 5], [1.7, 3.5]]) T.trait(Array.from({ length: 21 }, (_, j) => { const u = j / 20; return [x - 3 + u * (l + 6) + d * 2, 1 + d + (i % 2) + 0.55 * Math.sin(u * 9 + (p / 8) * TOUR + i)]; }), n, { e: 0.8 }); continue; } T.trait([[x, 1 + (i % 2)], [x + l, 1 + (i % 2)]], 4); }
  // le fond : une dune par note de basse
  const D = []; if (jouent[1]) passe(NOTES.BASS, V, 30, (x, age, q) => D.push([x + 4, q.f * mel(5, 9, energie), age]));
  const sol = (x) => { let h = 0; for (const [c, a] of D) h = Math.max(h, a * Math.exp(-(((x - c) / 9) ** 2))); return 62 - h; }, bs = jouent[1] ? note('BASS', t) : { age: 99 };
  // les algues : trois par accord, dressées quand il sonne
  if (jouent[0]) passe(NOTES.CHORDS, V, 12, (x, age, q) => { const e = age < 0 ? 0 : Math.exp(-Math.max(0, age - q.l * 0.5) * 0.4); for (const d of [-3, 3]) { const h = (mel(10, 15, energie) + 5 * e) * (d < 0 ? 0.7 : 1), y0 = sol(x + d), n = mel(4.5, 13, e); if (T.hd) { const q = (u) => [x + d - 3 * u * u + mel(2.2, 1.1, e) * u * Math.sin(u * 5 - (p / 4) * TOUR), y0 + 1 - h * u]; T.trait(Array.from({ length: 25 }, (_, i) => q(i / 24)), n, { e: 0.9 }); for (let i = 1; i < 7; i++) { const u = i / 7, [a, b] = q(u), c = i % 2 ? 1 : -1, l = 2.3 * (1.15 - u * 0.6); T.trait(bezier([a, b], [a + c * l * 0.5, b + 0.1], [a + c * l, b - l * 0.35], [a + c * l * 0.95, b - l], 6), n * 0.75, { e: 0.75 }); } continue; } T.trait(Array.from({ length: 11 }, (_, i) => { const u = i / 10; return [x + d - 3 * u * u + mel(2.2, 1.1, e) * u * Math.sin(u * 5 - (p / 4) * TOUR), y0 - h * u]; }), mel(4.5, 13, e)); } });
  const F = []; for (let x = -1; x <= 128; x += T.hd ? 0.75 : 1.5) F.push([x, sol(x)]); T.cacher([...F, [129, 70], [-2, 70]]); T.trait(F, (_, x) => mel(5, 14, Math.exp(-bs.age * 0.5) * borne(1 - Math.abs(x - X0) / 14)));
  // un coquillage par caisse
  if (kit) passe([4, 12], V, 10, (x, age) => {
    const o = age < 0 ? 0 : lisse(age / 0.5) * Math.exp(-Math.max(0, age - 1.5) * 0.5), X = grille(x) - 1, y = Math.min(61, sol(X)) - 1, g = mel(7, 15, o), haut = arc(X, y, 5.5, 4.5, -0.25, 0.25).map(([a, b]) => { const c = Math.cos(-o * 0.9), s = Math.sin(-o * 0.9), u = a - (X - 5.5), v = b - y; return [X - 5.5 + u * c - v * s, y + u * s + v * c]; });
    if (T.hd) { // une coquille Saint-Jacques : ses côtes partent de la charnière, une perle dedans
      const cx = X - 5.2, cy = y + 0.6, an = -o * 0.85, q = (a, d) => { const u = 5.4 + d * 5.6 * Math.sin(a), v = -d * 5 * Math.cos(a), c = Math.cos(an), s = Math.sin(an); return [cx + u * c - v * s, cy + u * s + v * c]; }, tour = Array.from({ length: 49 }, (_, i) => { const a = mel(-Math.PI / 2, Math.PI / 2, i / 48); return q(a, 1 + 0.045 * Math.cos(i * Math.PI / 4)); }), bas = Array.from({ length: 21 }, (_, i) => { const a = mel(-Math.PI / 2, Math.PI / 2, i / 20); return [cx + 5.4 + 5.6 * Math.sin(a), cy + 2.7 * Math.cos(a)]; });
      T.cacher([...bas, bas[0]]); T.trait(bas, g); for (const a of [-0.9, -0.3, 0.3, 0.9]) T.trait([[cx + 5.4 + 2 * Math.sin(a), cy + 0.7], [cx + 5.4 + 5.2 * Math.sin(a), cy + 2.4 * Math.cos(a)]], g * 0.5, { e: 0.7 });
      T.cacher([...tour, tour[0]]); T.trait([...tour, tour[0]], g); for (const a of [-1, -0.6, -0.2, 0.2, 0.6, 1]) T.trait([q(a * 0.5, 0.12), q(a * 1.1, 0.93)], g * 0.5, { e: 0.7 });
      if (o > 0.12) { const R = 1.15 * borne(o * 1.6), py = cy - 0.9 - 0.5 * o; T.cacher(arc(cx + 6.6, py, R)); T.trait(ovale(cx + 6.6, py, R), 15); T.trait(arc(cx + 6.6, py, R * 0.5, R * 0.5, 0.75, 0.98), 15, { e: 0.6 }); if (o > 0.6) etoile(T, cx + 8.4, py - 1.8, 2.2 * o, 13 * o); } return;
    }
    T.cacher([...haut, haut[0]]); T.trait([[X - 5.5, y], [X - 3, y + 2.5], [X + 3, y + 2.5], [X + 5.5, y]], g); T.trait([...haut, haut[0]], g); if (o > 0.25) { T.pt(X, y - 1, 15); T.pt(X + 1, y - 1, 15); T.pt(X, y - 2, 15); T.pt(X + 1, y - 2, 15); }
  });
  // sa hauteur : la mélodie, sinon une longue vague
  const r = mel(8.5, 12, energie), haut = (q) => { const n = [...NOTES.MELODY].map((z) => ({ ...z, age: mod(q - z.p, 16) })).sort((a, b) => a.age - b.age), h = (z) => 38 - (z.n - 69) * 2.4; return jouent[3] ? mel(h(n[1] ?? n[0]), h(n[0]), lisse(n[0].age / 2.5)) : 27 + 3 * Math.sin((q / 32) * TOUR); };
  const u4 = mod(p, 4), pousse = kit ? k.force : 0, elan = kit ? (u4 < 1.1 ? mel(1, 0, lisse(u4 / 1.1)) : lisse((u4 - 1.1) / 2.9)) : 0.5 + 0.3 * Math.sin((p / 8) * TOUR), avance = pousse * mel(4, 13, energie) * lisse(u4 / 1.3) * (1 - lisse((u4 - 1) / 3));
  // les petites : une par piste au-delà de cinq
  for (let i = 5; i < nb; i++) { const joue = jouent[i] ?? 1, a = joue ? dernier(AUTRES[i - 5], p) : 99, y = haut(p + 1.2 * (i - 4)) + [-9, 10, 0][i - 5], x = [104, 107, 117][i - 5] + 6 * lisse(a / 0.8) * Math.exp(-a * 0.5); nageuse(T, { x, y: borne(y, 7, 52), r: 4.4, rot: 0.25 }, { elan: Math.exp(-a * 0.8), phase: p / 4, long: 20, n: mel(8, 15, Math.exp(-a * 0.5)), humeur: joue ? 'ouverts' : 'clos' }); }
  // les bulles du charley : elles sortent de ses bras et montent
  const y0 = haut(p), x0 = (nb > 5 ? 50 : 58) + avance, C = { x: x0, y: y0, r, rot: 0.25 - 0.035 * borne((haut(p - 1) - haut(p + 0.4)) / 6, -1.5, 1.5) };
  if (kit) passe([2, 6, 10, 14], V, 20, (x, age, s) => { if (age < 0 || age > 7) return; for (let j = 0; j < Math.round(mel(2, 4, energie)); j++) { const R = [2.6, 0.8, 2, 1.5][j], bx = x - 24 + [0, 5, -7, 8][j] + 1.2 * Math.sin(age * 1.4 + j), by = haut(p - age) + [0, 2, 7, -5][j] - age * (3 + R * 1.4), g = 14 * borne((7 - age) / 4) * borne(age * 3); if (g < 3) continue; if (T.hd) { const q = Math.max(0.45, R * lisse(age / 0.8 + 0.4)); T.trait(ovale(bx, by, q), g, { e: 0.85 }); if (q > 1) T.trait(arc(bx, by, q * 0.62, q * 0.62, 0.77, 0.97), g * 0.75, { e: 0.7 }); continue; } if (R < 1) T.pt(bx, by, g); else T.rond(bx, by, R * lisse(age / 0.8 + 0.4), g); } });
  // le plancton de l'arpège
  if (jouent[2]) passe(NOTES.ARP, V, 6, (x, age, q) => { const e = age < 0 ? 0 : Math.exp(-age * 0.7), X = grille(x + 24), y = grille(58 - (q.n - 62) * 3.1), g = mel(5, 15, e), l = Math.round(3 * e * mel(0.6, 1.2, energie)); if (T.hd) { if (e > 0.12) etoile(T, X, y, 0.8 + 3.6 * e * mel(0.7, 1.2, energie), g); else rondPlein(T, X, y, 0.42, g); return; } T.pt(X, y, g); if (l > 0) { T.trait([[X - l, y], [X + l, y]], g * 0.8); T.trait([[X, y - l], [X, y + l]], g * 0.8); } });
  nageuse(T, C, { elan: elan * mel(0.6, 1.1, energie), phase: p / 4, long: mel(25, 30, 1 - elan), cache: true, humeur: ca.age < 1.2 && energie > 0.5 ? 'clos' : 'ouverts', dv: 2 });
}

// LIVE, en images, avec elle : une sortie dans l'espace. En scaphandre au bout de son cordon, au-dessus de la Terre. Chaque
// kick la pousse d'un coup, et elle tourne un peu plus : au plus fort, un tour entier en deux mesures, un huitième par
// kick. La basse court dans le cordon, du vaisseau jusqu'à elle ; les accords lèvent des aurores sur l'horizon ; l'arpège
// allume les étoiles l'une après l'autre ; la mélodie est une étoile filante, à sa hauteur ; la caisse fait briller son
// casque ; le charley, les villes en bas. Les pistes en plus sont des satellites : ils émettent quand elles jouent.
import { arc, bezier, borne, grille, hasard, lisse, mel } from './toile.js';
import { nageuse, place } from './poulpe.js';
import { frappe, note, NOTES, pas, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'la pieuvre dans l’espace',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nb', quoi: 'le nombre de pistes, huit au plus', quand: 'quand il change' },
    { cle: 'jouent', quoi: 'les pistes qui jouent (vrai ou faux, une par piste)', quand: 'quand la scène change' },
    { cle: 'energie', quoi: 'l’énergie de la scène, de 0 à 1 : au-dessus de la moitié, elle tourne sur elle-même', quand: 'quand elle change, au début d’une mesure' },
    { cle: 'notes', quoi: 'chaque note de chaque piste : hauteur, longueur, force, pas', quand: 'à chaque note' },
    { cle: 'coups', quoi: 'chaque coup de kick, de caisse et de charley, sa force', quand: 'à chaque coup' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nb: 5, jouent: SCENES[1].jouent, energie: 0.2, t: secondes(6.8) },
  tourne: { jouent: SCENES[6].jouent, energie: 1, t: secondes(5.2) },
  boucle: 32,
};

const mod = (a, b) => ((a % b) + b) % b, TOUR = 2 * Math.PI, TERRE = [46, 156, 104];
/** En haute définition : une étoile à quatre branches fines, et un point de la taille qu'on veut. */
const etoile = (T, x, y, r, n, rot = 0) => { const P = []; for (let k = 0; k < 4; k++) { const a = k * TOUR / 4 + rot, b = a + TOUR / 4; for (let j = 0; j < 8; j++) { const u = j / 8, v = 1 - u, c = 0.09 * 2 * u * v; P.push([x + r * (v * v * Math.sin(a) + u * u * Math.sin(b) + c * (Math.sin(a) + Math.sin(b))), y - r * (v * v * Math.cos(a) + u * u * Math.cos(b) + c * (Math.cos(a) + Math.cos(b)))]); } } P.push(P[0]); T.trait(P, n, { e: 0.6 }); rondPlein(T, x, y, Math.max(0.35, r * 0.13), n); };
const rondPlein = (T, x, y, r, n) => T.trait([[x, y]], n, { e: (2 * r) / mel(0.56, 0.84, borne(n / 15)) });
/** Ce que jouent la sixième, la septième et la huitième piste, dans la démonstration : les pas de leurs notes. */
const AUTRES = [[0, 8], [2, 6, 11], [4, 7, 12, 15]], SATELLITES = [[45, 6], [18, 36], [114, 38]];

export function dessiner(T, { nb = 5, jouent, energie }, t) {
  const p = mod(pas(t), 32), kit = jouent[4], k = kit ? frappe(0, t) : { age: 99, force: 0 }, ca = kit ? frappe(1, t) : { age: 99, force: 0 }, ch = kit ? frappe(2, t).age : 99, plein = energie > 0.5;
  // les étoiles ; l'arpège en allume une par note
  for (let i = 0; i < (T.hd ? 46 : 22); i++) if (T.hd) rondPlein(T, 127 * hasard(i, 21), 42 * hasard(i, 22), mel(0.18, 0.5, hasard(i, 23) ** 2), i % 3 ? 5 : 8); else T.pt(127 * hasard(i, 21), 40 * hasard(i, 22), i % 3 ? 4 : 7);
  if (jouent[2]) NOTES.ARP.forEach((q, i) => { const e = Math.exp(-mod(p - q.p, 16) * 0.55), x = [36, 50, 92, 120, 108, 62, 30, 122][i % 8], y = [10, 27, 6, 14, 28, 5, 24, 44][i % 8], l = Math.round(mel(3, 5, energie) * e); if (T.hd) { if (e > 0.06) etoile(T, x, y, 0.8 + mel(3, 5, energie) * e, mel(6, 15, e)); else rondPlein(T, x, y, 0.5, 6); return; } T.pt(x, y, mel(6, 15, e)); if (l > 0) { T.trait([[x - l, y], [x + l, y]], (s) => 15 * e * (1.1 - Math.abs(2 * s - 1))); T.trait([[x, y - l], [x, y + l]], (s) => 15 * e * (1.1 - Math.abs(2 * s - 1))); } });
  // l'étoile filante de la mélodie
  if (jouent[3]) { const m = note('MELODY', t), u = borne(m.age / 2.4), y = 30 - (m.n - 69) * 2.8, x = 128 - 74 * lisse(u); if (u < 1) T.trait([[x, y + 8 * u], [x + 26 * Math.sin(Math.PI * u) + 3, y + 8 * u - 5 * Math.sin(Math.PI * u) - 0.5]], (s) => mel(15, 0, s) * borne((1 - u) * 3)); }
  // la Terre, ses aurores, ses villes
  const [tx, ty, tr] = TERRE, a = jouent[0] ? note('CHORDS', t) : { age: 99, f: 0, l: 1 }, ea = a.f * lisse(a.age / 0.6) * Math.exp(-Math.max(0, a.age - a.l * 0.6) * 0.45);
  T.cacher(arc(tx, ty, tr)); T.trait(arc(tx, ty, tr, tr, -0.2, 0.2), mel(8, 12, ea));
  if (ea > 0.08) for (const z of [1, 2]) { const h = mel(3, 5.5, energie) * z * mel(0.5, 1, ea), V = Array.from({ length: T.hd ? 145 : 49 }, (_, j) => { const i = T.hd ? j / 3 : j, an = mel(-0.1, 0.125, i / 48), q = tr + h + mel(0.6, 1.5, energie) * z * Math.sin(i * 0.8 + z * 2 - (p / 8) * TOUR); return [tx + Math.sin(an * TOUR) * q, ty - Math.cos(an * TOUR) * q]; }); T.trait(V, (s) => mel(2, z === 1 ? 13 : 9, ea) * Math.sin(Math.PI * s) ** 0.6); }
  for (let i = 0; i < 24; i++) { const an = mel(-0.085, 0.1, (i + hasard(i, 31)) / 24), q = tr - 3 - 8 * hasard(i, 32) * (1 - Math.abs(i / 12 - 1) * 0.7), x = tx + Math.sin(an * TOUR) * q, y = ty - Math.cos(an * TOUR) * q, e = (i % 3 === Math.floor(p / 4) % 3 ? 1 : 0.35) * Math.exp(-ch * 0.7); if (T.hd) { for (let j = 0; j < 4; j++) rondPlein(T, x + (j ? 2.6 * (hasard(i, 51 + j) - 0.5) : 0), y + (j ? 1.5 * (hasard(i, 61 + j) - 0.5) : 0), j ? 0.24 : mel(0.36, 0.6, e), mel(4, 15, e) * (j ? 0.75 : 1)); continue; } T.pt(x, y, mel(4, 15, e)); if (e > 0.5) T.pt(x + 1, y, 11 * e); }
  // elle : une poussée par kick
  const file = kit ? mel(0.4, 0.85, energie) : 0, route = (q) => { const n = Math.floor(q / 4), u = q / 4 - n; return n + mel(u, 1 - (1 - u) ** 3, file); }, recul = k.force * lisse(k.age / 0.8) * Math.exp(-Math.max(0, k.age - 0.8) * 0.8);
  const rot = plein ? 0.06 + route(p) / 8 : 0.07 + 0.035 * Math.sin((p / 32) * TOUR) + 0.012 * recul, r = mel(8.6, 10.5, energie), kk = r / 11, cx = 80 + 2 * Math.sin((p / 32) * TOUR) + mel(1.5, 5, energie) * recul, cy = mel(24, 26, energie) + 2 * Math.cos((p / 32) * TOUR) - mel(1, 3, energie) * recul;
  const C = { x: cx - 15 * kk * Math.sin(rot * TOUR), y: cy + 15 * kk * Math.cos(rot * TOUR), r, rot };
  // le vaisseau, au bord : un module et son hublot ; le cordon en sort
  T.cacher([[-1, 6], [12, 6], [12, 26], [-1, 26]]); T.trait([[-1, 6], [9, 6], [12, 9], [12, 23], [9, 26], [-1, 26]], 8); T.rond(3, 16, 4, 8); T.trait([[12, 13], [15, 13], [15, 19], [12, 19]], 8); if (T.hd) { const f = { e: 0.75 }; T.rond(3, 16, 2.7, 5, f); T.trait(arc(3, 16, 2, 2, 0.02, 0.2), 9, f); for (const y of [9.5, 22.5]) T.trait([[-1, y], [9.5, y]], 4.5, f); for (let i = 0; i < 4; i++) for (const y of [7.7, 24.3]) rondPlein(T, 1 + i * 2.4, y, 0.24, 6); T.trait([[7, 6], [7, 2.2]], 7, f); T.trait(arc(7, 0.6, 2.3, 1.5, 0.27, 0.73), 8, f); T.trait([[7, 2], [7, 0]], 6, f); rondPlein(T, 15, 16, 0.8, 9); }
  const b = jouent[1] ? note('BASS', t) : { age: 99, f: 0 }, dos = place(C, 0, 2), A = [15, 16], dx = dos[0] - A[0], dy = dos[1] - A[1], ll = Math.hypot(dx, dy), ou = b.age / 2.6, mou = mel(9, 5, recul);
  const cordon = Array.from({ length: 61 }, (_, i) => { const u = i / 60, bosse = b.f * mel(2.5, 5.5, energie) * Math.exp(-(((u - ou) * 9) ** 2)) * Math.sin(Math.PI * u) * 1.3, w = 1.6 * Math.sin(u * 9 - (p / 8) * TOUR) * Math.sin(Math.PI * u); return [mel(A[0], dos[0], u) + (dy / ll) * (bosse + w), mel(A[1], dos[1], u) + mou * 4 * u * (1 - u) - (dx / ll) * (bosse + w)]; });
  T.trait(cordon, (u) => mel(7, 15, b.f * Math.exp(-(((u - ou) * 6) ** 2))));
  // les satellites des pistes en plus
  for (let i = 5; i < nb; i++) { const [x, y0] = SATELLITES[i - 5], joue = jouent[i] ?? 1, y = y0 + grille(1.4 * Math.sin((p / 16) * TOUR + i)), ag = joue ? Math.min(...AUTRES[i - 5].map((s) => mod(p - s, 16))) : 99, e = Math.exp(-ag * 0.5), g = joue ? mel(7, 15, e) : 4; T.cacher([[x - 8, y - 2], [x + 8, y - 2], [x + 8, y + 2], [x - 8, y + 2]]); T.trait([[x - 2, y - 2], [x + 2, y - 2], [x + 2, y + 2], [x - 2, y + 2], [x - 2, y - 2]], g); if (T.hd) { for (const s of [-1, 1]) { T.trait([[x + s * 2, y], [x + s * 4, y]], g * 0.7, { e: 0.8 }); for (const u of [5.33, 6.66]) T.trait([[x + s * u, y - 1], [x + s * u, y + 1]], g * 0.5, { e: 0.6 }); } T.trait([[x, y - 2], [x, y - 3.4]], g, { e: 0.7 }); rondPlein(T, x, y - 3.7, 0.4, g); T.rond(x, y, 0.9, g * 0.6, { e: 0.7 }); } for (const s of [-1, 1]) T.trait([[x + s * 4, y - 1], [x + s * 8, y - 1], [x + s * 8, y + 1], [x + s * 4, y + 1], [x + s * 4, y - 1]], g * 0.7); if (ag < 4) for (const q of [0, 1.1]) if (ag > q) T.trait(arc(x, y - 1, 3 + 3 * (ag - q), 3 + 3 * (ag - q), -0.12, 0.12), 14 * borne(1 - (ag - q) / 3)); }
  // le casque : une bulle autour de sa tête, un col ; la caisse y fait courir un reflet
  const R = 15.2 * kk, bulle = arc(cx, cy, R); T.cacher(bulle);
  nageuse(T, C, { elan: mel(0.45, 0.9, energie) * (0.5 + 0.5 * recul), phase: p / 8, long: mel(17, 22, energie), humeur: ca.age < 1.6 && plein ? 'surpris' : 'ouverts', dv: 0.5 });
  const e = ca.force * Math.exp(-ca.age * 0.45); T.trait(bulle, mel(8, 15, e)); T.trait(arc(cx, cy, R - 3, R - 3, 0.07, 0.17), mel(6, 15, e));
  if (T.hd) { const f = { e: 0.8 }; T.trait(arc(...place(C, 0, 0.6), 5.4 * kk, 1.5 * kk, 0, 1, rot), 11, f); T.trait(arc(...place(C, 0, -0.9), 5 * kk, 1.4 * kk, 0.25, 0.75, rot), 8, f); T.trait(arc(cx, cy, R - 2.1, R - 2.1, 0.2, 0.235), mel(6, 15, e), f); T.trait(arc(cx, cy, R - 1.6, R - 1.6, 0.6, 0.72), 4, f); if (ca.age < 5) etoile(T, cx + R * 0.7, cy - R * 0.7, 1 + 6.5 * Math.exp(-ca.age * 0.7) * mel(0.7, 1.2, energie), 15 * Math.exp(-ca.age * 0.5)); return; }
  T.trait([place(C, -5, 0.5), place(C, 5, 0.5)], 12); if (ca.age < 2.5) { const x = cx + R * 0.7, y = cy - R * 0.7, l = 6 * Math.exp(-ca.age * 0.8) * mel(0.7, 1.2, energie); T.trait([[x - l, y], [x + l, y]], 15 * Math.exp(-ca.age)); T.trait([[x, y - l], [x, y + l]], 15 * Math.exp(-ca.age)); }
}

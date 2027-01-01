// LIVE, en images, avec elle : le chef d'orchestre, vu de dos. Sa baguette bat une vraie mesure à quatre temps, un temps
// par kick : en bas, à gauche, à droite, en haut ; elle laisse sa trace dans le noir. Devant elle, un pupitre par piste,
// huit au plus, un musicien derrière chacun : il se lève et sa page s'éclaire quand sa piste joue ; coupée, il dort. Son
// bras gauche demande plus ou moins fort : c'est l'énergie de la scène. Elle hoche la tête sur la caisse, le charley
// fait briller le bout de la baguette.
import { arc, bezier, borne, grille, lisse, mel } from './toile.js';
import { corps, mini, place, souple, tete } from './poulpe.js';
import { frappe, NOTES, pas, PISTES, RYTHME, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'la pieuvre chef d’orchestre',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nb', quoi: 'le nombre de pistes, huit au plus : autant de pupitres', quand: 'quand il change' },
    { cle: 'jouent', quoi: 'les pistes qui jouent (vrai ou faux, une par piste)', quand: 'quand la scène change' },
    { cle: 'energie', quoi: 'l’énergie de la scène, de 0 à 1 : l’ampleur des gestes', quand: 'quand elle change' },
    { cle: 'notes', quoi: 'chaque note de chaque piste : hauteur, longueur, force, pas', quand: 'à chaque note' },
    { cle: 'coups', quoi: 'chaque coup de kick, de caisse et de charley, sa force', quand: 'à chaque coup' },
    { cle: 't', quoi: 'la position du morceau : le temps de la mesure', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nb: 5, jouent: SCENES[1].jouent, energie: 0.2, t: secondes(10.2) },
  tourne: { jouent: SCENES[6].jouent, energie: 1, t: secondes(12.5) },
  boucle: 32,
};

const mod = (a, b) => ((a % b) + b) % b, TOUR = 2 * Math.PI;
/** En haute définition : une étoile à quatre branches fines, et un point de la taille qu'on veut. */
const etoile = (T, x, y, r, n, rot = 0) => { const P = []; for (let k = 0; k < 4; k++) { const a = k * TOUR / 4 + rot, b = a + TOUR / 4; for (let j = 0; j < 8; j++) { const u = j / 8, v = 1 - u, c = 0.09 * 2 * u * v; P.push([x + r * (v * v * Math.sin(a) + u * u * Math.sin(b) + c * (Math.sin(a) + Math.sin(b))), y - r * (v * v * Math.cos(a) + u * u * Math.cos(b) + c * (Math.cos(a) + Math.cos(b)))]); } } P.push(P[0]); T.trait(P, n, { e: 0.6 }); rondPlein(T, x, y, Math.max(0.35, r * 0.13), n); };
const rondPlein = (T, x, y, r, n) => T.trait([[x, y]], n, { e: (2 * r) / mel(0.56, 0.84, borne(n / 15)) });
/** En haute définition : un bras qui part du cou sans cassure. `pts` : ses points, le premier au cou. */
const lie = (C, q, pts) => souple([place(C, q * 3.9, 2.6), place(C, q * 3, 0), ...pts.slice(1)]).slice(8);
/** Ce que jouent la sixième, la septième et la huitième piste, dans la démonstration : les pas de leurs notes. */
const AUTRES = [[0, 8], [2, 6, 11], [4, 7, 12, 15]], kit = () => { const l = [...RYTHME[0]].flatMap((c, s) => (c === '.' ? [] : [s])); return l.length ? l : [0]; };
const partie = (i) => (PISTES[i]?.kit ? kit() : PISTES[i] ? NOTES[PISTES[i].nom].map((q) => q.p) : AUTRES[i - 5]);
/** Les quatre temps : en bas, à gauche, à droite, en haut. Le bout de la baguette y arrive vite, et rebondit. */
const TEMPS = [[0, 10], [-13, 3], [14, 3], [1, -13]];
function battue(p, a) {
  const b = Math.floor(p / 4), u = p / 4 - b, [x0, y0] = TEMPS[mod(b, 4)], [x1, y1] = TEMPS[mod(b + 1, 4)], k = lisse(u ** 1.25), creux = [-3.5, 5, 0, 0][mod(b, 4)], large = [0, 0, 5, -3][mod(b, 4)];
  return [(mel(x0, x1, k) + large * Math.sin(Math.PI * k)) * a, (mel(y0, y1, k) + creux * Math.sin(Math.PI * k)) * a - 2.5 * Math.sin(Math.PI * borne(u / 0.3)) * a];
}

export function dessiner(T, { nb = 5, jouent, energie }, t) {
  const p = mod(pas(t), 32), kit = jouent[4], k = kit ? frappe(0, t) : { age: 99, force: 0 }, ca = kit ? frappe(1, t) : { age: 99, force: 0 }, ch = kit ? frappe(2, t).age : 99;
  // l'orchestre, en demi-cercle ; les musiciens, puis leurs pupitres
  const l = 128 / nb, R = mel(4.6, 3.7, borne((nb - 5) / 3)), w = grille(R * 1.35);
  for (let i = 0; i < nb; i++) {
    const x = grille(l * (i + 0.5)), v = (x - 64) / 56, y = grille(20 + 9 * v * v), joue = jouent[i] ?? 1, a = joue ? Math.min(...partie(i).map((s) => mod(p - s, 16))) : 99, e = Math.exp(-a * 0.45), g = joue ? mel(7, 14, e) : 4;
    const leve = joue ? mel(2.5, 6, energie) * lisse(a / 0.4) * Math.exp(-Math.max(0, a - 0.4) * 0.6) : -R * 0.9;
    T.fenetre(0, 0, 127, y - 1); mini(T, x, y + R * 0.8 - leve, { r: R, n: g, humeur: joue ? 'ouverts' : 'clos', dv: joue ? -0.4 : 0, pose: 'debout' }); T.fenetre();
    // sa page : une ligne de plus à chaque note
    T.cacher([[x - w - 1, y], [x + w + 1, y], [x + w - 1, y + 6], [x - w + 1, y + 6]]); T.trait([[x - w - 1, y], [x + w + 1, y], [x + w, y + 6], [x - w, y + 6], [x - w - 1, y]], g); T.trait([[x, y + 7], [x, y + 9]], g * 0.6);
    if (T.hd) { // une portée, ses notes ; un trépied
      for (const c of [-1, 1]) T.trait([[x, y + 8], [x + c * 2, y + 10]], g * 0.6, { e: 0.8 }); if (joue) for (const v of [1.9, 3.3, 4.7]) T.trait([[x - w + 1.4, y + v], [x + w - 1.4, y + v]], mel(3, 9, e), { e: 0.65 });
      if (joue) partie(i).slice(0, 5).forEach((s, k, P) => { const age = mod(p - s, 16), q = mel(5, 15, Math.exp(-age * 0.5)), a = x - w + 2.4 + ((k + 0.5) / P.length) * (2 * w - 4.8), b = y + 2.2 + 2.4 * mod(k * 0.38 + i * 0.27, 1); rondPlein(T, a, b, 0.62, q); T.trait([[a + 0.55, b], [a + 0.55, b - 2]], q, { e: 0.6 }); }); continue;
    }
    if (joue) T.trait([[x - w + 2, y + 3], [x + w - 2, y + 3]], mel(3, 15, e));
  }
  // elle, de dos
  const r = mel(12, 13.5, energie), kk = r / 11, plie = k.force * Math.exp(-k.age * 0.9) * mel(0.03, 0.09, energie), hoche = ca.force * Math.exp(-ca.age * 0.6) * Math.sin(ca.age * 2), C = { x: 60, y: 58 + 1.5 * plie * 10, r, rot: 0.012 * Math.sin((p / 16) * TOUR) + 0.03 * hoche * energie, ey: 1 - plie, ex: 1 + plie };
  // la baguette et sa trace
  const amp = mel(0.6, 1.05, energie), CX = 100, CY = 45, bout = (q) => { const [x, y] = kit ? battue(q, amp) : battue(q, amp * 0.6); return [CX + x, CY + y]; }, ici = bout(p);
  const N = T.hd ? 140 : 40, dure = mel(5, 11, energie), trace = Array.from({ length: N + 1 }, (_, i) => bout(p - (dure * i) / N)); T.trait(trace, (s) => mel(11, 0, s ** 0.8));
  for (let b = 0; b < 4; b++) { const [x, y] = bout(b * 4), a = mod(p - b * 4, 16), g = mel(4, 15, Math.exp(-a * 0.5)); if (T.hd) rondPlein(T, x, y, mel(0.4, 0.8, Math.exp(-a * 0.5)), g); else T.pt(x, y, g); if (kit && a < 3) T.rond(x, y, 1.5 + 5 * lisse(a / 3), 15 * borne(1 - a / 3)); }
  const main = [mel(CX - 13, ici[0] - 8, 0.6), mel(CY + 10, ici[1] + 9, 0.6)];
  if (T.hd) { const dx = ici[0] - main[0], dy = ici[1] - main[1], l = Math.hypot(dx, dy) || 1, q = (s, c) => [main[0] + (dx * s - dy * c) / l, main[1] + (dy * s + dx * c) / l]; T.trait([q(0, 0), ici], 15, { e: 0.8 }); const O = [...bezier(q(-2.2, 0), q(-1.8, 1.4), q(1.2, 1), q(2.2, 0), 8), ...bezier(q(2.2, 0), q(1.2, -1), q(-1.8, -1.4), q(-2.2, 0), 8)]; T.cacher(O); T.trait(O, 15, { e: 0.9 }); if (ch < 4) etoile(T, ici[0], ici[1], 1 + 4.5 * Math.exp(-ch * 0.8), 15 * Math.exp(-ch * 0.45)); }
  else { T.trait([main, ici], 15); T.rond(main[0], main[1], 1.4, 15); } if (!T.hd && ch < 1.6) { const q = 3 * Math.exp(-ch); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) T.trait([[ici[0] + u * 2, ici[1] + v * 2], [ici[0] + u * (2 + q), ici[1] + v * (2 + q)]], 13 * Math.exp(-ch * 0.8)); }
  // ses bras : le droit tient la baguette, le gauche dit combien
  const X = (u) => C.x + u * kk, monte = mel(50, 34, energie) - 3 * Math.exp(-k.age * 0.6) * k.force * energie, ga = [mel(26, 17, energie), monte], droite = [[X(3), C.y], [X(6.5), C.y + 4], [X(13), C.y + 1], [mel(X(15), main[0], 0.55), mel(C.y + 1, main[1] + 5, 0.6)], main], gauche = [[X(-3), C.y], [X(-6.5), C.y + 4], [X(-14), C.y + 1], [ga[0] + 3, mel(C.y, ga[1], 0.45)], ga, [ga[0] - 4, ga[1] - 1.5]];
  const P = T.hd ? corps(C, lie(C, -1, gauche), lie(C, 1, droite)) : corps(C, souple(gauche), souple(droite)); T.cacher(tete(C)); T.trait(P, 15);
}

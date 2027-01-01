// CHOISIR : huit verres sur une tablette, un par fût. Quand un fût joue, son verre tinte et son eau tremble. La forme dit
// de quel kit vient le son, l'eau dit le niveau, le choisi est blanc, son nom en
// grand ; il penche du côté où on l'entend, et son eau, elle, reste plate.
import { borne, grille, mel } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, largeurFin, largeurPetit, petit, petitADroite, petitAuCentre } from './lettres.js';
import { frappe, FUTS, secondes } from './musique.js';
import { regard, tete } from './poulpe.js';
import { fluide } from './chat.js';

const KITS = ['TEK', '808', '909', 'BETON', 'FORGE', 'ACID', 'DUST', 'GLASS'];
export const FICHE = {
  titre: 'DRUMS · PICK', figure: 'huit verres sur une tablette',
  molettes: [
    { nom: 'DRUM', choix: FUTS, app: 'futs.choisi ; −1 : tout le kit', clic: 'le faire sonner' },
    { nom: 'KIT', choix: KITS, app: 'le modèle de ce fût, pris dans un autre kit', clic: 'reprendre celui du kit' },
    { nom: 'LEVEL', de: -60, a: 6, app: 'le niveau du fût, en dB', clic: 'le couper, le rendre' },
    { nom: 'PAN', de: -100, a: 100, app: 'le panoramique du fût', clic: 'revient au milieu' },
  ],
  donnees: [
    { cle: 'futs', quoi: 'pour chacun des huit fûts : [son kit, son niveau en dB] ; ceux du choisi, et son panoramique, sont dans v', quand: 'quand l’un d’eux change' },
    { cle: 'kits', quoi: 'les noms des kits', quand: 'une fois' },
    { cle: 'coups', quoi: 'les coups de chaque fût, leur force', quand: 'message coup_joue' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [1, 2, -6, 0], kits: KITS, futs: [[0, 0], [2, -6], [1, -14], [1, -12], [0, -8], [4, -5], [7, -9], [3, -16]], t: secondes(12.5) },
  tourne: { actif: 2, v: [1, 2, 3, 0], t: secondes(12.5) },
  boucle: 16,
};
const SOL = 53, H = 26;
/** Une forme par kit : la demi-largeur du verre à la hauteur u (0 en bas, 1 au bord), où commence l'eau, et son pied. */
const FORMES = [
  { w: () => 4, fond: 0 },                                                                        // le grand verre droit
  { w: (u) => 4 * Math.sin(Math.min(1, u * 1.4) * 1.57), fond: 0.3, pied: 3 },                    // la flûte
  { w: (u) => 5 * Math.sqrt(Math.max(0, 1 - ((u - 0.42) / 0.7) ** 2)), fond: 0.4, pied: 4, rond: 1 }, // le ballon
  { w: (u) => (u < 0.7 ? 5 : u < 0.82 ? mel(5, 3, (u - 0.7) / 0.12) : 3), fond: 0, bas: 0.15 },   // le bocal
  { w: (u) => 5.5 * u, fond: 0.5, pied: 4 },                                                      // le cocktail
  { w: (u) => (u < 0.6 ? mel(5, 2, u / 0.6) : 2), fond: 0, bas: 0.1 },                            // la fiole
  { w: (u) => 3 + 2 * Math.sin(borne((u - 0.15) / 0.85) * 2.3), fond: 0 },                        // la pinte
  { w: () => 5, fond: 0, bas: 0.45 },                                                             // le petit verre
];

function verre(T, cx, forme, niveau, pan, n, eau, age, force, eclat) {
  const { w, fond, pied, bas = 0, rond } = FORMES[forme], a = (pan / 100) * 0.2, s = Math.sin(a), c = Math.cos(a), haut = grille(H * (1 - bas)), assise = pied ?? w(0), pivot = cx + Math.sign(a) * assise;
  const P = (x, y) => { const dx = cx + x - pivot; return [pivot + dx * c + y * s, SOL - 1 + dx * s - y * c]; }; // posé sur le bord où il penche
  const y0 = grille(haut * fond), Y = (u) => y0 + (haut - y0) * u, cote = (d) => Array.from({ length: 41 }, (_, i) => { const u = rond ? 1 - Math.cos((i / 40) * 1.5708) : i / 40; return P(d * (i || !rond ? w(rond ? mel(-0.28, 1, u) : u) : 0), Y(u)); });
  const g = cote(-1), d = cote(1);
  T.trait([...g.slice().reverse(), ...d], n);
  if (pied) { T.trait([P(0, 0), P(0, y0)], n); T.trait([P(-pied, 0), P(pied, 0)], n); }
  // l'eau : plate, même si le verre penche ; elle tremble quand il sonne
  const [, bord] = P(0, haut), [, sol] = P(0, y0), y = grille(mel(sol - 1, bord + 3, niveau)), croise = (Q) => Q.reduce((m, p) => (Math.abs(p[1] - y) < Math.abs(m[1] - y) ? p : m))[0];
  if (niveau > 0.02) { const x0 = croise(g), x1 = croise(d), v = 1.6 * force * Math.exp(-age * 0.9); T.trait(Array.from({ length: 25 }, (_, i) => { const x = mel(x0, x1, i / 24); return [x, y + v * Math.sin((i / 24) * 9.42 + age * 7) * Math.sin((i / 24) * 3.14)]; }), eau); }
  // il tinte
  if (age < 1.2) { const e = grille(age * 0.8), [bx, by] = P(0, haut), l = force > 0.6 ? 2 : 1; for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1]]) T.trait([[grille(bx) + dx * (3 + e), grille(by) + dy * (dx ? 2 + e : 3 + e)], [grille(bx) + dx * (3 + e + l), grille(by) + dy * ((dx ? 2 : 3) + e + l)]], eclat * (1 - (age / 1.3) ** 2)); }
}

export function dessiner(T, { v, actif, futs, kits }, t) {
  const libre = actif < 0, [choisi, kit, niveau, pan] = v, eau = (dB) => borne((dB + 60) / 66) ** 1.5;
  T.trait([[0, SOL], [127, SOL]], 5);
  FUTS.forEach((_, f) => {
    const moi = f === choisi, tous = choisi < 0, [k, dB] = moi ? [kit, niveau] : futs[f], { age, force } = frappe(f, t), coup = force * Math.exp(-age * 0.8);
    const n = moi ? 15 : mel(tous ? 9 : 5, tous ? 15 : 11, coup) * (libre || actif === 0 || tous ? 1 : 0.7);
    verre(T, 11 + f * 15, k % 8, eau(dB), moi ? pan : 0, n, moi ? 15 : n, age, force, moi ? 15 : 11 * (libre ? 1 : 0.6));
  });

  fin(T, 1, 1, FUTS[choisi] ?? 'ALL', 4, libre || actif === 0 ? 15 : 7);
  petitAuCentre(T, 80, 1, 'LEVEL', grisMot(actif, 2)); finAuCentre(T, 80, 7, (niveau > 0 ? '+' : '') + niveau, 3, grisNombre(actif, 2));
  petitAuCentre(T, 112, 1, 'PAN', grisMot(actif, 3));
  const m = String(Math.abs(pan)), l = largeurFin(m, 3), x = grille(112 - (l - 1) / 2) + (pan ? 3 : 0); fin(T, x, 7, m, 3, grisNombre(actif, 3)); if (pan) petitADroite(T, x - 3, 7, pan < 0 ? 'L' : 'R', grisNombre(actif, 3));
  const k0 = grille(48 - (largeurPetit(kits[kit]) + 13) / 2); petit(T, k0, 58, 'KIT', grisMot(actif, 1)); petit(T, k0 + 13, 58, kits[kit], grisNombre(actif, 1));
}

/** La pieuvre cachée : elle prend un bain dans le verre le plus bas, les bras sur le bord, et saute quand il tinte. */
export function cachette(T, { v, futs }, t, vie) {
  if (!vie) return;
  let f = -1; futs.forEach(([k], i) => { if (i !== v[0] && (f < 0 || (FORMES[k % 8].bas ?? 0) > (FORMES[futs[f][0] % 8].bas ?? 0))) f = i; });
  const { w, bas = 0 } = FORMES[futs[f][0] % 8], x = 11 + f * 15, bord = SOL - 1 - grille(H * (1 - bas)), { age, force } = frappe(f, t), saut = age < 1.2 ? 2.5 * force * Math.sin((age / 1.2) * Math.PI) : 0, r = Math.min(4, w(1) - 0.6);
  const C = { x, y: bord + r + mel(8, 0, vie) - saut * (bord > 30 ? 1 : 0.4), r }, P = tete(C); T.fenetre(0, 0, 127, bord); T.cacher(P.filter((q) => q[1] <= bord)); T.trait(P, 15); T.fenetre(0, 0, 127, bord - 1); regard(T, C, age < 1.2 ? 'ouverts' : age % 4 > 3.5 ? 'clos' : 'ouverts', { du: 1.5 * Math.sin((t / secondes(16)) * 2 * Math.PI) }); T.fenetre();
  if (vie > 0.6) for (const c of [-1, 1]) { const B = [[x + c * (w(1) - 1), bord - 1], [x + c * w(1), bord - 2], [x + c * (w(1) + 1.6), bord - 0.5], [x + c * (w(1) + 1.6), bord + 3 * vie]]; T.trait(T.hd ? fluide([[x + c * (w(1) - 1.6), bord], [x + c * (w(1) - 0.2), bord - 3], [x + c * (w(1) + 2), bord - 1.6], [x + c * (w(1) + 1.5), bord + 1.5], [x + c * (w(1) + 2.2), bord + 3.4 * vie]]) : B, 15); }
}

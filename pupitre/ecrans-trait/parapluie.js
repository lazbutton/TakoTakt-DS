// LA BATTERIE : la pluie sur un parapluie. Il a huit pans, un par fût, le kick à gauche. Ce qui vient tombe ; le coup
// éclabousse, et son pan s'allume. L'énergie fait pleuvoir plus fort, le fill est une averse, l'accord tend la toile, le
// déclin fait perler le bord plus longtemps. Les quatre valeurs sont à l'abri dessous.
import { arc, bezier, grille, hasard, lisse, mel, TOUR } from './toile.js';
import { finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { frappe, pas, RYTHME, secondes } from './musique.js';
import { mini } from './poulpe.js';

export const FICHE = {
  titre: 'DRUMS · KIT', figure: 'un parapluie sous la pluie',
  molettes: [
    { nom: 'ENERGY', de: -50, a: 50, app: 'live_dose(13, −1 à 1)', clic: 'revient à 0, comme c’est écrit' },
    { nom: 'FILL', choix: ['-', '4', '8', '16'], app: 'motif.relance', clic: 'tenu : un fill joue jusqu’à ce qu’on lâche (live_dose 12)' },
    { nom: 'TUNE', de: -24, a: 24, app: 'macro 1 du kit', clic: 'revient à 0' },
    { nom: 'DECAY', de: 0, a: 100, app: 'macro 6 du kit', clic: 'revient à la valeur du kit' },
  ],
  donnees: [
    { cle: 'coups', quoi: 'les coups de chaque fût, et les prochains : le motif, avec ce qu’Energy y ajoute', quand: 'quand le motif change, puis la position' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [10, 2, 0, 45], t: secondes(12.25) },
  tourne: { actif: 0, v: [40, 2, 0, 45], t: secondes(12.45) },
  boucle: 32,
};
const CX = 64, RX = 56, PAN = 14;
/** Trois éclats par coup, droits ou à 45°, posés sur la grille : [d'où, vers où]. Du bord gauche au milieu ; en miroir à droite. */
const ECLATS = [
  [[0, -4, 0, -1], [-3, -3, -1, -1], [-4, 0, -1, 0]],
  [[3, -5, 1, -1], [0, -4, 0, -1], [-4, -2, -1, -1]],
  [[3, -4, 1, -1], [0, -4, 0, -1], [-3, -3, -1, -1]],
  [[3, -3, 1, -1], [0, -4, 0, -1], [-3, -3, -1, -1]],
];

export function dessiner(T, { v, actif }, t) {
  const ici = pas(t) % 16, [energie, , accord, declin] = v, ry = 23 + accord / 8, y0 = 35, haut = y0 - ry;
  const dome = (x) => y0 - ry * Math.sqrt(Math.max(0, 1 - ((x - CX) / RX) ** 2)), bout = (k) => [CX + (k - 4) * PAN, y0 + Math.round(3 * Math.sqrt(1 - ((k - 4) / 4) ** 2))], milieu = (f) => CX + (f - 3.5) * PAN;
  // le dernier coup de chaque fût : son âge en pas, sa force
  const coups = RYTHME.map((_, f) => { const c = frappe(f, t); return { a: c.age, q: c.force }; });
  const lueur = coups.map(({ a, q }) => q * Math.exp(-a * mel(1.9, 0.5, declin / 100)));

  // la toile : le dôme, les baleines qui s'en détachent, le bord en festons
  T.trait(arc(CX, y0, RX, ry, -0.25, 0.25), 11);
  for (let k = 1; k < 8; k++) {
    if (k === 4) continue;
    const [x, y] = bout(k), c = Math.sign(x - CX), P = [];
    for (let i = 0; i <= 60; i++) { const t = (i / 60) * (TOUR / 4), p = [CX + c * Math.abs(x - CX) * Math.sin(t), y - (y - haut) * Math.cos(t)]; if (p[1] - dome(p[0]) >= 2.4) P.push(p); }
    T.trait(P, mel(5, 14, Math.max(lueur[k - 1], lueur[k])));
  }
  for (let f = 0; f < 8; f++) {
    const a = bout(f), b = bout(f + 1), m = Math.min(a[1], b[1]) - 4.5;
    T.trait(bezier(a, [a[0] + 4, m], [b[0] - 4, m], b), mel(8, 15, lueur[f]));
    if (lueur[f] > 0.25) { const P = []; for (let x = a[0]; x <= b[0]; x += 0.5) P.push([x, dome(x)]); T.trait(P, mel(11, 15, lueur[f] * 1.4)); }
  }
  // la pointe, le mât, la crosse
  T.trait([[CX, haut - 3], [CX, haut]], 11); T.trait([[CX, haut + 3], [CX, y0 + 2]], mel(5, 14, Math.max(lueur[3], lueur[4])));
  T.trait([[CX, y0 + 3], [CX, 59], ...arc(CX - 3, 59, 3, 3, 0.25, 0.75)], 11);

  // la pluie : les coups à venir, puis celle que l'énergie ajoute
  RYTHME.forEach((p, f) => [...p].forEach((c, s) => {
    if (c === '.') return;
    const d = (((s - ici) % 16) + 16) % 16, q = +c / 9, x = milieu(f), y = dome(x) - 1.5 - d * 4.6;
    if (y > 0 && d < 6) T.trait([[x, y - 2 - 4 * q], [x, y]], (u) => mel(2, 15 * (0.35 + 0.65 * q), u * u));
  }));
  for (let i = 0; i < 3 + Math.max(0, energie) * 1.1; i++) {
    const x = Math.round(((i * 0.618) % 1) * 127), l = 2 + grille(hasard(i, 3) * 3), dx = Math.abs(x - CX), fond = dx < RX ? dome(x) - 5 : 40, y = 4 + ((hasard(i, 2) * 40 + ici * 7) % Math.max(1, fond - 4));
    if (Math.abs(dx - RX) < 4 || fond < 6 || coups.some(({ a }, f) => Math.abs(x - milieu(f)) < (a < 1.1 ? 8 : 2))) continue;
    T.trait([[x, grille(y) - l], [x, grille(y)]], (u) => mel(1, 6 + energie / 12, u));
  }
  // les éclaboussures, et ce qui perle au bord
  coups.forEach(({ a, q }, f) => {
    const x = milieu(f), y = grille(dome(x)), cote = f < 4 ? 1 : -1, e = grille(a * 4), l = q > 0.6 ? 2 : 1;
    if (a < 1.1) for (const [dx, dy, ux, uy] of ECLATS[Math.min(f, 7 - f)]) T.trait([[x + cote * (dx + ux * e), y + dy + uy * e], [x + cote * (dx + ux * (e + l)), y + dy + uy * (e + l)]], 15 * (0.55 + 0.45 * q) * (1 - (a / 1.25) ** 2));
    if (a > 0.8 && a < 1 + declin / 12) for (const k of [f, f + 1]) { const [bx, by] = bout(k); T.pt(bx, by + 2, 9 * q); }
  });

  const mots = [(energie > 0 ? '+' : '') + energie, FICHE.molettes[1].choix[v[1]], (accord > 0 ? '+' : '') + accord, String(declin)];
  FICHE.molettes.forEach(({ nom }, i) => { petitAuCentre(T, 16 + i * 32, 44, nom, grisMot(actif, i)); finAuCentre(T, 16 + i * 32, 51, mots[i], 3, grisNombre(actif, i)); });
}

/** La pieuvre cachée : un toboggan. Elle grimpe sur la toile par la gauche, souffle au sommet, glisse à droite et s'envole. */
export function cachette(T, { v }, t, vie) {
  const p = pas(t) % 32; if (vie <= 0 || p > 28) return;
  const ry = 23 + v[2] / 8, dome = (x) => 35 - ry * Math.sqrt(Math.max(0, 1 - ((x - CX) / RX) ** 2)), pente = (x) => Math.atan2(dome(x + 1.5) - dome(x - 1.5), 3) / TOUR;
  const x = p < 16 ? mel(16, CX, p / 16) : p < 20 ? CX : p < 25 ? mel(CX, 113, ((p - 20) / 5) ** 1.8) : mel(113, 138, (p - 25) / 3), haut = p < 25 ? dome(x) : dome(113) - 9 * (p - 25) + 4.6 * (p - 25) ** 2;
  mini(T, x, haut - (1 - vie) * 34, { pose: p < 16 ? 'marche' : p < 20 ? 'debout' : 'saute', temps: p < 20 ? p / 2 : 0, r: 3.2, rot: p < 25 ? pente(x) * 0.9 : pente(113) + (p - 25) * 0.12, humeur: p > 20 ? 'surpris' : 'ouverts', du: p < 18 ? 0.3 : 0.6 });
}

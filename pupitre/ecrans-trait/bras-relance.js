// LIVE, tant qu'on tient FILL : elle joue la relance. Une seule peau, toute la largeur de l'écran, et ses bras qui tombent
// dessus : deux pour la première relance, puis quatre, six, huit. Chaque coup creuse la peau et fait sauter des grains.
import { borne, grille, hasard, lisse, mel, TOUR } from './toile.js';
import { fin, petit } from './lettres.js';
import { regard, souple, tete } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'LIVE · FILL', figure: 'la pieuvre joue la relance',
  molettes: [{ nom: 'FILL', de: 1, a: 4, app: 'le geste « relance » : laquelle des quatre', clic: 'tenue enfoncée et tournée ; lâchée, le motif revient' }, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'coups', quoi: 'les coups de la relance qui joue : leur pas, leur fût, leur force', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [3, 0, 0, 0], t: secondes(10.35) }, tourne: { actif: 0, v: [4, 0, 0, 0], t: secondes(15.1) }, boucle: 16,
};
const X = 64, COU = 31, PEAU = 56;
/** Où frappe chaque bras, et l'ordre dans lequel ils servent. */
const OU = [6, 22, 38, 52, 76, 90, 106, 122], ORDRE = [3, 4, 1, 6, 2, 5, 0, 7];
/** Les quatre relances de la démonstration : des pas (en doubles croches), un bras chacun. L'app donne les vraies. */
const RELANCES = [
  [0, 2, 4, 6, 8, 10, 12, 14].map((p, i) => [p, i % 2]),
  Array.from({ length: 16 }, (_, p) => [p, [0, 1, 2, 3][p % 4]]),
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((p) => [p, [0, 1, 2, 3, 4, 5][Math.floor(p / 2.7) % 6]]),
  Array.from({ length: 32 }, (_, i) => [i / 2, i % 8]),
];

export function dessiner(T, { v }, t) {
  const p = ((pas(t) % 16) + 16) % 16, q = borne(Math.round(v[0]), 1, 4), R = RELANCES[q - 1], nb = q * 2;
  // l'âge du dernier coup de chaque bras, et dans combien vient le prochain
  const bras = ORDRE.map((s, i) => { let age = 99, dans = 99; for (const [k, b] of R) if (b === i) { age = Math.min(age, (p - k + 16) % 16); dans = Math.min(dans, (k - p + 16) % 16); } return { s, sert: i < nb, age, dans: dans || 16 }; });
  const choc = Math.max(...bras.map((b) => (b.sert ? Math.exp(-b.age * 1.6) : 0)));
  // la peau : elle se creuse sous le coup, et l'onde s'en va des deux côtés
  const creux = (x) => bras.reduce((y, b) => { if (!b.sert || b.age > 4) return y; const d = Math.abs(x - OU[b.s]); return y + 4.5 * Math.exp(-b.age * 1.5) * Math.exp(-((d / 7) ** 2)) + 1.6 * Math.exp(-b.age * 0.8) * Math.sin((d / 9 - b.age * 0.9) * TOUR) * Math.exp(-(((d - b.age * 14) / 10) ** 2)); }, PEAU);
  const P = []; for (let x = 0; x < 128; x += 1) P.push([x, creux(x)]); T.trait(P, 11);
  // les grains : ils sautent là où ça tape
  for (const b of bras) if (b.sert && b.age < 2.4) for (let i = 0; i < 5; i++) { const h = 6 + 12 * hasard(b.s, i), u = b.age / 2.4, x = OU[b.s] + (hasard(i, b.s + 9) - 0.5) * (8 + 22 * u), y = PEAU - 3 - h * 4 * u * (1 - u); T.pt(grille(x), grille(y), 15 * (1 - u * 0.7)); }
  // elle : la tête rentrée, les yeux sur ce qu'elle fait
  const C = { x: X, y: COU + 2 * choc, r: 10, ey: 1 - 0.07 * choc, ex: 1 + 0.06 * choc, rot: 0.012 * Math.sin((p / 4) * TOUR) };
  for (const b of bras) {
    const c = b.s < 4 ? -1 : 1, k = b.s < 4 ? 3 - b.s : b.s - 4, x = OU[b.s];
    if (!b.sert) { T.trait(souple([[C.x + c * 2.7, C.y], [C.x + c * (6 + k * 5), C.y + 9], [x - c * 4, PEAU - 4], [x, PEAU - 1.5]]), 5); continue; }
    // le bras se lève avant de tomber : d'autant plus haut qu'il a le temps
    const leve = b.dans < 0.35 ? lisse(b.dans / 0.35) : lisse((b.age - 0.25) / Math.min(1.6, 0.4 + b.dans)), y = mel(creux(x) - 1, PEAU - 13 - k * 5, leve * borne((b.age + b.dans) / 3, 0.35, 1));
    T.trait(souple([[C.x + c * 2.7, C.y], [C.x + c * (7 + k * 7), C.y + 8 - k * 2.5 - 4 * leve], [mel(C.x, x, 0.86), y - 6 + 3 * leve], [x, y]]), b.age < 0.8 ? 15 : 11);
  }
  const h = tete(C); T.cacher(h); T.trait(h, 15); regard(T, C, q === 4 ? 'effort' : 'ouverts', { dv: -2, du: Math.sin((p / 4) * TOUR) });
  // laquelle : quatre points ; le mot à gauche
  fin(T, 2, 2, 'FILL', 3, 15); petit(T, 113, 3, `${q}/4`, 9);
}

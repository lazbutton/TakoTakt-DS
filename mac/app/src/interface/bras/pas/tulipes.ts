// LES COUPS D'UN ACCORD : un rang de tulipes, seize places le long d'une plate-bande. Une tulipe pousse là où l'accord
// frappe : sa hauteur est sa force, sa durée court sur le sol, et moins elle a de chance, plus elle reste en bouton. Quand
// la lecture passe, elle s'ouvre et s'incline. Le nom de l'accord qui sonne est en bas.
//
// Le dessin de la maquette (outils/maquettes_bras/emprunts/dessins-neufs/tulipes.js), qui n'est pas au Pupitre de cette
// branche. Sans sa pieuvre cachée, que l'iPhone debout ne montre pas.
import {
  bezier,
  borne,
  fin,
  finAuCentre,
  grisMot,
  grisNombre,
  mel,
  petitAuCentre,
  point,
  arc,
} from '../../etabli/ecrans/outils.js';
import type { Point } from '../../etabli/ecrans/outils.js';
import type { Fine } from '../../pupitre/ecrans/toile-hd.js';
import type { Ecran } from '../../pupitre/ecrans/tous.js';

export interface Coup {
  /** Son pas (0 à 15), sa force (0 à 1), sa durée en pas, sa chance (0 à 100). */
  readonly p: number;
  readonly f: number;
  readonly l: number;
  readonly c: number;
}
interface Etat {
  readonly v: readonly number[];
  readonly actif: number;
  readonly coups: readonly Coup[];
  readonly accord: string;
  /** Où est la lecture dans la mesure, en pas ; −1 : ailleurs. */
  readonly tete: number;
}
const [ECART, X0, SOL, PAS] = [7.5, 8, 44, 16];
const xDe = (p: number): number => X0 + p * ECART;
type Options = { readonly tirets?: readonly number[] };

/** Son pied en (x, SOL), haute de `h` ; `ouvre` de 0 (en bouton) à 1 ; `penche` : sa tête s'écarte d'autant. */
function tulipe(
  T: Fine,
  x: number,
  h: number,
  ouvre: number,
  penche: number,
  n: number,
  o: Options,
  feuille: boolean,
): void {
  const [cx, cy] = [x + penche, SOL - h];
  T.trait(bezier([x, SOL], [x, SOL - h * 0.5], [cx, cy + 6], [cx, cy + 2.6], 12), n * 0.8, o);
  if (feuille && h > 11)
    T.trait(bezier([x, SOL - 1], [x - 2.2, SOL - 2], [x - 3.6, SOL - 5], [x - 3.2, SOL - 8], 10), n * 0.6, o);
  if (ouvre < 0.12) {
    const bouton = arc(cx, cy, 1.4, 2.8);
    T.cacher(bouton);
    T.trait(bouton, n, o);
    return;
  }
  const [w, haut, e] = [mel(1.9, 2.8, ouvre), mel(3, 3.6, ouvre), mel(0.3, 1.1, ouvre)];
  const cote = (s: number): Point[] =>
    bezier(
      [cx, cy + 2.8],
      [cx + s * w * 0.9, cy + 2.6],
      [cx + s * (w + 0.4), cy + 0.2],
      [cx + s * (w + e * 0.4), cy - haut],
      8,
    );
  const fleur: Point[] = [
    ...cote(-1),
    [cx - w * 0.5, cy - haut * 0.42],
    [cx, cy - haut - 0.4],
    [cx + w * 0.5, cy - haut * 0.42],
    ...cote(1).reverse(),
  ];
  T.cacher(fleur);
  T.trait(fleur, n, o);
}

function dessiner(T: Fine, { v, actif, coups, accord, tete }: Etat): void {
  const [step = 1, force = 100, duree = 1, chance = 100] = v;
  const libre = actif < 0;
  const col = step - 1;
  const pose = coups.some((q) => q.p === col);
  const la = tete >= 0;
  const age = (p: number): number => (((tete - p) % PAS) + PAS) % PAS;
  const hautDe = (f: number): number => 7 + 13 * f;

  T.trait([[2, SOL], [126, SOL]], libre ? 5 : 3); // prettier-ignore
  for (let k = 0; k < PAS; k++) if (k === col || k % 4 === 0) point(T, xDe(k), SOL + 3, k === col ? 15 : 6);

  let sonne = false;
  for (const q of coups) {
    const moi = q.p === col;
    const [f, l, c] = moi ? [force / 127, duree, chance] : [q.f, q.l, q.c];
    const a = age(q.p);
    const joue = la && a < l;
    const x = xDe(q.p);
    const n = moi ? 15 : joue ? 12 : libre ? 8 : 5;
    sonne ||= joue;
    if (l > 1)
      T.trait([[x, SOL], [Math.min(126, x + l * ECART - 3), SOL]], moi ? (libre || actif === 2 ? 15 : 8) : joue ? 11 : libre ? 8 : 5); // prettier-ignore
    const coup = la && a < 5 ? Math.exp(-a * 0.55) : 0;
    const h = hautDe(f);
    const ouvre = c >= 100 ? mel(0.55, 1, coup) : c > 0 ? mel(0.14, 0.5, c / 100) + 0.3 * coup : 0;
    const penche = 1.9 * Math.sin(a * 2.3) * coup;
    tulipe(T, x, h, ouvre, penche, n, c < 100 ? { tirets: [1.4, 1.2] } : {}, !coups.some((z) => z.p === q.p - 1));
    // Elle vient de sonner : son pollen s'envole.
    if (la && a < 1.6 && c > 0)
      for (const i of [-1, 0, 1])
        point(T, x + i * 2.4 + (i === 0 ? 0.6 : 0), SOL - h - 5.5 - a * 3 - Math.abs(i), 13 * borne(1 - a / 1.6));
  }
  // Le pas choisi est vide : deux crochets l'attendent.
  if (!pose) {
    const [x, y] = [xDe(col), SOL - hautDe(force / 127)];
    for (const c of [-1, 1])
      T.trait([[x + c * 2, y - 3], [x + c * 3, y - 3], [x + c * 3, y + 2], [x + c * 2, y + 2]], libre || actif < 2 ? 15 : 9); // prettier-ignore
  }

  const mots = [...['STEP', 'VEL', 'LENGTH', 'CHANCE'].entries()];
  for (const [i, nom] of mots) {
    const x = 16 + i * 32;
    const gris = grisNombre(actif, i);
    petitAuCentre(T, x, 1, nom, grisMot(actif, i));
    finAuCentre(T, x, 8, String([step, force, duree, chance][i]), 2, i > 0 && !pose ? Math.min(6, gris) : gris);
  }
  if (accord !== '') fin(T, 2, 50, accord, 3, sonne ? 15 : libre ? 9 : 5);
}

export const TULIPES: Ecran = {
  FICHE: {
    titre: 'STEPS · HITS',
    figure: 'un rang de tulipes',
    molettes: [{}, {}, {}, {}],
    repos: { v: [1, 100, 1, 100] },
  },
  dessiner: (T, etat) => dessiner(T, etat as unknown as Etat),
};

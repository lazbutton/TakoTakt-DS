// De quoi dessiner l'interface au même trait que les dessins : celui de la maquette (outils/maquettes_bras/emprunts/
// outils.js, et le début d'app.js), sous les mêmes noms. Toutes les places sont en unités (l'écran en fait 256 de large).
// Un trait de l'interface a l'épaisseur d'un trait de dessin à deux unités par point : c'est le même crayon.
import { fin, largeurFin, largeurPetit, petit } from '../etabli/lettres';
import type { Trait } from '../pupitre/ecrans/toile-hd.js';
import type { Boite, Teinte, Toile } from './toile';

/** Les gris, de 0 à 15 : le blanc pour ce qui compte, 7 pour un libellé au repos, 3 pour ce qui ne se touche pas. */
export const [BLANC, CLAIR, MOT, FAIBLE, FOND, ETEINT] = [15, 11, 7, 5, 4, 3] as const;

const t5 = (r: number, v: number, b: number): Teinte => [r / 31, v / 31, b / 31];
/** Une teinte par bras, d'après sa place (1 à 8). La couleur ne remplit rien : elle teinte un trait fin. */
export const COULEURS: readonly Teinte[] = [
  t5(5, 26, 28),
  t5(16, 23, 31),
  t5(31, 19, 24),
  t5(25, 20, 31),
  t5(13, 26, 20),
  t5(31, 20, 15),
  t5(23, 27, 13),
  t5(30, 18, 29),
];
/** La seule chaude, à part : ce qui attend la mesure, toujours en tirets. */
export const AMBRE = t5(30, 23, 12);
/** Celle de REC, et de lui seul. */
export const ROUGE = t5(31, 12, 14);
export const couleurDuBras = (place: number): Teinte => COULEURS[(place - 1) % COULEURS.length] ?? [1, 1, 1];

const GRAS = 2.24;
type Points = readonly (readonly [number, number])[];

export interface OptionsDeTrait {
  readonly teinte?: Teinte | null;
  readonly gras?: number;
  readonly tirets?: readonly number[] | null;
  readonly coupe?: Boite | null;
}
/** Un trait qui suit des points. */
export function trait(E: Toile, points: Points, gris: number = BLANC, o: OptionsDeTrait = {}): void {
  const T = E.vue({ z: 1, coupe: o.coupe ?? null, gras: GRAS * (o.gras ?? 1), teinte: o.teinte ?? null });
  // Les dessins comptent au milieu des points de leur dalle, l'interface à leur bord.
  T.trait(points.map(([x, y]) => [x - 0.5, y - 0.5]) as Trait, gris, { tirets: o.tirets ?? null }).finir();
}
/** Un petit point rond. */
export function grain(E: Toile, x: number, y: number, gris: number = BLANC, r = 1, teinte: Teinte | null = null): void {
  const T = E.vue({ z: 1, gras: GRAS * r, teinte });
  // « pt » n'est pas dans les types de la toile : c'est du JavaScript, on y entre par cette porte.
  (T as unknown as { pt(x: number, y: number, n: number): void }).pt(x - 0.5, y - 0.5, gris);
  T.finir();
}
/** Un arc, de « de » à « a » en tours (0 : en haut, dans le sens de la montre), comme `arc` des dessins. */
export function arc(x: number, y: number, rx: number, ry = rx, de = 0, a = 1): [number, number][] {
  const n = Math.max(8, Math.ceil(Math.max(rx, ry) * 4 * Math.abs(a - de)) + 4);
  return Array.from({ length: n + 1 }, (_, i) => {
    const w = (de + ((a - de) * i) / n) * 2 * Math.PI;
    return [x + rx * Math.sin(w), y - ry * Math.cos(w)];
  });
}
export const rond = (E: Toile, x: number, y: number, r: number, gris: number = BLANC, o: OptionsDeTrait = {}): void =>
  trait(E, arc(x, y, r), gris, o);
/** Le tour d'un rectangle aux coins ronds, tracé juste dedans. */
function tour(x: number, y: number, l: number, h: number, rayon: number): [number, number][] {
  const [a, b, c, d] = [x + 1, y + 1, x + l - 1, y + h - 1];
  const r = Math.max(0.5, Math.min(rayon - 1, (l - 2) / 2, (h - 2) / 2));
  return [
    ...arc(c - r, b + r, r, r, 0, 0.25),
    ...arc(c - r, d - r, r, r, 0.25, 0.5),
    ...arc(a + r, d - r, r, r, 0.5, 0.75),
    ...arc(a + r, b + r, r, r, 0.75, 1),
    [c - r, b],
  ];
}
/** Une forme fermée aux coins ronds : une touche de piano, le carré d'arrêt. */
export function forme(
  E: Toile,
  x: number,
  y: number,
  l: number,
  h: number,
  gris: number = FOND,
  { r = 4, teinte = null }: { r?: number; teinte?: Teinte | null } = {},
): void {
  trait(E, tour(x, y, l, h, r), gris, { teinte });
}
/** LE cadre : ce qu'on a choisi. Il n'y en a qu'un par écran ; la toile les compte. */
export function cadre(E: Toile, x: number, y: number, l: number, h: number, teinte: Teinte | null = null): void {
  E.cadres++;
  forme(E, x, y, l, h, BLANC, { r: 5, teinte });
}

export type Cote = 'g' | 'c' | 'd';
export interface OptionsDeMot {
  readonly n?: number;
  /** Unités par point de lettre : 2 (10 de haut) ou 1,5 (7,5) pour un libellé. */
  readonly z?: number;
  /** `x` est sa gauche, son milieu ou sa droite. */
  readonly a?: Cote;
  readonly teinte?: Teinte | null;
}
const gauche = (x: number, w: number, a: Cote): number => (a === 'c' ? x - w / 2 : a === 'd' ? x - w : x);

export const largeurMot = (s: string, z = 2): number => largeurPetit(s) * z;
/** Un mot en petites capitales, (x, y) en haut à gauche ; rend sa largeur. */
export function mot(E: Toile, x: number, y: number, s: string, o: OptionsDeMot = {}): number {
  const { n = MOT, z = 2, a = 'g', teinte = null } = o;
  const w = largeurMot(s, z);
  const x0 = gauche(x, w, a);
  const T = z === 2 ? E.vue({ z, x: x0, y, teinte }) : E.vue({ z, x: x0 - 0.25, y: y - 0.25, gras: 1.12, teinte });
  petit(T, 0, 0, s, n);
  T.finir();
  return w;
}
/** Un libellé : le même, en plus petit. */
export const lib = (E: Toile, x: number, y: number, s: string, o: OptionsDeMot = {}): number =>
  mot(E, x, y, s, { z: 1.5, ...o });
/** Un mot barré : ce qui est coupé. */
export function barre(E: Toile, x: number, y: number, s: string, o: OptionsDeMot = {}): number {
  const { z = 2, a = 'g' } = o;
  const w = mot(E, x, y, s, o);
  const x0 = gauche(x, w, a);
  const m = y + 2.5 * z;
  trait(
    E,
    [
      [x0 - 2, m],
      [x0 + w + 2, m],
    ],
    CLAIR,
    { gras: z / 2 },
  );
  return w;
}
export const largeurNombre = (s: string, r = 2, z = 2): number => largeurFin(s, r) * z;
/** Un nombre, ou un mot, en grandes lettres fines ; rend sa largeur. `r` : le rayon des lettres (2 : 18 de haut). */
export function nombre(
  E: Toile,
  x: number,
  y: number,
  s: string,
  o: OptionsDeMot & { readonly r?: number } = {},
): number {
  const { r = 2, n = BLANC, z = 2, a = 'g', teinte = null } = o;
  const w = largeurNombre(s, r, z);
  const T = E.vue({ z, x: gauche(x, w, a), y, teinte });
  fin(T, 0, 0, s, r, n);
  T.finir();
  return w;
}
/** Une valeur au milieu d'une case large de « l » : un peu plus petite plutôt que contre le cadre (« 2.75 », « 1/8 T »). */
export function nombreDansSaCase(E: Toile, cx: number, y: number, s: string, l: number, n: number): void {
  const z = Math.min(2, (2 * (l - 12)) / largeurNombre(s));
  nombre(E, cx, y + 4.5 * (2 - z), s, { n, a: 'c', z });
}
/** Le plus long début de ce mot qui tienne dans cette largeur. */
export function coupe(s: string, l: number, z = 1.5): string {
  while (largeurMot(s, z) > l && s.length > 1) s = s.slice(0, -1).trim();
  return s;
}

/** Le trait sous un mot : choisi, allumé ; en ambre et en tirets, il attend la mesure. */
export function sous(
  E: Toile,
  a: number,
  b: number,
  y: number,
  { n = FOND, teinte = null, attend = false }: { n?: number; teinte?: Teinte | null; attend?: boolean } = {},
): void {
  trait(
    E,
    [
      [a, y],
      [b, y],
    ],
    attend ? BLANC : n,
    {
      teinte: attend ? AMBRE : teinte,
      gras: n === FOND && !attend ? 0.7 : 1.1,
      tirets: attend ? [3, 2.4] : null,
    },
  );
}
/** Un mot qu'on choisit, `x` son milieu : souligné quand il l'est. */
export function choix(
  E: Toile,
  x: number,
  y: number,
  s: string,
  la: boolean,
  {
    teinte = null,
    z = 1.5,
    barree = false,
    attend = false,
    n = MOT,
  }: { teinte?: Teinte | null; z?: number; barree?: boolean; attend?: boolean; n?: number } = {},
): void {
  const w = largeurMot(s, z);
  (barree ? barre : mot)(E, x, y, s, { z, a: 'c', n: la ? BLANC : barree ? FAIBLE : n });
  if (la || attend) sous(E, x - w / 2, x + w / 2, y + 5 * z + 5.5, { n: BLANC, teinte, attend });
}
export function plus(E: Toile, x: number, y: number, n: number = CLAIR, r = 5): void {
  trait(E, [[x - r, y], [x + r, y]], n); // prettier-ignore
  trait(E, [[x, y - r], [x, y + r]], n); // prettier-ignore
}
/** « sens » : 1, vers la droite ; −1, vers la gauche. */
export function chevron(E: Toile, x: number, y: number, sens: number, n: number = CLAIR, r = 5): void {
  trait(E, [[x - sens * r * 0.5, y - r], [x + sens * r * 0.5, y], [x - sens * r * 0.5, y + r]], n); // prettier-ignore
}
/** Une petite flèche vers le bas, après un mot : il s'ouvre. */
export function deroule(E: Toile, x: number, y: number, n: number = CLAIR): void {
  trait(E, [[x, y], [x + 4, y + 4.5], [x + 8, y]], n); // prettier-ignore
}

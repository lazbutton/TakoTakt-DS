// Où va chaque chose sur la ligne d'un bras, en une fonction pure, en unités de la console (outils/maquette_compose/,
// `bras` de vivant.js). Essayée à toutes les tailles : essais/unitaires/compose-bras.test.ts.

export interface PlaceDeLaLigne {
  /** Le milieu de son signe ; où commence son nom, et ce qu'il a de large. */
  readonly signe: number;
  readonly nom: number;
  readonly large: number;
  /** Ce qu'a de large son son, sous le nom : jusque contre la lettre M, pour s'écrire en entier. */
  readonly largeSon: number;
  /** La taille de ces deux mots : un peu moins quand les huit lignes sont là. */
  readonly zNom: number;
  readonly zSon: number;
  /** Le milieu de M et de S, et ce que fait leur cible. */
  readonly couper: number;
  readonly seule: number;
  readonly case: number;
  /** La course du volume ; la droite de sa valeur ; où commencent les trois points. */
  readonly de: number;
  readonly a: number;
  readonly valeur: number;
  readonly points: number;
  /** En hauteur, depuis le haut de la ligne : le nom, le son, le trait du volume, celui du niveau ; et la demi-hauteur du
   * curseur. « serree » : plus la place d'un son sous le nom, il est à côté. */
  readonly serree: boolean;
  readonly yNom: number;
  readonly ySon: number;
  readonly yTrait: number;
  readonly yNiveau: number;
  readonly curseur: number;
}
const [SIGNE, NOM, AIR] = [10.7, 25, 5] as const;
/** La valeur, « -12.5 » ; la course du volume, au moins et au plus. */
const [VALEUR, COURSE, COURSE_LARGE] = [27, 46, 64] as const;
/** La taille de ses deux mots et ce qui les sépare : à l'aise, et quand les lignes sont basses. */
const [AISE, BASSE] = [
  { zNom: 1.6, zSon: 1.2, entre: 2.4 },
  { zNom: 1.45, zSon: 1.05, entre: 1.7 },
] as const;
const AISEE = 21;
/** Sous cette hauteur, le son va à côté du nom. */
const SERREE = 17;
/** La demi-largeur de la lettre M, et l'air avant elle. */
const LETTRE = 5;

/** Une lettre et son air, au moins : sur un grand écran, 24 points en font moins. */
const CASE = 14;

/** « l » × « h » : la ligne ; « points24 » : 24 points, en unités. */
export function placeDeLaLigne(l: number, h: number, points24: number): PlaceDeLaLigne {
  const cible = Math.max(points24, CASE);
  const points = l - cible;
  const valeur = points - 1;
  const a = valeur - VALEUR - AIR;
  // Ce qui dépasse la plus petite console va au nom d'abord, puis à la course.
  const course = Math.min(Math.max(COURSE, l * 0.19), COURSE_LARGE);
  const de = a - course;
  const seule = de - AIR - 1 - cible / 2;
  const couper = seule - cible;
  const serree = h < SERREE;
  const m = h / 2;
  const { zNom, zSon, entre } = h < AISEE ? BASSE : AISE;
  const haut = m - (5 * zNom + entre + 5 * zSon) / 2 - 0.5;
  return {
    signe: SIGNE,
    nom: NOM,
    large: couper - cible / 2 - 2 - NOM,
    largeSon: couper - LETTRE - NOM,
    zNom,
    zSon,
    couper,
    seule,
    case: cible,
    de,
    a,
    valeur,
    points,
    serree,
    yNom: serree ? m - 2.5 * zNom : haut,
    ySon: serree ? m - 2.5 * zSon + 0.8 : haut + 5 * zNom + entre,
    yTrait: serree ? m - 1 : m - 2.5,
    yNiveau: serree ? m + 3 : m + 4.5,
    curseur: serree ? 3 : 4.6,
  };
}

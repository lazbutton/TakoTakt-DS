// La carte des sons de la feuille en grand (carte_des_sons() des maquettes) : où tombe chaque son, le cercle des
// voisins et les noms qu'on écrit autour. Des fonctions pures. Les distances, les voisins, le son sous le doigt et la
// marche des flèches sont ceux de la Sonothèque (ecrans/sonotheque/carte.ts) ; seules les marges, qui suivent la
// planche, et la place des noms (recopiée d'etiquettes(), avec un cadre à soi) sont ici.
import type { Place } from '../../../modele';
import { CANON, cercle, MARGES, type Point } from '../../ecrans/sonotheque/carte';

/** La marge des points : la planche laisse 18 de côté, 14 en haut et 36 en bas, pour les mots des axes. */
export const BORDS = { gauche: 18, droite: 18, haut: 14, bas: 36 } as const;

/** La place à l'écran (y vers le haut : le brillant). */
export function placer(p: Place, largeur: number, hauteur: number): Point {
  return {
    x: BORDS.gauche + p.x * (largeur - BORDS.gauche - BORDS.droite),
    y: hauteur - BORDS.bas - p.y * (hauteur - BORDS.haut - BORDS.bas),
  };
}

/**
 * Les demi-axes du cercle des voisins. La Sonothèque compte les distances sur son dessin à elle (CANON) : ce sont les
 * mêmes voisins ici, donc le cercle s'étire comme le dessin, et il n'est rond que si le rapport est le même.
 */
export function ellipse(rayon: number, largeur: number, hauteur: number): { rx: number; ry: number } {
  const canon = cercle(rayon, CANON.largeur, CANON.hauteur);
  const trace = {
    l: CANON.largeur - MARGES.gauche - MARGES.droite,
    h: CANON.hauteur - MARGES.haut - MARGES.bas,
  };
  return {
    rx: (canon.rx / trace.l) * (largeur - BORDS.gauche - BORDS.droite),
    ry: (canon.ry / trace.h) * (hauteur - BORDS.haut - BORDS.bas),
  };
}

export interface ANommer {
  readonly id: string;
  readonly texte: string;
  readonly point: Point;
  /** Celui qu'on regarde : plus gros, et écrit en premier. */
  readonly choisi: boolean;
}

export interface Nom extends ANommer {
  /** Où commence l'écriture, sa hauteur de base, et de quel côté. */
  readonly x: number;
  readonly y: number;
  readonly ancre: 'start' | 'middle' | 'end';
  readonly taille: number;
}

/** La place d'un caractère d'Inter, à la louche : la même que la maquette. */
const LARGEUR_PAR_POINT = 0.56;

/** Les places qu'on essaie, l'une après l'autre : à droite et au-dessus d'abord pour le son qu'on regarde. */
const essais = (choisi: boolean, r: number): readonly (readonly [number, number, 'start' | 'middle' | 'end'])[] => [
  ...(choisi ? [[12, -8, 'start'] as const] : []),
  [r, 4, 'start'],
  [-r, 4, 'end'],
  [0, -r - 3, 'middle'],
  [0, r + 11, 'middle'],
  [r, -8, 'start'],
  [-r, 15, 'end'],
  [r, 15, 'start'],
  [-r, -8, 'end'],
];

type Boite = readonly [number, number, number, number];
const touche = (a: Boite, b: Boite): boolean => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

/** Les mots des axes et les bords, que les noms ne couvrent pas. */
export function obstaclesDesAxes(largeur: number, hauteur: number): readonly Boite[] {
  return [
    [8, hauteur - 20, 46, hauteur],
    [largeur - 46, hauteur - 20, largeur - 8, hauteur],
    [0, hauteur - 82, 20, hauteur - 26],
    [0, 4, 20, 64],
  ];
}

/**
 * Écrit chaque nom à la première place libre autour de son point, dans l'ordre reçu ; celui qui n'en a pas se tait.
 * « points » : les points eux-mêmes, qu'un nom ne couvre pas.
 */
export function nommer(
  noms: readonly ANommer[],
  points: readonly Point[],
  largeur: number,
  hauteur: number,
): readonly Nom[] {
  const pris: Boite[] = [
    ...points.map((p): Boite => [p.x - 4, p.y - 4, p.x + 4, p.y + 4]),
    ...obstaclesDesAxes(largeur, hauteur),
  ];
  const dits: Nom[] = [];
  for (const n of noms) {
    const taille = n.choisi ? 13 : 11;
    const l = n.texte.length * taille * LARGEUR_PAR_POINT;
    for (const [dx, dy, ancre] of essais(n.choisi, n.choisi ? 10 : 8)) {
      const x = n.point.x + dx;
      const y = n.point.y + dy;
      const xa = x - (ancre === 'start' ? 0 : ancre === 'end' ? l : l / 2);
      const boite: Boite = [xa - 2, y - taille, xa + l + 2, y + 3];
      if (boite[0] < 4 || boite[2] > largeur - 4 || boite[1] < 4 || boite[3] > hauteur - 4) continue;
      if (pris.some((q) => touche(q, boite))) continue;
      pris.push(boite);
      dits.push({ ...n, x, y, ancre, taille });
      break;
    }
  }
  return dits;
}

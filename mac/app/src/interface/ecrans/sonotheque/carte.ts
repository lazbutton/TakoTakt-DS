// La carte des sons : où tombe chacun à l'écran, qui est voisin de qui, et où écrire les noms sans qu'ils se
// couvrent (carte_sons() des maquettes). Des fonctions pures.
import type { Place } from '../../../modele';

/** La carte de Sonotheque.png : 562 × 322, le tracé de (36, 42) à (538, 290). */
export const CANON = { largeur: 562, hauteur: 322 } as const;
export const MARGES = { gauche: 36, droite: 24, haut: 42, bas: 32 } as const;
const TRACE_L = CANON.largeur - MARGES.gauche - MARGES.droite;
const TRACE_H = CANON.hauteur - MARGES.haut - MARGES.bas;
/** Les points du tracé de la maquette que fait un rayon de 1 % : à 20 %, le cercle fait 62. */
const PAR_POURCENT = 3.1;

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** La place à l'écran, pour une carte de cette taille (y vers le haut : le brillant). */
export function aLEcran(p: Place, largeur: number, hauteur: number): Point {
  return {
    x: MARGES.gauche + p.x * (largeur - MARGES.gauche - MARGES.droite),
    y: hauteur - MARGES.bas - p.y * (hauteur - MARGES.haut - MARGES.bas),
  };
}

/** Les demi-axes du cercle : rond à la taille de la maquette, étiré avec elle ensuite. */
export function cercle(rayon: number, largeur: number, hauteur: number): { rx: number; ry: number } {
  const r = rayon * PAR_POURCENT;
  return {
    rx: (r * (largeur - MARGES.gauche - MARGES.droite)) / TRACE_L,
    ry: (r * (hauteur - MARGES.haut - MARGES.bas)) / TRACE_H,
  };
}

/** Les sons à moins de ce rayon (en %) de celui-là, le plus proche d'abord ; lui-même n'en est pas. La taille de la
 * fenêtre n'y change rien. */
export function voisins(places: ReadonlyMap<string, Place>, autour: string, rayon: number): readonly string[] {
  const c = places.get(autour);
  if (c === undefined) return [];
  return [...places]
    .flatMap(([id, p]) => {
      const d = Math.hypot((p.x - c.x) * TRACE_L, (p.y - c.y) * TRACE_H);
      return id !== autour && d <= rayon * PAR_POURCENT ? [{ id, d }] : [];
    })
    .sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1))
    .map((v) => v.id);
}

/** Les n sons les plus proches (à la distance de l'écran de la maquette), sans celui-là. */
export function plusProches(places: ReadonlyMap<string, Place>, autour: string, n: number): readonly string[] {
  return voisins(places, autour, Infinity).slice(0, n);
}

/** Le son sous le doigt, à « portee » points au plus. */
export function sous(points: ReadonlyMap<string, Point>, x: number, y: number, portee = 14): string | null {
  let trouve: string | null = null;
  let mieux = portee;
  for (const [id, p] of points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d <= mieux) [trouve, mieux] = [id, d];
  }
  return trouve;
}

/** Le son le plus proche de ce côté (les flèches) : devant, et le moins de travers. */
export function versLeCote(
  points: ReadonlyMap<string, Point>,
  depuis: string,
  dx: -1 | 0 | 1,
  dy: -1 | 0 | 1,
): string | null {
  const d = points.get(depuis);
  if (d === undefined) return null;
  let trouve: string | null = null;
  let mieux = Infinity;
  for (const [id, p] of points) {
    const devant = (p.x - d.x) * dx + (p.y - d.y) * dy;
    const travers = Math.abs((p.x - d.x) * dy) + Math.abs((p.y - d.y) * dx);
    if (id === depuis || devant <= 0) continue;
    const cout = devant + 2 * travers;
    if (cout < mieux) [trouve, mieux] = [id, cout];
  }
  return trouve;
}

export interface ADire {
  readonly id: string;
  readonly texte: string;
  readonly point: Point;
  readonly sorte: 'choisi' | 'allume' | 'repere';
}

export interface Etiquette extends ADire {
  /** Où commence l'écriture, sa hauteur de base, et de quel côté. */
  readonly x: number;
  readonly y: number;
  readonly ancre: 'start' | 'middle' | 'end';
  readonly taille: number;
}

const TAILLES = { choisi: 14, allume: 11, repere: 11 } as const;
/** La place d'un caractère d'Inter, à la louche : la même que la maquette. */
const LARGEUR_PAR_POINT = 0.56;

/** Écrit chaque nom à la première place libre autour de son point, dans l'ordre reçu ; celui qui n'en a pas se tait. */
export function etiquettes(
  noms: readonly ADire[],
  obstacles: readonly Point[],
  largeur: number,
  hauteur: number,
): readonly Etiquette[] {
  const pris: (readonly [number, number, number, number])[] = obstacles.map((p) => [
    p.x - 5,
    p.y - 5,
    p.x + 5,
    p.y + 5,
  ]);
  const dits: Etiquette[] = [];
  for (const n of noms) {
    const taille = TAILLES[n.sorte];
    const { x, y } = n.point;
    const l = n.texte.length * taille * LARGEUR_PAR_POINT;
    const r = n.sorte === 'choisi' ? 10 : 8;
    const essais = [
      [r, 4, 'start'],
      [-r, 4, 'end'],
      [0, -r - 1, 'middle'],
      [0, r + 9, 'middle'],
      [r, -8, 'start'],
      [-r, 15, 'end'],
      [r, 15, 'start'],
      [-r, -8, 'end'],
    ] as const;
    for (const [dx, dy, ancre] of essais) {
      const xa = x + dx - (ancre === 'start' ? 0 : ancre === 'end' ? l : l / 2);
      const boite = [xa - 2, y + dy - taille, xa + l + 2, y + dy + 3] as const;
      const dehors =
        boite[0] < MARGES.gauche - 2 ||
        boite[2] > largeur - 8 ||
        boite[1] < MARGES.haut - 8 ||
        boite[3] > hauteur - MARGES.bas + 6;
      if (dehors) continue;
      if (pris.some((q) => boite[0] < q[2] && boite[2] > q[0] && boite[1] < q[3] && boite[3] > q[1])) continue;
      pris.push(boite);
      dits.push({ ...n, x: x + dx, y: y + dy, ancre, taille });
      break;
    }
  }
  return dits;
}

// Les petits signes de l'interface : ce que joue un bras, les onglets, défaire et refaire. Ceux de la maquette.
import type { Sorte } from '../../modele';
import type { Onglet } from './etat.svelte';
import type { Teinte, Toile } from './toile';
import { arc, BLANC, forme, grain, rond, trait } from './traits';

type Points = [number, number][];

/** Le signe d'un type, son milieu en (x, y). */
export function signe(
  E: Toile,
  quoi: Sorte | 'boucle' | 'entree',
  x: number,
  y: number,
  n: number,
  teinte: Teinte | null,
): void {
  const t = { teinte };
  switch (quoi) {
    case 'accords':
      for (const dy of [-5, 0, 5]) trait(E, [[x - 6, y + dy], [x + 6, y + dy]], n, t); // prettier-ignore
      return;
    case 'basse':
      trait(
        E,
        Array.from({ length: 25 }, (_, i) => [x - 7 + i * 0.58, y - 5 * Math.sin((i / 24) * 2 * Math.PI)] as const),
        n,
        t,
      );
      return;
    case 'arpege':
      for (let i = 0; i < 4; i++) grain(E, x - 6 + i * 4, y + 5 - i * 3.4, n, 1.4, teinte);
      return;
    case 'melodie':
      trait(E, [[x - 7, y + 4], [x - 3, y - 2], [x + 1, y + 1], [x + 7, y - 5]], n, t); // prettier-ignore
      return;
    case 'batterie':
      rond(E, x, y, 6.5, n, t);
      rond(E, x, y, 2.6, n, t);
      return;
    case 'boucle':
      trait(E, arc(x, y, 6, 6, 0.08, 0.92), n, t);
      trait(E, [[x + 2.2, y - 7.4], [x + 5.4, y - 3.4], [x + 0.6, y - 2.4]], n, t); // prettier-ignore
      return;
    case 'entree':
      // Une fiche, et son câble.
      trait(E, [[x + 7, y], [x + 2, y]], n, t); // prettier-ignore
      trait(E, [[x + 2, y - 3.4], [x - 4, y - 3.4], [x - 4, y + 3.4], [x + 2, y + 3.4], [x + 2, y - 3.4]], n, t); // prettier-ignore
      trait(E, [[x - 4, y], [x - 7, y]], n, t); // prettier-ignore
  }
}

/** Le signe d'un onglet, dans seize unités sur douze, son coin en (x, y). */
export function picto(E: Toile, onglet: Onglet, x: number, y: number, n: number): void {
  const l = (P: Points, gras = 1): void => trait(E, P, n, { gras });
  switch (onglet) {
    case 'tracks':
      rond(E, x + 8, y + 3.4, 3.6, n);
      for (const [a, b] of [[-6.5, 11], [-2.4, 12], [2.4, 12], [6.5, 11]] as const) // prettier-ignore
        l([[x + 8 + a * 0.32, y + 6.6], [x + 8 + a * 0.75, y + 9], [x + 8 + a, y + b]]); // prettier-ignore
      return;
    case 'steps':
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) grain(E, x + 2 + i * 4, y + 2 + j * 4, n, 0.85);
      return;
    case 'sound':
      l(Array.from({ length: 33 }, (_, i) => [x + i / 2, y + 6 - 4.5 * Math.sin((i / 32) * 2 * Math.PI)]));
      return;
    case 'chords':
      for (const [dy, r] of [[2, 15], [6, 10], [10, 13]] as const) l([[x + 1, y + dy], [x + r, y + dy]]); // prettier-ignore
      return;
    case 'scenes':
      for (let j = 0; j < 3; j++) {
        grain(E, x + 2, y + 2 + j * 4, n);
        l([[x + 6, y + 2 + j * 4], [x + 15, y + 2 + j * 4]]); // prettier-ignore
      }
      return;
    case 'touch':
      l([[x + 8, y - 1], [x + 8, y + 13]], 0.7); // prettier-ignore
      l([[x + 1, y + 6], [x + 15, y + 6]], 0.7); // prettier-ignore
      grain(E, x + 12, y + 2, n, 1.4);
      return;
    case 'mix':
      for (const [dx, k] of [
        [3, 3],
        [8, 8],
        [13, 5],
      ] as const) {
        // prettier-ignore
        l([[x + dx, y], [x + dx, y + 12]]); // prettier-ignore
        l([[x + dx - 2, y + k], [x + dx + 2, y + k]]); // prettier-ignore
      }
      return;
    case 'view':
      l(arc(x + 8, y + 12, 9.4, 11, -0.19, 0.19));
      l(arc(x + 8, y, 9.4, 11, 0.31, 0.69));
      rond(E, x + 8, y + 6, 2.2, n);
  }
}

/** La flèche qui revient (−1), celle qui repart (1), son milieu en (x, y). */
export function fleche(E: Toile, x: number, y: number, sens: 1 | -1, n: number): void {
  const X = (dx: number): number => x + sens * dx;
  const boucle = arc(x + 2, y + 1.2, 4.2, 4.2, 0, 0.5).map(([a, b]): [number, number] => [X(-(a - x)), b]);
  trait(E, [[X(6.5), y - 3], [X(-2), y - 3], ...boucle, [X(2), y + 5.4]], n); // prettier-ignore
  trait(E, [[X(3), y - 6.4], [X(6.5), y - 3], [X(3), y + 0.4]], n); // prettier-ignore
}

/** Lire (un triangle), arrêter (un carré). */
export function lecture(E: Toile, x: number, y: number, joue: boolean): void {
  if (joue) forme(E, x - 7, y - 7, 14, 14, BLANC, { r: 2 });
  else trait(E, [[x - 6, y - 9], [x + 9, y], [x - 6, y + 9], [x - 6, y - 9]], BLANC); // prettier-ignore
}

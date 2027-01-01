// Les deux choix de CATCH : combien de mesures, et de qui. Toucher passe au suivant et fait le tour ; glisser y va, et s'arrête
// au bout. La même case partout où l'on attrape (STEPS n'a pas la place : il dit seulement ce qu'elles valent).
import { atelier } from '../../etat/atelier.svelte';
import { BOUCLE as T } from '../../textes/bras-boucle';
import type { Contexte } from '../page';
import { CLAIR, couleurDuBras, FAIBLE, largeurMot, lib, mot } from '../traits';
import { capture, DUREES } from './capture.svelte';

/** Ce qu'il faut glisser pour passer au suivant, en unités. */
const CRAN = 22;

/** La place du bras qu'on prendra, de 1 à 8 ; null : tout. */
const laPlace = (): number | null => {
  const { de } = capture;
  return de === undefined ? null : atelier.places.indexOf(de) + 1;
};
/** Ce que CATCH prendra, en un mot. */
export const quoi = (): string => T.quoi(capture.mesures, laPlace());

/** « TRACK 8 » ne touche pas la case d'à côté. */
export const tailleDe = (l: number): number => Math.min((l - 8) / largeurMot(T.bras(8), 1), 2);
export const glisserLaDuree = () => ({
  valeur: (): number => DUREES.indexOf(capture.mesures),
  glisser: (d: number, v0: number): void =>
    capture.allonger(Math.round(v0 + d / CRAN) - DUREES.indexOf(capture.mesures)),
});
export function laDuree(X: Contexte, x: number, y: number, l: number, h: number): void {
  const m = y + h / 2;
  const z = tailleDe(l);
  mot(X.E, x + l / 2, m - 4 - 2.5 * z, T.dure(capture.mesures), { a: 'c', n: CLAIR, z });
  lib(X.E, x + l / 2, m + 5, T.derniere, { a: 'c', n: FAIBLE, z: 1.1 });
  X.cible(x, y, l, h, {
    nom: 'combien de mesures',
    faire: () => capture.allonger(1, true),
    ...glisserLaDuree(),
  });
}
export function dOu(X: Contexte, x: number, y: number, l: number, h: number): void {
  const m = y + h / 2;
  const place = laPlace();
  const teinte = place === null ? null : couleurDuBras(place);
  const z = tailleDe(l);
  mot(X.E, x + l / 2, m - 4 - 2.5 * z, place === null ? T.tout : T.bras(place), { a: 'c', n: CLAIR, teinte, z });
  lib(X.E, x + l / 2, m + 5, T.dOu, { a: 'c', n: FAIBLE, z: 1.1 });
  X.cible(x, y, l, h, {
    nom: 'd’où l’attraper',
    faire: () => capture.changer(1, true),
    valeur: () => laPlace() ?? 0,
    glisser: (d, v0) => capture.changer(Math.round(v0 + d / CRAN) - (laPlace() ?? 0)),
  });
}

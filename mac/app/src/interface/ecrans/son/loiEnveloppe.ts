// La loi des enveloppes du moteur (voix/enveloppes/LISEZMOI.md), à dessiner : composants/courbes.ts n'a ni la
// courbe, ni celle de l'attaque, ni la boucle. Essayé dans essais/unitaires/son-enveloppe.test.ts.
import { chemin, RAIDEUR } from '../modulation/lois';
import type { ReglagesEnveloppe } from '../../composants';

export interface Enveloppe extends ReglagesEnveloppe {
  /** −100 à 100 : la courbe du déclin et de la relâche ; 0 : exponentielle (la DS), 100 : droite. */
  courbe: number;
  /** −100 à 100 : celle de l'attaque ; 0 : droite. */
  courbe_attaque: number;
  boucle: number;
}

const attaque = (e: Enveloppe, de: number, u: number): number =>
  de + (1 - de) * chemin(u, (RAIDEUR * e.courbe_attaque) / 100);
const descente = (e: Enveloppe, u: number): number => chemin(u, RAIDEUR * (1 - e.courbe / 100));

/** La durée d'un tour de boucle : attaque, palier, déclin. */
export const tourDeBoucle = (e: Enveloppe): number => e.attaque + e.palier + e.declin;

/** La valeur (0 à 1) pendant que la note est tenue, « u » ms après l'appui. */
function tenue(e: Enveloppe, u: number): number {
  const maintien = e.maintien / 100;
  let v = u - e.delai;
  if (v < 0) return 0;
  // La boucle repart du maintien, sur la même courbe d'attaque, dans toute sa durée.
  let depart = 0;
  const tour = tourDeBoucle(e);
  if (e.boucle >= 0.5 && tour >= 1 && v >= tour) {
    v = (v - tour) % tour;
    depart = maintien;
  }
  if (v < e.attaque) return attaque(e, depart, v / e.attaque);
  v -= e.attaque + e.palier;
  if (v < 0) return 1;
  if (v < e.declin) return 1 - (1 - maintien) * descente(e, v / e.declin);
  return maintien;
}

/** La valeur à l'instant t (ms) d'une note tenue « duree » ms puis lâchée. */
export function valeur(e: Enveloppe, duree: number, t: number): number {
  if (t < duree) return tenue(e, t);
  const u = (t - duree) / Math.max(e.relache, 0.01);
  return u >= 1 ? 0 : tenue(e, duree) * (1 - descente(e, u));
}

/** La courbe d'attaque qui fait passer par « y » (0 à 1) le milieu d'une attaque partie de zéro. */
export function courbeAttaqueParLeMilieu(y: number): number {
  const v = Math.min(Math.max(y, 0.02), 0.98);
  const k = -2 * Math.log(1 / v - 1);
  return Math.min(Math.max((100 * k) / RAIDEUR, -100), 100);
}

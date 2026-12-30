/* Quand joue un pas (S721) : pas.condition et frappe.condition, les mêmes choix dans le même ordre. Le moteur compte les
 * tours de la boucle depuis le départ de la scène ; ici, seulement ce que l'app doit en savoir pour ne rien perdre. */
import { reglage } from '../gen/registre';
import { valeurParmi, type Pas } from './projet';
import { enTour } from './variations';

export type Conditionne = 'pas.condition' | 'frappe.condition';
const CHOIX: readonly string[] = reglage('pas.condition').choix ?? [];
export const CONDITIONS = {
  toujours: CHOIX.indexOf('Always'),
  premier: CHOIX.indexOf('First'),
  fill: CHOIX.indexOf('Fill'),
  horsFill: CHOIX.indexOf('No fill'),
} as const;

/** « 3:4 » : le troisième tour de chaque quatre. Les autres choix ne tournent pas. */
const unTour = (condition: number): readonly [number, number] => {
  const [le, sur] = (CHOIX[condition] ?? '').split(':').map(Number);
  return le === undefined || sur === undefined ? [1, 1] : [le, sur];
};

/** Joue-t-il au premier tour de sa scène, hors d'un fill ? C'est ce tour qu'en garde une machine sans conditions. */
export function joueDAbord(condition: number): boolean {
  const { toujours, premier, horsFill } = CONDITIONS;
  if (condition === toujours || condition === premier || condition === horsFill) return true;
  return (CHOIX[condition] ?? '').includes(':') && unTour(condition)[0] === 1;
}

const sert = (x: Pas): boolean =>
  valeurParmi(x.reglages, reglage(x.reglages['frappe.actif'] === undefined ? 'pas.actif' : 'frappe.actif')) === 1 ||
  Object.keys(x.verrous).length > 0;

/** Les conditions des pas qui servent dans cette boucle, « Always » à part. */
export const conditionsDe = (pas: readonly Pas[], quoi: Conditionne, variation: number, longueur: number): number[] =>
  enTour(pas, variation)
    .slice(0, longueur)
    .filter(sert)
    .map((x) => valeurParmi(x.reglages, reglage(quoi)))
    .filter((c) => c !== CONDITIONS.toujours);

/** Au bout de combien de tours celle-ci se répète. */
export const toursDe = (condition: number): number => unTour(condition)[1];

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
  pasPremier: CHOIX.indexOf('Not first'),
  dernier: CHOIX.indexOf('Last'),
  fill: CHOIX.indexOf('Fill'),
  horsFill: CHOIX.indexOf('No fill'),
} as const;

/** « 3:4 » : le troisième tour de chaque quatre. null : un choix qui ne tourne pas. */
export const cycleDe = (condition: number): readonly [number, number] | null => {
  const [le, sur] = (CHOIX[condition] ?? '').split(':').map(Number);
  return le === undefined || sur === undefined ? null : [le, sur];
};

/** Un passage de la boucle par ce pas : son tour depuis le départ de la scène, à partir de 0 ; « dernier » : la scène
 * finit avant le suivant ; « fill » : un fill joue. */
export interface Passage {
  readonly tour: number;
  readonly dernier: boolean;
  readonly fill: boolean;
}
/** Joue-t-il à ce passage ? La chance, elle, se tire après. */
export function joueAuPassage(condition: number, { tour, dernier, fill }: Passage): boolean {
  const c = CONDITIONS;
  if (condition === c.premier) return tour === 0;
  if (condition === c.pasPremier) return tour !== 0;
  if (condition === c.dernier) return dernier;
  if (condition === c.fill) return fill;
  if (condition === c.horsFill) return !fill;
  const cycle = cycleDe(condition);
  return cycle === null || tour % cycle[1] === cycle[0] - 1;
}

/** Joue-t-il au premier tour de sa scène, hors d'un fill ? C'est ce tour qu'en garde une machine sans conditions. */
export const joueDAbord = (condition: number): boolean =>
  joueAuPassage(condition, { tour: 0, dernier: false, fill: false });

/** Une boucle qui joue, en pas à elle depuis le début du morceau : où elle en est, « debut » et « fin » de sa scène (null :
 * on ne sait pas quand elle finira), sa longueur. */
export interface Boucle {
  readonly ici: number;
  readonly debut: number;
  readonly fin: number | null;
  readonly longueur: number;
  readonly fill: boolean;
}
/** Le passage en cours par le pas de ce rang dans la boucle : la même loi que le moteur (Sequenceur::condition_tenue). Les
 * pas se comptent depuis le début du morceau, les tours depuis le départ de la scène. */
export function passageDans({ ici, debut, fin, longueur, fill }: Boucle, rang: number): Passage {
  const k = ici - (ici % longueur) + rang;
  return {
    tour: Math.floor(Math.max(k - debut, 0) / longueur),
    dernier: fin !== null && k + longueur >= fin,
    fill,
  };
}

const sert = (x: Pas): boolean =>
  valeurParmi(x.reglages, reglage(x.reglages['frappe.actif'] === undefined ? 'pas.actif' : 'frappe.actif')) === 1 ||
  Object.keys(x.verrous).length > 0;

/** Les conditions des pas qui servent dans cette boucle, « Always » à part. */
export const conditionsDe = (
  pas: readonly Pas[],
  quoi: Conditionne,
  variation: number,
  longueur: number,
  tour?: number,
): number[] =>
  enTour(pas, variation, tour)
    .slice(0, longueur)
    .filter(sert)
    .map((x) => valeurParmi(x.reglages, reglage(quoi)))
    .filter((c) => c !== CONDITIONS.toujours);

/** Au bout de combien de tours celle-ci se répète. */
export const toursDe = (condition: number): number => cycleDe(condition)?.[1] ?? 1;

// La gamme du morceau, sans écran : ses sept notes, la place d'une note dans la gamme, le degré d'un accord
// (I, ii, bIII). La boucle s'en sert pour ranger la mélodie et nommer les accords ; les lieux aussi.
import { reglage } from '../../../gen/registre';
import { auMorceau, valeurDe, valeurParmi, type Projet, type Reglages } from '../../../modele';
import { notesDe } from '../../etat/accords';

/** Les demi-tons de chaque mode, au rang du choix « morceau.mode ». */
export const GAMMES: readonly (readonly number[])[] = [
  [0, 2, 4, 5, 7, 9, 11],
  [0, 2, 3, 5, 7, 8, 10],
  [0, 2, 3, 5, 7, 9, 10],
  [0, 1, 3, 5, 7, 8, 10],
  [0, 2, 4, 6, 7, 9, 11],
  [0, 2, 4, 5, 7, 9, 10],
  [0, 2, 3, 5, 7, 8, 11],
  [0, 1, 4, 5, 7, 8, 10],
];

export interface Gamme {
  /** De 0 (C) à 11 (B). */
  readonly tonique: number;
  readonly mode: number;
  /** Ses sept demi-tons, depuis la tonique. */
  readonly demiTons: readonly number[];
}

export function gammeDe(p: Projet): Gamme {
  const tonique = valeurDe(p, auMorceau('morceau.tonique'));
  const mode = valeurDe(p, auMorceau('morceau.mode'));
  return { tonique, mode, demiTons: GAMMES[mode] ?? GAMMES[0] ?? [] };
}

/**
 * La place d'une note sur l'échelle de la gamme : sept échelons par octave, le 0 à la tonique sous le do 0. Une
 * note hors de la gamme tombe entre deux échelons (un demi de plus que celui du dessous).
 */
export function echelon(g: Gamme, note: number): number {
  const depuis = note - g.tonique;
  const octave = Math.floor(depuis / 12);
  const demi = depuis - 12 * octave;
  let rang = 0;
  for (const [i, d] of g.demiTons.entries()) if (d <= demi) rang = i;
  return 7 * octave + rang + (g.demiTons[rang] === demi ? 0 : 0.5);
}

/** La note d'un échelon entier de la gamme. */
export function noteDeLEchelon(g: Gamme, rang: number): number {
  const octave = Math.floor(rang / 7);
  return g.tonique + 12 * octave + (g.demiTons[rang - 7 * octave] ?? 0);
}

/** Le triton : une quinte abaissée sous un accord majeur (bV), une quarte montée sous un accord mineur ou diminué
 * (#iv, le quatrième degré du lydien). */
const TRITON = 6;
const DEGRES = ['I', 'bII', 'II', 'bIII', 'III', 'IV', 'bV', 'V', 'bVI', 'VI', 'bVII', 'VII'];

/** Le degré d'un accord dans la tonalité, compté sur la gamme majeure : « I », « ii », « bIII », « #iv ». En
 * minuscules quand sa tierce est mineure. */
export function degreDe(tonique: number, accord: Reglages): string {
  const fondamentale = valeurParmi(accord, reglage('accord.fondamentale'));
  const ecart = (((fondamentale - tonique) % 12) + 12) % 12;
  const nom = DEGRES[ecart] ?? '';
  // La tierce, lue sur l'accord nu : ni renversement, ni voicing.
  const nu = notesDe({ 'accord.qualite': valeurParmi(accord, reglage('accord.qualite')) });
  const mineure = (nu[1] ?? 0) - (nu[0] ?? 0) === 3;
  if (mineure && ecart === TRITON) return '#iv';
  return mineure ? nom.replace(/[IV]+/, (chiffres) => chiffres.toLowerCase()) : nom;
}

// La gamme et les accords, vus du modèle. L'interface a les siens (interface/ecrans/morceau/gamme.ts,
// interface/etat/accords.ts) et le modèle n'importe rien d'elle : ces deux tables sont donc ici une seconde fois, et
// essais/unitaires/oreille-passage.test.ts vérifie qu'elles disent la même chose.
import { reglage } from '../../gen/registre';
import { auMorceau, valeurDe, type Projet } from '../projet';

export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const borne = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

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
/** Le rang du mode mineur : le seul que la maquette connaisse. */
export const MINEUR = 1;

/** Les intervalles de chaque qualité d'accord, au rang du choix « accord.qualite ». */
export const INTERVALLES: readonly (readonly number[])[] = [
  [0, 4, 7],
  [0, 3, 7],
  [0, 4, 7, 10],
  [0, 4, 7, 11],
  [0, 3, 7, 10],
  [0, 3, 6, 10],
  [0, 3, 6],
  [0, 3, 6, 9],
  [0, 4, 8],
  [0, 2, 7],
  [0, 5, 7],
  [0, 5, 7, 10],
  [0, 4, 7, 9],
  [0, 3, 7, 9],
  [0, 4, 7, 14],
  [0, 3, 7, 14],
  [0, 4, 7, 10, 14],
  [0, 4, 7, 11, 14],
  [0, 3, 7, 10, 14],
  [0, 3, 7, 11],
  [0, 7],
  [0, 3, 7, 10, 17],
  [0, 4, 7, 10, 21],
  [0, 5, 7, 10, 21],
  [0, 4, 7, 10, 13],
  [0, 4, 7, 10, 15],
  [0, 4, 8, 10, 15],
  [0, 4, 7, 11, 18],
  [0, 3, 7, 11, 14],
  [0, 4, 7, 9, 14],
  [0, 3, 7, 9, 14],
];

export interface Gamme {
  /** De 0 (C) à 11 (B). */
  readonly tonique: number;
  /** Ses sept demi-tons, depuis la tonique. */
  readonly demiTons: readonly number[];
}

export const laGamme = (tonique: number, mode: number): Gamme => ({
  tonique,
  demiTons: GAMMES[mode] ?? GAMMES[0] ?? [],
});

/** Celle du morceau : KEY et SCALE. */
export const gammeDuMorceau = (p: Projet): Gamme =>
  laGamme(valeurDe(p, auMorceau('morceau.tonique')), valeurDe(p, auMorceau('morceau.mode')));

/** La maison, le degré 0 : la tonique, dans l'octave du C3 (60). */
const MAISON = 60;

/** La note d'un degré : sept par octave, 0 à la maison, des négatifs dessous. */
export const noteDuDegre = (g: Gamme, d: number): number =>
  MAISON + g.tonique + 12 * Math.floor(d / 7) + (g.demiTons[mod(d, 7)] ?? 0);

/**
 * Le degré d'une note. Hors de la gamme, elle n'en a pas : c'est celui du dessous, avec « dehors » ; celui du dessus si
 * ce serait la tonique, car une note qui frotte contre elle n'est pas rentrée.
 */
export function degreDeLaNote(g: Gamme, note: number): { readonly d: number; readonly dehors: boolean } {
  const depuis = note - MAISON - g.tonique;
  const [octave, demi] = [Math.floor(depuis / 12), mod(depuis, 12)];
  const rang = g.demiTons.findLastIndex((x) => x <= demi);
  if (g.demiTons[rang] === demi) return { d: 7 * octave + rang, dehors: false };
  return { d: 7 * octave + (rang === 0 ? 1 : rang), dehors: true };
}

export const estDansLaGamme = (g: Gamme, note: number): boolean => g.demiTons.includes(mod(note - g.tonique, 12));

/** « C#7 » : le nom d'un accord, sans sa basse. L'accord majeur ne dit pas sa qualité. */
export function nomDeLAccord(fondamentale: number, qualite: number): string {
  const nom = reglage('accord.fondamentale').choix[fondamentale] ?? '';
  return `${nom}${qualite === 0 ? '' : (reglage('accord.qualite').choix[qualite] ?? '')}`;
}

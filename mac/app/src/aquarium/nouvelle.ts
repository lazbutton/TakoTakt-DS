// Ce que l'Atelier dit à l'iPad, soixante fois par seconde : où en est le morceau, et ce qui passe. Le morceau lui-même ne
// se dit que quand il change. Tout est nombres, mots et listes : c'est du JSON tel quel.
import type { Sujet } from '../interface/pupitre/dessin';
import type { Lu, MotifDessine } from '../interface/pupitre/lecture';
import type { Forme } from './disposition';

/** À chaque version de ce fichier que l'ancienne page ne saurait pas lire. */
export const LANGUE = 2;

export interface Nouvelle {
  /** L'heure du Mac, en secondes. */
  readonly h: number;
  readonly pas: number;
  readonly tempo: number;
  readonly joue: boolean;
  /** Par tranche, de 0 à 1. */
  readonly niveaux: readonly number[];
  /** Ce qui passe : il suit nos gestes. */
  readonly sujet: Sujet;
  /** Où sont les cases (disposition.ts), et ce que montre chacune ; null : ce qui passe. */
  readonly forme: Forme;
  readonly cases: readonly (Sujet | null)[];
  /** Les notes jouées à la main depuis la dernière fois : la tranche, la note, la vélocité (0 : lâchée). */
  readonly mains?: readonly (readonly [number, number, number])[];
  /** Quand ils changent. */
  readonly lu?: Lu;
  readonly motif?: MotifDessine;
}
/** Ce que l'iPad répond : on l'a touché, ou ce dessin a échoué (ReponseDeLIPad, dans ../pont/api.ts). */
export type Reponse =
  { readonly quoi: 'suivante' } | { readonly quoi: 'refus'; readonly ecran: string; readonly raison: string };

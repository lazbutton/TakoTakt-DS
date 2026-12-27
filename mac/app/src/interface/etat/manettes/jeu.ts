// Ce que l'app donne aux rôles (de-compo.svelte.ts). Ce qui ne dépend pas d'eux (les ports, les réglages, les envois,
// les lumières) est à ../manettes.svelte.ts, qui les mène.
import type { NomAppareil, Octets, Reglages } from '../../../modele/manettes/compo';
import type { Horloge } from '../../../pont/regroupeur';

/** Ce que l'app donne à un jeu de rôles. */
export interface Hote {
  readonly horloge: Horloge;
  readonly reglages: Reglages;
  /** Entourer et nommer à l'écran ce que tient chacun. */
  readonly reperes: boolean;
  envoyer(a: NomAppareil, octets: Octets): void;
  /** L'appareil a pu tout oublier : toutes ses lumières repartent. */
  rallumer(a: NomAppareil): void;
}

// Un jeu de rôles : ce qu'une fenêtre fait des deux contrôleurs. Celle d'aujourd'hui a le sien (des-lieux.svelte.ts),
// la fenêtre à deux modes l'autre (de-compo.svelte.ts). Ce qui ne dépend pas de la fenêtre (les ports, les réglages, les
// envois, les lumières) est à ../manettes.svelte.ts, qui mène l'un ou l'autre.
import type { Commande, Evenement, Lumieres, Message, NomAppareil, Octets, Reglages } from '../../../modele/manettes';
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

export interface Jeu {
  /** Branché, et on s'en sert. */
  branche(a: NomAppareil): boolean;
  /** Le programme où est le MiniLab, d'après ce qu'il envoie ; null : on ne sait pas. */
  readonly programme: 'daw' | 'arturia' | null;
  brancher(a: NomAppareil): void;
  /** Il s'en va, au besoin en plein geste : ce qu'il tenait se rend. */
  debrancher(a: NomAppareil): void;
  /** Lui redit bonjour, sans rien lâcher. */
  saluer(a: NomAppareil): void;
  recevoir(ev: Evenement): void;
  commandeDe(m: Message): Commande | null;
  lumieres(): Lumieres;
  /** La piste que jouent les claviers : sa tranche. */
  pisteDuClavier(): number;
  /** Lit tout ce dont dépend ce qu'on montre : ce qu'un effet doit suivre. */
  observer(): void;
  /** L'app a changé : l'écran dit ce que montrent les appareils. */
  suivre(): void;
}

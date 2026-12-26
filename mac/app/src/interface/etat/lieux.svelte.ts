// TakoTakt Atelier : ce que la fenêtre a d'ouvert et ce qu'on y tient. La feuille ouverte par-dessus, la mesure qu'on
// regarde, le pas qu'on tient, l'accord choisi dans la progression, ce que la barre dit des contrôleurs. Il s'ajoute à
// « atelier » sans rien lui retirer : la piste choisie reste atelier.piste, une seule pour l'écran et pour les
// contrôleurs.
//
//   lieux.choisirPiste(3)           lieux.choisirAccord(1)        (la progression, à la place d'une piste)
//   lieux.regarder(2)               lieux.tenir({ pas: 4, rangee: 0 })
//   lieux.ouvrir('sons')            lieux.fermer()                lieux.ranger()
import { NOMBRES } from '../../gen/registre';
import { auMorceau, type Json } from '../../modele';
import type { RoleDuBas } from '../../modele/manettes/compo/types';
import { atelier } from './atelier.svelte';
import { Garde, parmi } from './garder';

/** Les mesures de la boucle. */
export const MESURES = 4;
export const PAS_PAR_MESURE = 16;

/** Le pas qu'on tient (à la souris, ou d'un pad) : son rang dans le motif, de 0 à 63, et sa rangée dans la grille
 * du lieu, comptée du haut (à la batterie : le fût). */
export interface PasTenu {
  readonly pas: number;
  readonly rangee: number;
}
/** La feuille ouverte : le nom de son dossier, et ce que lui dit celui qui l'ouvre. */
export interface FeuilleOuverte {
  readonly nom: string;
  readonly pour: Json;
}
/** Ce que l'écran montre des contrôleurs : les rôles l'écrivent (etat/manettes/de-compo.svelte.ts). */
export interface Manettes {
  readonly apc: boolean;
  readonly minilab: boolean;
  readonly bcr: boolean;
  /** Entourer et nommer à l'écran ce que tient chaque contrôleur (les coins blancs, les étiquettes). */
  readonly reperes: boolean;
  /** Les pads de l'APC montrent les pas de la grille. Faux : autre chose (les notes, les scènes), et les coins blancs
   * de la grille se taisent. */
  readonly pads?: boolean;
  /** Ce que font les boutons du bas de l'APC, et si Shift l'y a gardé. */
  readonly bas?: { readonly role: RoleDuBas; readonly garde: boolean };
  /** Les molettes du MiniLab qu'une main tourne, comptées de 0 : la macro se montre tenue. */
  readonly molettes?: readonly number[];
  /** Devant un kit : les huit molettes, et la centrale, sont au fût choisi (futs.choisi) et non aux macros. */
  readonly molettesAuFut?: boolean;
  /** Le bas et les faders de l'APC sont aux huit fûts d'un kit, le neuvième à ce kit ; ceux qu'une main mène. */
  readonly basAuxFuts?: boolean;
  readonly fadersDesFuts?: readonly number[];
}
export class Lieux {
  feuille = $state.raw<FeuilleOuverte | null>(null);
  /** Celle que rendra « fermer » (ouvrirPardessus). */
  private dessous: FeuilleOuverte | null = null;
  pasTenu = $state.raw<PasTenu | null>(null);
  manettes = $state.raw<Manettes>({ apc: false, minilab: false, bcr: false, reperes: false });
  /** Ce que la fenêtre fait d'une commande du menu de macOS, tant qu'elle est montrée ; vrai : c'est
   * fait. Elle le pose en arrivant (modes/Fenetre.svelte). */
  commande: ((commande: string) => boolean) | null = null;

  // Gardée avec le projet (etat/garder.ts) : un projet rouvert revient où on l'a laissé.
  private readonly gardeMesure = new Garde('grille.mesure', 0, parmi(MESURES));
  /** L'accord choisi dans la progression ; −1 : c'est une piste qui est choisie. */
  private choisi = $state(-1);

  /** La mesure de la boucle qu'on regarde, de 0 à 3. */
  readonly mesure = $derived(this.gardeMesure.v);
  /** L'accord choisi dans la progression ; null : une piste est choisie. */
  readonly accord = $derived.by((): number | null => {
    const n = Math.min(atelier.valeur(auMorceau('morceau.nb_accords')), NOMBRES.accords);
    return this.choisi < 0 ? null : Math.min(this.choisi, n - 1);
  });
  /** Revient à ce qu'on travaille : un son à l'essai se décide, les feuilles se ferment, le pas tenu se lâche. */
  ranger(): void {
    atelier.finirEssai();
    this.toutFermer();
    this.pasTenu = null;
  }

  // --- Choisir -------------------------------------------------------------------------------------

  /** Une piste (0 à 4) : la même pour l'écran et pour les contrôleurs. La progression n'est plus choisie. */
  choisirPiste(tranche: number): void {
    if (tranche !== atelier.piste || this.choisi >= 0) this.pasTenu = null;
    this.choisi = -1;
    atelier.choisirPiste(tranche);
  }
  /** Un accord de la progression, à la place d'une piste. */
  choisirAccord(rang: number): void {
    atelier.finirEssai();
    this.pasTenu = null;
    this.choisi = Math.max(0, Math.trunc(rang));
  }
  regarder(mesure: number): void {
    this.gardeMesure.v = Math.min(Math.max(Math.trunc(mesure), 0), MESURES - 1);
  }
  tenir(pas: PasTenu | null): void {
    this.pasTenu = pas;
    if (pas !== null) this.regarder(Math.floor(pas.pas / PAS_PAR_MESURE));
  }

  // --- Les feuilles --------------------------------------------------------------------------------

  private toutFermer(): void {
    this.feuille = null;
    this.dessous = null;
  }
  /** Pose une feuille par-dessus : le nom de son dossier dans feuilles/. « pour » : ce qu'on veut lui dire. */
  ouvrir(nom: string, pour: Json = null): void {
    this.dessous = null;
    this.feuille = { nom, pour };
  }
  /** Pose une feuille par-dessus celle qui est ouverte : la fermer la rend (Réglages, ouvert du départ). */
  ouvrirPardessus(nom: string, pour: Json = null): void {
    const dessous = this.feuille?.nom === nom ? this.dessous : this.feuille;
    this.ouvrir(nom, pour);
    this.dessous = dessous;
  }
  fermer(): void {
    this.feuille = this.dessous;
    this.dessous = null;
  }
}

/** Celui de l'app. */
export const lieux = new Lieux();

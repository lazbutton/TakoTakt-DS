// TakoTakt Atelier, la nouvelle interface : où l'on est. Le lieu (Composer, Jouer, Sculpter, Mixer), le mode
// (Simple, Complet), la feuille ouverte par-dessus, la mesure qu'on regarde, le pas qu'on tient, l'accord choisi dans
// la progression. Il s'ajoute à « atelier » sans rien lui retirer : la piste choisie reste atelier.piste, une seule
// pour l'écran et pour les contrôleurs. Le mode d'emploi : ../fenetre/LISEZMOI.md.
//
//   lieux.aller('jouer')            lieux.choisirMode('complet')
//   lieux.choisirPiste(3)           lieux.choisirAccord(1)        (la progression, à la place d'une piste)
//   lieux.regarder(2)               lieux.tenir({ pas: 4, rangee: 0 })
//   lieux.ouvrir('sons')            lieux.fermer()
//   lieux.montre                    le dossier de lieux/ qui se montre : « composer », « accords », « jouer-complet »…
import { NOMBRES, TRANCHES } from '../../gen/registre';
import { auMorceau, type Json } from '../../modele';
import { atelier } from './atelier.svelte';
import { Garde, parmi } from './garder';

/** Les quatre lieux de la barre. Sculpter et Mixer n'existent qu'en mode complet. */
export const LIEUX = ['composer', 'jouer', 'sculpter', 'mixer'] as const;
export type Lieu = (typeof LIEUX)[number];
export const MODES = ['simple', 'complet'] as const;
export type Mode = (typeof MODES)[number];
/** Les dossiers de lieux/ : ce que la fenêtre montre sous la barre. */
export const NOMS_DE_LIEUX = [
  'composer',
  'accords',
  'jouer',
  'composer-complet',
  'jouer-complet',
  'sculpter',
  'mixer',
] as const;
export type NomDeLieu = (typeof NOMS_DE_LIEUX)[number];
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
/** Ce que la barre et le dock montrent des contrôleurs. S71 l'écrit (etat/manettes.svelte.ts). */
export interface Manettes {
  readonly apc: boolean;
  readonly minilab: boolean;
  readonly bcr: boolean;
  /** Choisir une piste sur l'un la choisit sur l'autre. */
  readonly lies: boolean;
  /** Entourer et nommer à l'écran ce que tient chaque contrôleur (les coins blancs, les étiquettes). */
  readonly reperes: boolean;
}
export type Interface = 'ancienne' | 'nouvelle';

const CLE_INTERFACE = 'interface';
const CLE_MODE = 'grille.mode';
/** Ce qui est à l'app, et non au projet. Sans fenêtre (un essai sous Node), rien ne se garde. */
function lu(cle: string): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(cle);
  } catch {
    return null;
  }
}
function noter(cle: string, valeur: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(cle, valeur);
  } catch (e) {
    console.warn(`${cle} : ${String(e)}`);
  }
}

const unLieu = (v: Json): v is Lieu => LIEUX.some((l) => l === v);

export class Lieux {
  /** Laquelle des deux interfaces la fenêtre montre : la nouvelle (S82), sauf pour qui a choisi l'ancienne. À l'app. */
  interface = $state<Interface>(lu(CLE_INTERFACE) === 'ancienne' ? 'ancienne' : 'nouvelle');
  /** À l'app : il vaut pour tous les projets. */
  mode = $state<Mode>(lu(CLE_MODE) === 'complet' ? 'complet' : 'simple');
  feuille = $state.raw<FeuilleOuverte | null>(null);
  /** Celle que rendra « fermer » (ouvrirPardessus). */
  private dessous: FeuilleOuverte | null = null;
  pasTenu = $state.raw<PasTenu | null>(null);
  manettes = $state.raw<Manettes>({ apc: false, minilab: false, bcr: false, lies: true, reperes: false });
  /** Ce que la nouvelle fenêtre fait d'une commande du menu de macOS, tant qu'elle est montrée ; vrai : c'est
   * fait. Elle le pose en arrivant (fenetre/Fenetre.svelte). */
  commande: ((commande: string) => boolean) | null = null;

  // Gardés avec le projet (etat/garder.ts) : un projet rouvert revient où on l'a laissé.
  private readonly gardeLieu = new Garde<Lieu>('grille.lieu', 'composer', unLieu);
  private readonly gardeMesure = new Garde('grille.mesure', 0, parmi(MESURES));
  /** L'accord choisi dans la progression ; −1 : c'est une piste qui est choisie. */
  private choisi = $state(-1);

  /** Le lieu où l'on est. En mode simple, il n'y en a que deux. */
  readonly lieu = $derived.by((): Lieu => {
    const l = this.gardeLieu.v;
    return this.mode === 'simple' && (l === 'sculpter' || l === 'mixer') ? 'composer' : l;
  });
  /** Les lieux que montre la barre. */
  readonly offerts = $derived(this.mode === 'complet' ? LIEUX : LIEUX.slice(0, 2));
  /** La mesure de la boucle qu'on regarde, de 0 à 3. */
  readonly mesure = $derived(this.gardeMesure.v);
  /** L'accord choisi dans la progression ; null : une piste est choisie. */
  readonly accord = $derived.by((): number | null => {
    const n = Math.min(atelier.valeur(auMorceau('morceau.nb_accords')), NOMBRES.accords);
    return this.choisi < 0 ? null : Math.min(this.choisi, n - 1);
  });
  /** Le dossier de lieux/ qui se montre. */
  readonly montre = $derived.by((): NomDeLieu => {
    const complet = this.mode === 'complet';
    switch (this.lieu) {
      case 'composer':
        return this.accord !== null ? 'accords' : complet ? 'composer-complet' : 'composer';
      case 'jouer':
        return complet ? 'jouer-complet' : 'jouer';
      default:
        return this.lieu;
    }
  });
  /** Composer, sous toutes ses formes, se montre entre la boucle et le dock ; les autres lieux ont toute la place. */
  readonly entoure = $derived(this.lieu === 'composer');
  /** La teinte de la fenêtre : celle de la piste là où l'on travaille une piste, celle de l'app ailleurs. */
  readonly teinte = $derived.by((): string => {
    const dUnePiste = this.montre === 'composer' || this.montre === 'composer-complet' || this.montre === 'sculpter';
    return dUnePiste ? (TRANCHES[atelier.piste]?.teinte ?? 'rose') : 'rose';
  });

  // --- Aller ---------------------------------------------------------------------------------------

  aller(lieu: Lieu): void {
    atelier.finirEssai();
    this.toutFermer();
    this.pasTenu = null;
    // Un lieu du mode complet l'ouvre.
    if (lieu === 'sculpter' || lieu === 'mixer') this.choisirMode('complet');
    this.gardeLieu.v = lieu;
  }
  choisirMode(mode: Mode): void {
    if (mode === this.mode) return;
    // On reste où l'on est quand le lieu existe dans les deux ; sinon on revient à Composer.
    const ici = this.lieu;
    this.mode = mode;
    noter(CLE_MODE, mode);
    this.pasTenu = null;
    if (mode === 'simple' && (ici === 'sculpter' || ici === 'mixer')) this.gardeLieu.v = 'composer';
  }
  /** L'ancienne interface, ou la nouvelle : le menu Présentation. Rien du projet ne change. */
  choisirInterface(laquelle: Interface): void {
    if (laquelle === this.interface) return;
    // Ce qu'on écoutait sans l'avoir (un son, un projet de la carte) n'a pas sa place de l'autre côté.
    atelier.finirEssai();
    atelier.finirEcoute();
    atelier.jeu.toutLacher();
    this.toutFermer();
    this.interface = laquelle;
    noter(CLE_INTERFACE, laquelle);
  }

  // --- Choisir -------------------------------------------------------------------------------------

  /** Une piste (0 à 4) : la même pour l'écran et pour les contrôleurs. La progression n'est plus choisie. */
  choisirPiste(tranche: number): void {
    if (tranche !== atelier.piste || this.choisi >= 0) this.pasTenu = null;
    this.choisi = -1;
    atelier.choisirPiste(tranche);
  }
  /** Un accord de la progression, à la place d'une piste : Composer montre alors « accords ». */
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
  /** La feuille des sons : la petite en mode simple, la grande en complet. */
  ouvrirSons(pour: Json = null): void {
    this.ouvrir(this.mode === 'complet' ? 'sons-complet' : 'sons', pour);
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

/** Où l'on est, dans la nouvelle fenêtre. */
export const lieux = new Lieux();

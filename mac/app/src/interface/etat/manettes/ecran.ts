// L'écran que mènent les contrôleurs. Leurs rôles sont les mêmes partout (modele/manettes/compo/) ; ce qu'on regarde, et la
// façon d'y écrire, sont à la fenêtre qu'on voit : celle d'avant (ecran-d-avant.ts) ou celle du Mac
// (bureau/manettes/ecran.svelte.ts), qui se donne en arrivant (manettes.suivreCetEcran).
//
// Un « rang » est celui d'un pas tel que les pads le comptent : fût × 64 + pas, depuis le début de ce que joue la piste.
import type { Adresse, Operation, Projet, Sorte } from '../../../modele';
import type { Mode, NomAppareil } from '../../../modele/manettes/compo';
import type { GrilleDeCompo } from '../../modes/zones/grille/grille';

export interface EcranDesRoles {
  // --- Ce qu'on voit
  readonly mode: Mode;
  aller(mode: Mode): void;
  /** Le morceau tel que la grille le montre. */
  readonly projet: Projet;
  choisirPiste(tranche: number): void;
  /** Ce que montre le panneau d'un kit : un fût, ou le kit entier. */
  readonly onglet: 'fut' | 'kit';
  /** On vient de tourner ce réglage. */
  tourner(adresse: Adresse): void;
  /** Une macro attend qu'on lui montre son bouton. */
  readonly attend: boolean;

  // --- Les pas
  /** La grille où s'écrivent les pas d'une piste. */
  grille(tranche: number): GrilleDeCompo;
  /** Ce dont dépend le cadrage de celle de la piste choisie : pareil, elle ne se refait pas. */
  readonly cadrage: readonly unknown[];
  /** La rangée de la grille que tient le bas des pads. */
  readonly premiere: number;
  /** Écrit ce que « o » fait à cette grille ; les rangées ne bougeront plus sous les doigts. */
  ecrire(g: GrilleDeCompo, o: Operation | null, geste: number): void;
  /** Un verrou, tel que les rôles le demandent, avec ce qui l'accompagne. */
  verrouiller(tranche: number, rang: number, faire: (rang: number) => Operation, geste: number): void;
  /** Combien de pas de chaque rangée sont à ce qu'on entend : le reste ne se vide pas. */
  etendue(tranche: number): number;
  /** Rien n'y joue. */
  vide(tranche: number): boolean;
  vider(tranche: number, geste: number): void;
  doubler(tranche: number, geste: number): void;
  /** Les huit pas des pads. */
  readonly page: number;
  allerALaPage(page: number): void;
  changerOctave(sens: 1 | -1): void;
  /** Les pas choisis, par leur rang. */
  readonly choisis: readonly number[];
  choisirCeux(rangs: readonly number[]): void;
  /** Garde ce qu'on vient de jouer sur cette piste. */
  garder(tranche: number): void;
  /** L'écran écrit déjà ce qu'on joue : il n'y a rien à garder. */
  readonly ecritSeul: boolean;

  // --- Une piste de plus
  readonly nouvelle: { readonly place: number; readonly sorte: Sorte } | null;
  demander(place: number | null): void;
  montrer(sorte: Sorte): void;
  creer(place: number, sorte: Sorte, geste: number): void;

  // --- Le reste
  /** Une case de scène : faire jouer cette piste, ou la taire. */
  mettre(scene: number, tranche: number, joue: boolean, geste: number): void;
  readonly aAnnuler: boolean;
  readonly aRefaire: boolean;
  annuler(): void;
  refaire(): void;
  /** Ce qu'on dit d'un appareil. */
  readonly annonces: {
    arrive(a: NomAppareil): string;
    parti(a: NomAppareil): string;
    readonly programme: string;
  };
}

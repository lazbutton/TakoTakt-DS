// Ce qu'une page donne à une rangée : ses réglages, l'un après l'autre. Le plus souvent, un identifiant et rien
// d'autre ; la rangée lit la piste choisie, écrit par atelier.regler, et montre ce que balaient les fils.
//
//   const reglages: ReglageDeRangee[] = [{ id: 'filtre1.type' }, { id: 'filtre1.env', nom: 'Env.' }, null, …];
import type { IdReglage } from '../../../../../gen/registre';
import { ecrireCible, viseSurLaPiste } from '../../../../../modele';
import type { Changer } from '../../../../composants/grille';
import { atelier } from '../../../../etat/atelier.svelte';
import { SCULPTER } from '../../../../textes/sculpter';

/** Une liste à la place de celle du registre. */
export interface AutreMenu {
  readonly options: readonly string[];
  readonly choisi: number;
  readonly choisir: (rang: number, geste: number) => void;
}

export interface UnReglage {
  readonly id: IdReglage;
  /** L'emplacement d'un effet, le fût, la macro ; 0 pour un réglage du son ou de la tranche. */
  readonly rang?: number | undefined;
  /** Son nom sur la rangée ; sans lui, celui du registre. */
  readonly nom?: string | undefined;
  /** Ce qu'on lit à la place de la valeur, et son unité ('' : sans). */
  readonly texte?: string | undefined;
  readonly unite?: string | undefined;
  /** Les noms de ses choix, dans l'ordre du registre, quand ceux du registre sont trop courts. */
  readonly choix?: readonly string[] | undefined;
  readonly menu?: AutreMenu | undefined;
  /** Il ne s'entend pas en ce moment : la cellule se grise, sa bulle dit pourquoi. Elle se règle quand même. */
  readonly pourquoi?: string | undefined;
  /** Un réglage fait de plusieurs (un équilibre) : ce qu'il vaut, et ce qui le change, au lieu de lire « id ». */
  readonly valeur?: number | undefined;
  readonly changer?: Changer | undefined;
}
/** null : une place vide. */
export type ReglageDeRangee = UnReglage | null;

/** La seconde face d'une rangée : la page garde laquelle est montrée, et donne les réglages de celle-là. */
export interface SecondeFace {
  /** Combien de réglages sont derrière ; 0 : pas de bouton. */
  readonly cachees: number;
  readonly ouverte: boolean;
  readonly basculer: () => void;
  /** Ce que dit le bouton à un lecteur d'écran, quand le nom de la rangée ne suffit pas à la reconnaître. */
  readonly nom?: string | undefined;
}

/** La valeur d'un réglage de la piste choisie, dans son unité. */
export const lire = (id: IdReglage, rang = 0): number => atelier.valeur({ tranche: atelier.piste, rang, id });

/** Change un réglage de la piste choisie : enregistré, annulable, envoyé au moteur. */
export const regler = (id: IdReglage, valeur: number, geste: number, rang = 0): void =>
  atelier.regler({ tranche: atelier.piste, rang, id }, valeur, geste);

/** Le réglage tel que le vise un fil de cette piste ; null : il ne se module pas. */
export function cibleDe(id: IdReglage, rang: number, tranche: number): string | null {
  const cible = ecrireCible(id, rang);
  return viseSurLaPiste(atelier.projet, tranche, cible, 'fil') === null ? null : cible;
}

/**
 * Le choix d'un module qui peut être coupé (l'onde d'un oscillateur, le type d'un filtre) : « Non » en tête de sa
 * liste le coupe, tout autre choix l'allume, d'une seule annulation.
 */
export function choixOuNon(id: IdReglage, actif: IdReglage, choix: readonly string[], nom: string): UnReglage {
  const allume = lire(actif) >= 0.5;
  const valeur = lire(id);
  const changer: Changer = (v, geste) => {
    if (lire(actif) < 0.5) regler(actif, 1, geste);
    regler(id, v, geste);
  };
  const non = SCULPTER.rangee.non;
  return {
    id,
    nom,
    choix,
    changer,
    ...(allume ? {} : { texte: non }),
    menu: {
      options: [non, ...choix],
      choisi: allume ? valeur + 1 : 0,
      choisir: (rang, geste) => {
        if (rang === 0) regler(actif, 0, geste);
        else changer(rang - 1, geste);
      },
    },
  };
}

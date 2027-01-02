// La forme d'un morceau (S801) : varier un motif dans une seule section, et proposer un morceau entier à partir d'une section.
// Comme toute l'oreille, rien ne s'écrit ici. Contrat posé : les deux ne proposent encore rien.
import type { Operation } from '../operations';
import type { Projet } from '../projet';
import type { NomDePartie } from './parties';
import type { Proposition, PropositionDeNotes } from './propositions';

/** Une variation qui ne change que la section dite. */
export interface PropositionDansLaSection extends PropositionDeNotes {
  /** Ce qui la prend pour de bon, dans l'ordre et sous un même numéro de geste : la copie, la lettre, les notes.
   * « operation » les fait en une fois. */
  readonly etapes: readonly Operation[];
  /** Plus de place pour la mettre à part : ces sections changeraient aussi (chezElle). */
  readonly avec: readonly number[];
}

export interface SectionProposee {
  readonly nom: NomDePartie;
  readonly mesures: number;
  /** Les tranches des pistes qu'elle fait jouer, dans l'ordre des places. */
  readonly pistes: readonly number[];
}

/** Un morceau entier : ses sections remplacent celles d'aujourd'hui. À dessiner, pas à essayer : atelier.essayer ne sait pas
 * défaire un changement de rang des scènes. La prendre : atelier.faire(operation), sans numéro de geste. */
export interface PropositionDeForme extends Proposition {
  readonly sections: readonly SectionProposee[];
  /** La place que prend la section d'où elle vient : la lecture la suit. */
  readonly rang: number;
  /** Les rangs d'aujourd'hui qui s'en vont. */
  readonly retire: readonly number[];
}

/** Une variation de ce que joue ce bras dans cette section, et là seulement. null : il s'y tait, ou n'a rien à varier. */
export const varierDans: (
  p: Projet,
  section: number,
  tranche: number,
  graine: number,
) => PropositionDansLaSection | null = () => null;

/** INTRO, BUILD, DROP, BREAK, OUTRO, à partir de cette section, qui devient le DROP. null : rien n'y joue. */
export const arranger: (p: Projet, section: number) => PropositionDeForme | null = () => null;

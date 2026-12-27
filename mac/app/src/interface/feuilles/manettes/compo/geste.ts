// Ce qu'on presse, et ce que ça fait : la forme d'une ligne des pages de la fenêtre à deux modes (geste() et chip() de
// outils/maquettes_compo.py).
import type { NomIcone } from '../../../composants/grille';

/** Une commande nommée dans une phrase. « teinte » : une variable de teintes.css ; « plein » : Shift, en blanc. Avec une
 * icône, « texte » est ce qu'on en dit. */
export interface Touche {
  readonly texte: string;
  readonly teinte?: string;
  readonly plein?: boolean;
  readonly icone?: NomIcone;
}

/** Les commandes d'un geste, à presser ensemble (« + ») ; un groupe : l'une ou l'autre. */
export interface Geste {
  readonly touches: readonly (Touche | readonly Touche[])[];
  /** Ce que ça fait, puis une précision (vide : aucune). */
  readonly dit: readonly [string, string];
}

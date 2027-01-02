// Ce que la carte montre de plus que le morceau, et ce que d'autres pièces y posent.
//
//   carte.proposer({ projet, de, garder, rendre })   ce morceau-là, en pointillé, à la place du nôtre, avec KEEP et BACK (ARRANGE)
//                                                « de » : la section d'où il vient, et sa place dans lui ; la carte le dit
//   carte.propose = null                         il s'en va
//   carte.arranger = (section?) => …             ce que fait ARRANGE, de cette section (le clic droit), sinon de celle qu'on
//                                                montre (le mot, après le « + ») ; null : il ne se montre pas
//   carte.vise = { section, tranche }            la case au-dessus de laquelle est ce qu'on tire d'ailleurs
//   ceQuiEstLa(C, x, y)                          la section et le bras sous ce point de la fenêtre : où lâcher
import { auMorceau, valeurDe, type Projet } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { SECTIONS, tracer } from '../../mouvement';
import { ligneDeCompose, type PlaceDeCompose } from '../place';
import { colonnesDeLaCarte } from './loi';

/** Un morceau qu'on propose : il se dessine, il n'est pas écrit. */
export interface PropositionSurLaCarte {
  readonly projet: Projet;
  /** La section d'aujourd'hui dont il part, et la place qu'elle y prend. */
  readonly de?: { readonly nom: string; readonly rang: number };
  garder(): void;
  rendre(): void;
}
/** Là où l'on lâche ; null : pas sur une section, pas sur un bras. */
export interface Vise {
  readonly section: number | null;
  readonly tranche: number | null;
}

class Carte {
  propose = $state.raw<PropositionSurLaCarte | null>(null);
  arranger = $state.raw<((section?: number) => void) | null>(null);
  vise = $state.raw<Vise | null>(null);

  /** Elle se trace de gauche à droite, une section après l'autre. */
  proposer(x: PropositionSurLaCarte): void {
    this.propose = x;
    tracer('proposition', combien(x.projet), SECTIONS);
  }
}
export const carte = new Carte();

const combien = (p: Projet): number => valeurDe(p, auMorceau('morceau.nb_scenes'));
/** Les mesures de chaque section. */
export const mesuresDesSections = (p: Projet): readonly number[] =>
  Array.from({ length: combien(p) }, (_, s) => valeurDe(p, auMorceau('scene.cycle', s)));

/** La section et le bras sous ce point, en unités de la fenêtre ; un bras se vise aussi depuis la console et la pieuvre. */
export function ceQuiEstLa(C: PlaceDeCompose, x: number, y: number): Vise {
  const rien = { section: null, tranche: null };
  if (x < C.poulpe.x || x > C.carte.x + C.carte.l || y < C.noms.y || y > C.carte.y + C.carte.h) return rien;
  const u = x - C.carte.x;
  const k = colonnesDeLaCarte(mesuresDesSections(atelier.projet), C.carte.l).findIndex(
    (c) => u >= c.x && u < c.x + c.l,
  );
  const t = atelier.places.find((p, i) => {
    const r = ligneDeCompose(C, i, p === atelier.piste);
    return r !== null && y >= r.y && y < r.y + r.h;
  });
  return { section: k < 0 ? null : k, tranche: t ?? null };
}

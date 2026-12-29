// Ce que SCENES joue, et ce qu'elle en montre. Rien d'ici ne va au morceau : une ligne lancée est une scène que le moteur
// fait partir, une case lancée est un seul bras qui prend ce qu'elle dit : sa lettre, ou se taire. Le moteur dit ce qui joue
// et ce qui attend ; il ne dit pas de quelle case c'est venu : c'est tout ce qui est gardé ici (« d_ou »).
//
//   lancer(k)              la ligne : la scène k part à la mesure ; redemandée, elle n'attend plus
//   lancerUn(k, tranche)   la case : ce bras seul prend ce qu'elle dit, à la mesure ; redemandée, elle n'attend plus
//   allumee(tranche)       la ligne d'où ce bras joue, ou se tait ; null : d'aucune (une lettre lancée depuis STEPS)
//   quiAttend(tranche)     la ligne d'où il jouera à la mesure ; null : d'aucune
import { variationJouee, type Case } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { live } from '../../etat/live.svelte';
import { joueDans, lancer as lancerLaScene } from '../../modes/zones/scenes/gestes';
import { attendue, jouee } from '../pas/jouee';

/** Ce que dit une case : une lettre, de 0 à 3, ou que ce bras se tait. */
export type Dit = Exclude<Case, null>;
interface Venue {
  readonly scene: number;
  readonly quoi: Dit;
}
class DOu {
  /** Par tranche, la dernière case qu'on a lancée. */
  cases = $state.raw<Readonly<Record<number, Venue>>>({});
}
const dOu = new DOu();

/** La scène qu'on entend ; à l'arrêt, celle d'où le morceau repartira. */
export const laScene = (): number => live.moment.scene;
export const ditDe = (scene: number, tranche: number): Dit =>
  joueDans(scene, tranche) ? (variationJouee(atelier.projet, tranche, scene) as Dit) : 'rien';
/** Ce que fait ce bras en ce moment, d'après le moteur. */
export const enCours = (tranche: number): Dit =>
  atelier.quiJouent[tranche] === true ? (jouee(tranche) as Dit) : 'rien';
/** Ce qu'il fera à la mesure ; null : rien ne l'attend. */
export function enAttente(tranche: number): Dit | null {
  if (!atelier.joue) return null;
  const c = atelier.caseEnAttente(tranche);
  return c === null ? (attendue(tranche) as Dit | null) : (c.quoi ?? ditDe(laScene(), tranche));
}

/** À la mesure en jouant ; à l'arrêt, le morceau partira d'elle. */
export function lancer(scene: number): void {
  if (atelier.joue) lancerLaScene(scene);
  else atelier.partirDe(scene);
}

/** La case d'où ce bras a pris cela, si elle le dit toujours. */
function venueDe(tranche: number, quoi: Dit): number | null {
  const c = dOu.cases[tranche];
  return c !== undefined && c.quoi === quoi && ditDe(c.scene, tranche) === quoi ? c.scene : null;
}
export function allumee(tranche: number): number | null {
  const ici = laScene();
  if (!atelier.joue) return ici;
  const quoi = enCours(tranche);
  return ditDe(ici, tranche) === quoi ? ici : venueDe(tranche, quoi);
}
export function quiAttend(tranche: number): number | null {
  const quoi = enAttente(tranche);
  return quoi === null ? null : venueDe(tranche, quoi);
}

export function lancerUn(scene: number, tranche: number): void {
  if (!atelier.joue) return;
  const quoi = ditDe(scene, tranche);
  const [attend, venue] = [enAttente(tranche), quiAttend(tranche)];
  dOu.cases = { ...dOu.cases, [tranche]: { scene, quoi } };
  // Une scène qui attend emporterait ce bras : lui demander ce qu'il fait déjà, c'est l'y garder.
  const demandee = atelier.sceneQuiPart();
  if (attend === quoi) {
    // La même, redemandée, s'annule ; la même chose dite par une autre ligne attend déjà : elle change seulement de case.
    if (venue === scene) renoncer(tranche);
  } else if (demandee === null && quoi === enCours(tranche)) {
    // Il le fait déjà : ce qui attendait n'a plus lieu d'être.
    if (attend !== null) renoncer(tranche);
  } else atelier.lancerLaCase(tranche, demandee === null && scene === laScene() ? null : quoi);
}
/** Redemander ce qui attend l'annule, par le chemin où on l'avait demandé. */
function renoncer(tranche: number): void {
  const c = atelier.caseEnAttente(tranche);
  if (c !== null) atelier.lancerLaCase(tranche, c.quoi);
  else {
    const l = attendue(tranche);
    if (l !== null) atelier.lancerVariation(tranche, l);
  }
}

// Ce que SCENES joue, et ce qu'elle en montre. Rien d'ici ne va au morceau : une ligne lancée est une scène que le moteur
// fait partir, une case lancée est la lettre d'un seul bras. Le moteur dit ce qui joue et ce qui attend ; il ne dit pas de
// quelle case c'est venu : c'est tout ce qui est gardé ici (« d_ou »).
//
//   lancer(k)              la ligne : la scène k part à la mesure ; redemandée, elle n'attend plus
//   lancerUn(k, tranche)   la case : ce bras seul prend ce qu'elle dit, à la mesure ; redemandée, elle n'attend plus
//   allumee(tranche)       la ligne d'où ce bras joue ; null : d'aucune (une lettre lancée depuis STEPS)
//   quiAttend(tranche)     la ligne d'où il jouera à la mesure ; null : rien n'attend
import { variationJouee } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { live } from '../../etat/live.svelte';
import { joueDans, lancer as lancerLaScene } from '../../modes/zones/scenes/gestes';
import { attendue, jouee } from '../pas/jouee';

interface Case {
  readonly scene: number;
  readonly lettre: number;
}
class DOu {
  /** Par tranche, la dernière case qu'on a lancée. */
  cases = $state.raw<Readonly<Record<number, Case>>>({});
}
const dOu = new DOu();

/** La scène qu'on entend ; à l'arrêt, celle d'où le morceau repartira. */
export const laScene = (): number => live.moment.scene;
/** La lettre que dit cette case, de 0 à 3 ; null : ce bras n'y joue pas. */
export const lettreDe = (scene: number, tranche: number): number | null =>
  joueDans(scene, tranche) ? variationJouee(atelier.projet, tranche, scene) : null;

/** À la mesure en jouant ; à l'arrêt, le morceau partira d'elle. */
export function lancer(scene: number): void {
  if (atelier.joue) lancerLaScene(scene);
  else atelier.partirDe(scene);
}

export function allumee(tranche: number): number | null {
  const ici = laScene();
  if (!atelier.joue) return joueDans(ici, tranche) ? ici : null;
  if (atelier.quiJouent[tranche] !== true) return null;
  const l = jouee(tranche);
  if (lettreDe(ici, tranche) === l) return ici;
  const c = dOu.cases[tranche];
  return c !== undefined && c.lettre === l && lettreDe(c.scene, tranche) === l ? c.scene : null;
}
export function quiAttend(tranche: number): number | null {
  const l = attendue(tranche);
  if (l === null) return null;
  const c = dOu.cases[tranche];
  return c !== undefined && c.lettre === l && lettreDe(c.scene, tranche) === l ? c.scene : null;
}

/** Cette case peut-elle partir seule ? Le moteur change la lettre d'un bras à la mesure ; il ne sait ni le taire ni le
 * faire entrer sans la scène : ces cases-là partent avec leur ligne. */
export const partSeule = (scene: number, tranche: number): boolean =>
  atelier.joue && joueDans(scene, tranche) && joueDans(laScene(), tranche);

export function lancerUn(scene: number, tranche: number): void {
  const lettre = lettreDe(scene, tranche);
  if (lettre === null || !partSeule(scene, tranche)) return;
  const [attend, venue] = [attendue(tranche), quiAttend(tranche)];
  dOu.cases = { ...dOu.cases, [tranche]: { scene, lettre } };
  if (attend === lettre) {
    // La même, redemandée, s'annule ; la même lettre d'une autre ligne attend déjà : elle change seulement de case.
    if (venue === scene) atelier.lancerVariation(tranche, lettre);
  } else if (lettre === jouee(tranche)) {
    // Il la joue déjà : ce qui attendait n'a plus lieu d'être.
    if (attend !== null) atelier.lancerVariation(tranche, attend);
  } else atelier.lancerVariation(tranche, lettre);
}

// Le niveau entre deux étapes : où ça monte, où ça sature. Avant les effets, la crête de l'onde que le moteur montre à chaque
// étage de la voix (atelier.regards.onde) ; après le dernier effet, celle de tout le bras. Entre deux effets, et avant ceux
// d'un kit, le moteur ne le dit pas encore : S812.
import { aUnKit, type Projet } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { estUnBus } from '../../mix/reglages';
import { emplacementDe, type Etape } from '../../sound/etapes';
import { etageDe } from '../../sound/voir/communs';
import { regarder } from '../../sound/voir/regarder.svelte';

/** Après les effets, avant le fader (contrats/adresses.json, « sondes »). */
const APRES_TOUT = 4;

/** Bouchon de S812 : le message « niveaux_etages » (57303), demandé par « ecoute_mesures » (57301), dira la crête après chaque
 * emplacement de la chaîne, et avant le premier. null : on ne le sait pas. */
const apresLEmplacement: (tranche: number, emplacement: number | null) => number | null = () => null;

/** À appeler en dessinant les niveaux de ce bras : ils se demandent au moteur. */
export const regarderLesNiveaux = (tranche: number): void => regarder({ sondes: tranche });

const crete = (tranche: number, etage: number): number | null => {
  const points = atelier.regards.onde(tranche, etage);
  return points === null ? null : points.reduce((c, v) => Math.max(c, Math.abs(v)), 0);
};
/** La crête après cette étape, 1 à la pleine échelle ; null : on ne la sait pas, ou rien ne sonne. */
export function niveauApres(p: Projet, tranche: number, etapes: readonly Etape[], k: number): number | null {
  const e = etapes[k];
  if (e === undefined) return null;
  if (k === etapes.length - 1) return crete(tranche, APRES_TOUT);
  const i = emplacementDe(e);
  if (i !== null) return apresLEmplacement(tranche, i);
  const etage = estUnBus(tranche) || aUnKit(p, tranche) ? APRES_TOUT : etageDe(e);
  return etage < APRES_TOUT ? crete(tranche, etage) : apresLEmplacement(tranche, null);
}

/** Sous quoi l'on ne montre rien, en décibels. */
const PLANCHER = -48;
/** D'une crête à sa hauteur, de 0 à 1 : autant de décibels, autant de haut. */
export const hauteurDuNiveau = (crete: number): number =>
  crete <= 0 ? 0 : Math.min(Math.max(1 - (20 * Math.log10(crete)) / PLANCHER, 0), 1);
/** La pleine échelle : le moteur borne là ce qu'il montre, un son qui la dépasse s'y écrase. */
export const sature = (crete: number): boolean => crete >= 0.995;

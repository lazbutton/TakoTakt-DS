// Le niveau entre deux étapes : où ça monte, où ça sature. Le moteur le mesure après chaque étage de la voix, à l'entrée des
// effets et après chacun d'eux (« niveaux_etages », S812), avant le fader et pour toutes les voix ensemble : d'un point au
// suivant, ce qui change est ce que fait l'étape.
import type { Niveau } from '../../../../gen/protocole';
import { aUnKit, type Projet } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { estUnBus } from '../../mix/reglages';
import { emplacementDe, type Etape } from '../../sound/etapes';
import { etageDe } from '../../sound/voir/communs';
import { regarder } from '../../sound/voir/regarder.svelte';

/** Ce qui entre dans les effets : le dernier étage de la voix, ou tout ce que rend ce qui n'en a pas (un kit, un plug-in, un
 * retour). */
const ENTREE = 3;

/** À appeler en dessinant les niveaux de ce bras : ils se demandent au moteur. */
export const regarderLesNiveaux = (tranche: number): void => regarder({ mesures: tranche });

/** Des décibels à la crête, du côté le plus fort ; −200 : rien ne sonne. */
const crete = (n: Niveau | undefined): number | null => {
  if (n === undefined) return null;
  const db = Math.max(n.crete_g, n.crete_d);
  return db <= -200 ? 0 : 10 ** (db / 20);
};
/** La crête après cette étape, 1 à la pleine échelle ; null : on ne la sait pas. */
export function niveauApres(p: Projet, tranche: number, etapes: readonly Etape[], k: number): number | null {
  const e = etapes[k];
  const n = atelier.regards.niveaux(tranche);
  if (e === undefined || n === null) return null;
  const i = emplacementDe(e);
  if (i !== null) return crete(n.effets[i]);
  const sansVoix = estUnBus(tranche) || aUnKit(p, tranche);
  return crete(n.etapes[sansVoix ? ENTREE : Math.min(etageDe(e), ENTREE)]);
}

/** Sous quoi l'on ne montre rien, en décibels. */
const PLANCHER = -48;
/** D'une crête à sa hauteur, de 0 à 1 : autant de décibels, autant de haut. */
export const hauteurDuNiveau = (crete: number): number =>
  crete <= 0 ? 0 : Math.min(Math.max(1 - (20 * Math.log10(crete)) / PLANCHER, 0), 1);
/** La pleine échelle, atteinte ou dépassée. */
export const sature = (crete: number): boolean => crete >= 0.995;

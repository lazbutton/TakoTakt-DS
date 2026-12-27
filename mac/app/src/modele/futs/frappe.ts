// Une frappe et ce qu'elle verrouille du fût qui la joue. Un verrou d'un réglage de fût nomme son fût : « fut_huit.accord@5 »
// pour le Tom ; sans rang, il viserait le Kick.
import { reglageNomme, type IdReglage } from '../../gen/registre';
import { ecrireCible, lireCible, PAS_VIDE, type Fut, type Json, type Reglages } from '../projet';

/** La cible d'un verrou de ce réglage, sur une frappe de ce fût. */
export const cibleDuFut = (id: IdReglage, f: number): string => ecrireCible(id, f);

/** Les réglages de fût que verrouille la frappe du pas k. */
export function verrousDeLaFrappe(fut: Fut, f: number, k: number): Reglages {
  const verrous = Object.entries((fut.frappes[k] ?? PAS_VIDE).verrous).flatMap(([cle, v]): [string, Json][] => {
    const { id, rang } = lireCible(cle);
    return rang === f && reglageNomme(id)?.portee === 'fut' ? [[id, v]] : [];
  });
  return Object.fromEntries(verrous);
}

/** Ce que joue cette frappe : les réglages du fût, ses verrous par-dessus (les huit restent à mener : menerLesHuit). */
export function reglagesDeLaFrappe(fut: Fut, f: number, k: number): Reglages {
  const verrous = verrousDeLaFrappe(fut, f, k);
  return Object.keys(verrous).length === 0 ? fut.reglages : { ...fut.reglages, ...verrous };
}

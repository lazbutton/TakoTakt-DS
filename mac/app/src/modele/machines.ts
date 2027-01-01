// Un bras qui joue une machine : ses notes partent par le MIDI, ses voix se taisent (piste.machine, piste.canal, piste.cc1
// à cc8). Le port, lui, est à l'appareil et non au morceau : etat/claviers.svelte.ts.
import { reglage, type IdReglage } from '../gen/registre';
import type { Operation } from './operations';
import { valeurParmi, type Projet } from './projet';

const MACHINE: IdReglage = 'piste.machine';

export function joueUneMachine(p: Projet, tranche: number): boolean {
  const piste = p.pistes[tranche];
  return piste !== undefined && valeurParmi(piste.reglages, reglage(MACHINE)) !== 0;
}
/** Le bras joue une machine, ou reprend ses voix. Son son, ses pas et son canal restent. */
export const jouerUneMachine = (tranche: number, oui: boolean): Operation => ({
  op: 'regler',
  adresse: { tranche, rang: 0, id: MACHINE },
  valeur: oui ? 1 : null,
});
/** Le contrôle qu'envoie cette molette, de 0 à 7. */
export const controleDe = (rang: number): IdReglage => `piste.cc${rang + 1}` as IdReglage;

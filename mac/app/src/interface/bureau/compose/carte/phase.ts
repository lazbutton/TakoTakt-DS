// Où en est chaque phrase dans la section qui joue. « morceau.repart » (S802) : chaque section repart de son premier pas ;
// sinon tout se compte depuis le début du morceau. Le réglage n'existe pas encore partout : sans lui, comme aujourd'hui.
import { reglageNomme } from '../../../../gen/registre';
import { auMorceau } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { live } from '../../../etat/live.svelte';
import { lecture } from '../lecture.svelte';

const PAS = 16;
const REPART = reglageNomme('morceau.repart');

/** Le pas de la section, en doubles croches ; « pas » : celui du morceau. */
export const phaseDeLaSection = (pas: number): number =>
  REPART !== undefined && atelier.valeur(auMorceau(REPART.id)) !== 0 ? lecture.avance * live.moment.mesures * PAS : pas;

// Garder le son d'un pas (S724) : ce qu'on entend sur lui, réglages à lui compris, devient un son de « mes sons ».
import { atelier } from '../../etat/atelier.svelte';
import { briques } from '../../etabli/briques.svelte';
import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
import { court } from '../../pupitre/ecrans/lettres.js';
import { PAS as T } from '../../textes/bras-pas';
import { entendu, verrousDe } from './verrous';

/** Ce pas a-t-il des réglages à lui ? « rang » : son rang pour une adresse. */
export const aSonSon = (tranche: number, rang: number): boolean =>
  Object.keys(verrousDe(atelier.projet, tranche, rang)).length > 0;

/** Le range, et le dit au bocal, sur l'écran « sur » s'il en faut un. Rien n'est écrit au morceau. */
export function garderLeSon(tranche: number, rang: number, sur?: string): void {
  const nom = sonotheque.garderDe(entendu(atelier.projet, tranche, rang), tranche);
  if (nom !== null) briques.passer('bocal', { quoi: T.garde, nom: court(nom, 9) }, 1.6, sur);
}

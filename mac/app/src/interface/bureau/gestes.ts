// Ce qu'on fait d'un bras : les gestes de l'iPhone (../bras/gestes.ts), une annulation chacun, et ce qui était ouvert dans
// la fenêtre du Mac se referme quand c'est fait.
import type { Sorte } from '../../modele';
import { ajouter, ajouterLEntree, basculerLEntree, changerDeType, copier, oter } from '../bras/gestes';
import { atelier } from '../etat/atelier.svelte';
import { bureau } from './etat.svelte';

export { estSeule, peutChanger, rendreLaBoucle, seCopie, sOte, tient, typeDe, type Type } from '../bras/gestes';

export async function ajouterUnBras(sorte: Sorte): Promise<void> {
  const avant = atelier.places.length;
  await ajouter(sorte);
  // Pendant la lecture de son son, on a pu ouvrir autre chose.
  if (atelier.places.length > avant && bureau.feuille === 'neuf') bureau.fermer();
}
export async function ajouterUneEntree(): Promise<void> {
  await ajouterLEntree();
  if (bureau.feuille === 'neuf') bureau.fermer();
}
export function basculerLEntreeDuBras(tranche: number): (() => void) | null {
  const faire = basculerLEntree(tranche);
  return faire && (() => ((bureau.croix = null), faire()));
}
export async function changerLeType(tranche: number, sorte: Sorte): Promise<void> {
  bureau.croix = null;
  await changerDeType(tranche, sorte);
}
export function copierLeBras(tranche: number): void {
  copier(tranche);
  bureau.fermer();
}
export function oterLeBras(tranche: number): void {
  bureau.fermer();
  oter(tranche);
}

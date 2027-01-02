// Ce qu'on fait d'un bras : les gestes de l'iPhone (../bras/gestes.ts), une annulation chacun, et ce qui était ouvert dans
// la fenêtre du Mac se referme quand c'est fait. Et son menu, le même au bout de sa ligne (« ··· ») et au clic droit.
import { nomDeLaPiste, type Sorte } from '../../modele';
import {
  ajouter,
  ajouterLEntree,
  basculerLEntree,
  changerDeType,
  copier,
  isoler,
  oter,
  seCopie,
  sOte,
} from '../bras/gestes';
import { atelier } from '../etat/atelier.svelte';
import { nommer } from '../modes/zones/pistes/gestes';
import { BUREAU as T } from '../textes/bureau-socle';
import { bureau } from './etat.svelte';
import type { LigneDeMenu } from './souris';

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

/** Écrit le nom de ce bras, sur sa ligne : il est d'abord choisi. */
export function nommerLeBras(tranche = atelier.piste): void {
  bureau.choisir(tranche);
  bureau.nommer('bras', nomDeLaPiste(atelier.projet, tranche), (nom) => nommer(tranche, nom));
}
/** Le change, ou non : la feuille de son type, toujours la sienne. */
function ouvrirSonType(tranche: number): void {
  bureau.choisir(tranche);
  if (bureau.feuille !== 'type') bureau.ouvrir('type');
}
/** Ce qu'on peut faire de ce bras ; ce qui ne se peut pas n'y est pas. */
export function menuDuBras(tranche: number): readonly LigneDeMenu[] {
  const A = T.actes;
  return [
    { mot: A.type, faire: () => ouvrirSonType(tranche) },
    { mot: A.nommer, faire: () => nommerLeBras(tranche) },
    { mot: A.seule, faire: () => isoler(tranche) },
    ...(seCopie(tranche) ? [{ mot: A.copier, faire: () => copierLeBras(tranche) }] : []),
    ...(sOte(tranche) ? [{ mot: A.oter, faire: () => oterLeBras(tranche) }] : []),
  ];
}

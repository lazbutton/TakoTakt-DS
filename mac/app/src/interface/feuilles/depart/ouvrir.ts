// Quand le départ s'ouvre.
//
//   1. Au lancement de l'app, si la nouvelle interface est celle qui s'ouvre : il n'y a alors pas de projet. Une page
//      rechargée après un plantage n'est pas un lancement.
//   2. Du menu du projet, par « ouvrirLeDepart » : il demande d'abord quoi faire d'un projet modifié. Personne ne
//      l'appelle encore : la barre est à fenetre/ (le LISEZMOI).
import { atelier } from '../../etat/atelier.svelte';
import { lieux } from '../../etat/lieux.svelte';

/** Du menu : jamais par-dessus un projet modifié sans demander. */
export async function ouvrirLeDepart(): Promise<void> {
  if (await atelier.laisserLaPlace()) lieux.ouvrir('depart');
}

/** La page a-t-elle été rechargée (après un plantage), et non ouverte ? */
export function rechargee(entrees: readonly { type?: string }[]): boolean {
  return entrees[0]?.type === 'reload';
}

/**
 * Au lancement : « dans l'app » (window.atelier : la galerie et les essais sans fenêtre n'en ont pas à ce moment-là),
 * nouvelle interface, page neuve.
 */
export function auLancement(dansLApp: boolean, nouvelle: boolean, rechargement: boolean): boolean {
  return dansLApp && nouvelle && !rechargement;
}

export function lancer(): void {
  if (typeof window === 'undefined') return;
  const oui = auLancement(
    'atelier' in window,
    lieux.interface === 'nouvelle',
    rechargee(performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]),
  );
  if (oui) lieux.ouvrir('depart');
}

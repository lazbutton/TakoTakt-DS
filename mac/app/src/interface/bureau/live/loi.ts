// LIVE, sans écran.
import { VARIATIONS_PAR_PISTE } from '../../../modele';
import { estEcrite } from '../../bras/pas/ecrite';
import type { Dit } from '../../bras/scenes/jeu.svelte';
import type { Piste } from '../../../modele';

/** Le rang de « morceau.depart » : la mesure, 4 mesures, la fin de la scène, 8 mesures. */
export const DEPART = { mesure: 0, quatre: 1, fin: 2, huit: 3 } as const;

/** Les mesures avant le prochain départ, celle qu'on entend comprise. « faites » : combien la scène en a fini. Un départ se compte
 * depuis le début de la scène qui joue (moteur/src/sequence/sequenceur.cpp, prochain_depart). */
export function avantDePartir(faites: number, depart: number, cycle: number): number {
  const tous =
    depart === DEPART.quatre ? 4 : depart === DEPART.huit ? 8 : depart === DEPART.fin ? Math.max(cycle, 1) : 1;
  const n = Math.max(faites, 0);
  return tous - (n % tous);
}

/** Ce que dit une case après celle-ci : les lettres qu'on a écrites, dans l'ordre, puis se taire. D'un bras où rien n'est
 * écrit, A. */
export function suivante(piste: Piste, dit: Dit): Dit {
  const ecrites = Array.from({ length: VARIATIONS_PAR_PISTE }, (_, v) => v).filter((v) => estEcrite(piste, v));
  const lettres = ecrites.length > 0 ? ecrites : [0];
  return ((dit === 'rien' ? lettres[0] : lettres.find((v) => v > dit)) as Dit | undefined) ?? 'rien';
}

// LIVE, sans écran.
import { caseDuBras, lesSections, variationJouee, type Projet } from '../../../modele';
import { estEcrite } from '../../bras/pas/ecrite';
import type { Dit } from '../../bras/scenes/jeu.svelte';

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

/** Les motifs que ce bras fait entendre, par leur première lettre : la seconde moitié d'une phrase de deux mesures n'en est pas
 * un. */
export function motifsJoues(p: Projet, tranche: number): readonly number[] {
  const departs = lesSections(p).flatMap(({ rang }) => {
    const c = caseDuBras(p, rang, tranche);
    return c?.joue === true ? [c.depart] : [];
  });
  return [...new Set(departs)].sort((a, b) => a - b);
}

/** Le tour en cours sur une case : elle seule jouait peut-être le motif qu'on vient de quitter, et il doit y revenir. */
let tour: { readonly cle: string; readonly dit: Dit; readonly lettres: readonly number[] } | null = null;
/** Ce que dit une case après celle-ci : les motifs qu'une section fait entendre, et le sien, dans l'ordre, puis se taire. */
export function suivante(p: Projet, scene: number, tranche: number, dit: Dit): Dit {
  const piste = p.pistes[tranche];
  if (piste === undefined) return dit;
  const cle = `${scene} ${tranche}`;
  const deja = tour?.cle === cle && tour.dit === dit ? tour.lettres.filter((v) => estEcrite(piste, v)) : [];
  const lettres = [...new Set([...motifsJoues(p, tranche), variationJouee(p, tranche, scene), ...deja])];
  lettres.sort((a, b) => a - b);
  const vers = ((dit === 'rien' ? lettres[0] : lettres.find((v) => v > dit)) as Dit | undefined) ?? 'rien';
  tour = { cle, dit: vers, lettres };
  return vers;
}

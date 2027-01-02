// La variation que joue une piste, celle qui l'attend, et où en est sa boucle. Le moteur le dit ; tant qu'il ne l'a pas
// dit, le morceau.
import { TRANCHES_DE_PISTE, variationJouee, type Piste, type Projet } from '../../../modele';
import { Partition } from '../../ecrans/pas/partition';
import { pasLu } from '../../ecrans/pas/phrase';
import { atelier } from '../../etat/atelier.svelte';
import { live } from '../../etat/live.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { ouSuite } from '../../etat/suite.svelte';

/** Une double croche, en impulsions de la partition. */
const DOUBLE = 6;
const AUCUNE = 255;

/** Celle d'où part sa boucle, de 0 à 3. */
export function jouee(tranche: number): number {
  const dite = magasin.variations?.jouent[TRANCHES_DE_PISTE.indexOf(tranche)];
  return dite ?? variationJouee(atelier.projet, tranche, live.moment.scene);
}
/** Celle qui part à la mesure ; null : aucune n'attend. */
export function attendue(tranche: number): number | null {
  if (!atelier.joue) return null;
  const v = magasin.variations?.attendent[TRANCHES_DE_PISTE.indexOf(tranche)] ?? AUCUNE;
  return v === AUCUNE ? null : v;
}

/** Le pas écrit (0 à 63, avec sa fraction) que lit cette piste à cet instant du morceau, en doubles croches. */
export function luA(p: Projet, tranche: number, piste: Piste, pas: number): number {
  const part = new Partition(p.morceau, piste, tranche);
  // Une section qui repart lit son motif depuis son premier pas.
  return pasLu(jouee(tranche), part.longueur, Math.max(pas * DOUBLE - ouSuite().motifs, 0) / part.d);
}

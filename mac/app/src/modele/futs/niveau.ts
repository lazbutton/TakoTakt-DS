// Le niveau d'un fût en dB. Son volume va au carré, comme sur la DS : 50 % font −12 dB, 100 % valent 0 dB, et un fût ne
// monte pas plus haut. Un son de la DS joué tel quel, sans la couleur, n'écoute que son volume à lui (0 à 127).
import { borner, reglage } from '../../gen/registre';
import type { Operation } from '../operations';
import { valeurParmi, type Reglages } from '../projet';
import { lire, telQuel } from '../varier.commun';

/** Sous ce niveau, une réglette éteint le fût. */
export const NIVEAU_MIN = -48;

/** Le réglage qui fait le niveau de ce fût. */
export const reglageDuNiveau = (r: Reglages): 'fut.ds_volume' | 'fut_couleur.volume' =>
  telQuel(r) && lire(r, 'fut.ds_couleur') === 0 ? 'fut.ds_volume' : 'fut_couleur.volume';

/** En dB, 0 au plus ; −Infinity : il est muet. */
export function niveauDuFut(r: Reglages): number {
  const x = reglage(reglageDuNiveau(r));
  return 40 * Math.log10(valeurParmi(r, x) / x.max);
}

/** Ce que vaut son réglage à ce niveau ; à NIVEAU_MIN et dessous, 0. */
export function valeurDuNiveau(r: Reglages, db: number): number {
  const x = reglage(reglageDuNiveau(r));
  return db <= NIVEAU_MIN ? 0 : borner(x, x.max * 10 ** (Math.min(db, 0) / 40));
}

export const reglerLeNiveau = (tranche: number, f: number, r: Reglages, db: number): Operation => ({
  op: 'regler',
  adresse: { tranche, rang: f, id: reglageDuNiveau(r) },
  valeur: valeurDuNiveau(r, db),
});

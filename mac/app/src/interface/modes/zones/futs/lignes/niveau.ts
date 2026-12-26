// Le niveau d'un fût, en dB et en réglage. Son volume va au carré, sur 100 (gain_de, moteur/src/batterie/coup.h) : 100 vaut
// 0 dB, et un fût ne monte pas plus haut. Un son de la DS joué tel quel reçoit d'abord la couleur, sans quoi son volume ne
// s'entendrait pas.
import type { Operation, Reglages } from '../../../../../modele';
import { donnerLaCouleur } from '../../../../ecrans/batterie/fut';

export const enDb = (volume: number): number => (volume <= 0 ? -Infinity : 40 * Math.log10(volume / 100));

export function reglerLeVolume(tranche: number, fut: number, reglages: Reglages, volume: number): Operation {
  const regler: Operation = { op: 'regler', adresse: { tranche, rang: fut, id: 'fut_couleur.volume' }, valeur: volume };
  const avant = donnerLaCouleur(tranche, fut, reglages, 'fut_couleur.volume');
  return avant === null ? regler : { op: 'ensemble', nom: 'volume', operations: [avant, regler] };
}

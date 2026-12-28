// Le gué en petit, dans le plan des pages : elle est sur la partie d'où le morceau repart, à l'arrêt.
import type { Projet } from '../../../../../modele';
import type { Fine } from '../../../../pupitre/ecrans/toile-hd.js';
import { dessiner } from '../../../ecrans/gue';
import { ici, laProposee, lesParties } from './gestes';

export function vignetteDuGue(p: Projet): (toile: Fine) => void {
  const parties = lesParties(p);
  const etat = { ton: '', parties, ici: Math.min(ici(), parties.length - 1), propose: laProposee(p) };
  return (toile) => void dessiner(toile, { ...etat, joue: false, pas: 0 });
}

// SPREAD sous les pas et la grille de l'iPhone : la ligne devient HITS, OVER, KEEP, BACK (./ligne.ts).
import { idee } from '../idee';
import { etaleur } from './etaler';

export const { ouvrir, changer, enCours } = etaleur((tranche, _, operation) => idee.retoucher(tranche, operation));

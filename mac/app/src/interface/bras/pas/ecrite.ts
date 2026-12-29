// Ce qu'il y a dans une variation, sans écran. Un pas éteint peut garder une note : la DS en laisse sous ceux qu'on a ôtés,
// et l'import les reprend. Ce n'est pas écrit : rien ne s'en entend.
import { reglage } from '../../../gen/registre';
import { PAS_PAR_VARIATION, valeurParmi, type Pas, type Piste } from '../../../modele';

const ACTIFS = [reglage('pas.actif'), reglage('frappe.actif')] as const;
const actif = (x: Pas): boolean => ACTIFS.some((r) => valeurParmi(x.reglages, r) !== 0);
const auMoinsUn = (p: Piste, v: number, quoi: (x: Pas) => boolean): boolean => {
  const de = v * PAS_PAR_VARIATION;
  const rangees = p.futs.length > 0 ? p.futs.map((f) => f.frappes) : [p.pas];
  return rangees.some((l) => l.slice(de, de + PAS_PAR_VARIATION).some(quoi));
};
/** Y joue-t-on quelque chose ? */
export const aDesNotes = (p: Piste, v: number): boolean => auMoinsUn(p, v, actif);
/** Y a-t-il quelque chose à garder : une note, ou un réglage qu'un pas tient, même muet ? */
export const estEcrite = (p: Piste, v: number): boolean =>
  auMoinsUn(p, v, (x) => actif(x) || Object.keys(x.verrous).length > 0);

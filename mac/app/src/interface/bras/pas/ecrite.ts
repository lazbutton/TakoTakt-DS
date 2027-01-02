// Ce qu'il y a dans une variation, sans écran. Un pas éteint peut garder une note : la DS en laisse sous ceux qu'on a ôtés,
// et l'import les reprend. Ce n'est pas écrit : rien ne s'en entend.
import { reglage } from '../../../gen/registre';
import { PAS_PAR_TOUR, PAS_PAR_VARIATION, valeurParmi, VARIATIONS_PAR_PISTE, type Pas, type Piste } from '../../../modele'; // prettier-ignore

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

/** Les écrans montrent les lettres quatre par quatre : A à D, E à H, puis I à L et M à P. */
export const LETTRES_PAR_PAGE = 4;
const HUIT = PAS_PAR_TOUR / PAS_PAR_VARIATION;
const servent = new WeakMap<Piste, boolean>();
/** Combien de ces pages un bras a à montrer : les deux premières ; les quatre, quand il joue une des huit dernières lettres,
 * qu'on y a écrit, ou que les huit premières sont prises. Un bras qui n'en a pas besoin se montre comme avant. */
export function pagesDeLettres(p: Piste, jouee: number): number {
  let l = servent.get(p);
  if (l === undefined) {
    const v = Array.from({ length: VARIATIONS_PAR_PISTE }, (_, k) => estEcrite(p, k));
    servent.set(p, (l = v.slice(0, HUIT).every(Boolean) || v.slice(HUIT).some(Boolean)));
  }
  return (l || jouee >= HUIT ? VARIATIONS_PAR_PISTE : HUIT) / LETTRES_PAR_PAGE;
}

// Poser un son de la sonothèque sur une piste : ce que « Charger » fait au projet, et ce qu'on fait écouter sans
// l'écrire. Des fonctions pures.
import { reglage } from '../../../gen/registre';
import {
  appliquer,
  avecLesMacros,
  chargerSon,
  NB_VARIATIONS,
  valeurDe,
  type FichierSon,
  type Operation,
  type Projet,
} from '../../../modele';
import { SONOTHEQUE } from '../../textes/sonotheque';

const VOLUME = 'tranche.volume';

export interface AChargerSur {
  readonly operation: Operation;
  /** Le fader revient à 0 dB. */
  readonly faderRemis: boolean;
}

/**
 * Charger un son. Une piste importée de la DS dont le son n'a pas encore été remplacé porte au fader le niveau de
 * celui-ci (−24 dB dans la démo) : le nouveau, réglé pour 0 dB, sortirait bas. Le fader y revient, et on le dit.
 * « garderLeFader » : un son tiré de celui de la piste (une variation) en a le niveau.
 */
export function operationCharger(
  p: Projet,
  tranche: number,
  id: string,
  s: FichierSon,
  garderLeFader = false,
): AChargerSur {
  const base = chargerSon(p, tranche, id, s);
  const piste = p.pistes[tranche];
  const niveauDeLaDs = !garderLeFader && p.origine !== null && piste !== undefined && piste.son.origine === '';
  const volume = { tranche, rang: 0, id: VOLUME } as const;
  const faderRemis = niveauDeLaDs && valeurDe(p, volume) !== reglage(VOLUME).defaut;
  if (!faderRemis || base.op !== 'ensemble') return { operation: base, faderRemis: false };
  return {
    operation: {
      ...base,
      operations: [...base.operations, { op: 'regler', adresse: volume, valeur: reglage(VOLUME).defaut }],
    },
    faderRemis,
  };
}

/** Le nom sans son numéro de variation : « Brume » pour « Brume, variation 3 ». C'est de lui que partent les
 * variations suivantes : elles ne s'appellent pas « Brume, variation 3, variation 5 ». */
export function nomSansVariation(nom: string): string {
  for (let n = 1; n <= NB_VARIATIONS; n++) {
    const fin = SONOTHEQUE.varier.variationDe('', n);
    if (nom.length > fin.length && nom.endsWith(fin)) return nom.slice(0, -fin.length);
  }
  return nom;
}

/** Ce nom est-il celui d'une variation du son qui s'appelle « de » ? */
export const estVariationDe = (nom: string, de: string): boolean =>
  nom !== de && nomSansVariation(nom) !== nom && nomSansVariation(nom) === nomSansVariation(de);

/** Le son de la piste s'écarte-t-il de ce son de la sonothèque ? Le côté (DS ou Atelier) n'y compte pas. */
export function estModifie(p: Projet, tranche: number, id: string, s: FichierSon): boolean {
  let op: Operation;
  try {
    op = chargerSon(p, tranche, id, s);
  } catch {
    return false;
  }
  if (op.op !== 'ensemble') return false;
  const sansCote = op.operations.filter((o) => !(o.op === 'regler' && o.adresse.id === 'piste.cote'));
  // Un son sans macros a reçu celles d'office en arrivant : elles ne comptent pas comme un écart.
  return appliquer(p, avecLesMacros(p, { ...op, operations: sansCote })).projet !== p;
}

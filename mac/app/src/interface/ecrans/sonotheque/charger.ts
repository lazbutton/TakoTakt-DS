// Poser un son de la sonothèque sur une piste : ce que « Charger » fait au projet, et ce qu'on fait écouter sans
// l'écrire. Des fonctions pures.
import { reglage } from '../../../gen/registre';
import {
  appliquer,
  avecLesMacros,
  chargerSon,
  prendreUnKit,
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
 * « epingles » : les fûts d'un kit qui restent. « garderLeFader » : un son tiré de celui de la piste (une variation) en a le niveau.
 */
export function operationCharger(
  p: Projet,
  tranche: number,
  id: string,
  s: FichierSon,
  garderLeFader = false,
  epingles: readonly number[] = [],
): AChargerSur {
  const base = s.futs === null ? chargerSon(p, tranche, id, s) : prendreUnKit(p, tranche, id, s, epingles);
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

/** Ce qui sépare un nom du numéro de sa variation : « , variation ». */
const AVANT_LE_NUMERO = SONOTHEQUE.varier.variationDe('', 0).slice(0, -1);

/** Le numéro d'une variation, d'après son nom : 3 pour « Brume, variation 3 » ; 0 : ce n'en est pas une. La feuille en
 * fait huit à la fois ; « Vary », sur place, va plus loin. */
export function numeroDeVariation(nom: string): number {
  const i = nom.lastIndexOf(AVANT_LE_NUMERO);
  const numero = i > 0 ? nom.slice(i + AVANT_LE_NUMERO.length) : '';
  return /^[1-9]\d{0,5}$/.test(numero) ? Number(numero) : 0;
}

/** Le nom sans son numéro de variation : « Brume » pour « Brume, variation 3 ». C'est de lui que partent les
 * variations suivantes : elles ne s'appellent pas « Brume, variation 3, variation 5 ». */
export const nomSansVariation = (nom: string): string =>
  numeroDeVariation(nom) === 0 ? nom : nom.slice(0, nom.lastIndexOf(AVANT_LE_NUMERO));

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

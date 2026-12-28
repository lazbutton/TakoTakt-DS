// Ce que la feuille des pistes propose : les huit instruments de la maquette (`INSTRUMENTS` de sonore.js), chacun d'une
// sorte du modèle avec son premier son, et ce qu'ils peuvent encore. Rien d'écran ici.
import {
  aUnKit,
  lesPistes,
  nomLibre,
  PREMIERS_SONS,
  sorteDe,
  TRANCHES_DE_PISTE,
  tranchePour,
  type FichierSon,
  type Operation,
  type Projet,
  type Sorte,
} from '../../../modele';
import { INSTRUMENTS as NOMS } from '../../textes/etabli-pistes';

/** Huit au plus : autant que le modèle a de tranches de sorte piste. */
export const PISTES_MAX = TRANCHES_DE_PISTE.length;

export type IdInstrument = keyof typeof NOMS;

export interface Instrument {
  readonly id: IdInstrument;
  readonly sorte: Sorte;
  /** Son identifiant dans la sonothèque. */
  readonly son: string;
  /** Le dessin du Pupitre qui le montre. */
  readonly dessin: string;
  /** La piste prend ce nom, sa sorte n'ayant pas le sien. */
  readonly nomme: boolean;
}

const de = (id: IdInstrument, sorte: Sorte, dessin: string, son: string = PREMIERS_SONS[sorte]): Instrument => ({
  id,
  sorte,
  dessin,
  son,
  nomme: id !== sorte,
});

export const INSTRUMENTS: readonly Instrument[] = [
  de('accords', 'accords', 'joue-piano'),
  de('basse', 'basse', 'joue-contrebasse'),
  de('arpege', 'arpege', 'joue-harpe'),
  de('melodie', 'melodie', 'joue-trompette'),
  de('batterie', 'batterie', 'joue-batterie'),
  de('cordes', 'melodie', 'joue-violon', 'nappes/cordes_pousse'),
  de('voix', 'melodie', 'joue-micro', 'voix/chorale'),
  de('samples', 'melodie', 'joue-platine', 'bruitages/robot_pousse'),
];

const parId = (id: IdInstrument): Instrument | null => INSTRUMENTS.find((i) => i.id === id) ?? null;

/** L'instrument que montre une piste : un kit est à la batterie ; sinon la famille de son son, sinon sa sorte. */
export function instrumentDe(p: Projet, tranche: number): Instrument | null {
  const sorte = sorteDe(p, tranche);
  if (sorte === null) return null;
  if (aUnKit(p, tranche)) return parId('batterie');
  const origine = p.pistes[tranche]?.son.origine ?? '';
  const [famille = '', nom = ''] = origine.split('/');
  if (famille === 'voix' || nom.startsWith('choeur')) return parId('voix');
  if (nom.startsWith('cordes')) return parId('cordes');
  if (famille === 'bruitages' || famille === 'textures') return parId('samples');
  return parId(sorte === 'batterie' ? 'batterie' : sorte);
}

export const peutAjouter = (p: Projet, i: Instrument): boolean => tranchePour(p, i.sorte) !== null;

/** La piste de plus : avec son son, et son nom quand la sorte n'en donne pas (« Strings », puis « Strings 2 »). */
export function operationDAjout(p: Projet, i: Instrument, fichier: FichierSon): Operation {
  return {
    op: 'ajouter_piste',
    sorte: i.sorte,
    son: { id: i.son, fichier },
    ...(i.nomme ? { nom: nomLibre(p, NOMS[i.id]) } : {}),
  };
}

/** La tranche qu'a une piste de plus : celle que `avant` n'avait pas. null : rien n'a été ajouté. */
export function laNouvelle(avant: Projet, apres: Projet): number | null {
  return lesPistes(apres).find((x) => sorteDe(avant, x.tranche) === null)?.tranche ?? null;
}

/** Sa copie prend un kit ou un instrument ; null : plus de place pour elle. */
export const seDuplique = (p: Projet, tranche: number): boolean =>
  sorteDe(p, tranche) !== null && tranchePour(p, aUnKit(p, tranche) ? 'batterie' : 'melodie') !== null;

/** La maquette garde toujours une piste : les écrans de l'établi montrent celle qu'on a choisie. */
export const seRetire = (p: Projet, tranche: number): boolean =>
  sorteDe(p, tranche) !== null && lesPistes(p).length > 1;

/** Celle qu'on choisit après avoir retiré : la suivante à la même place, sinon la dernière. */
export function apresRetrait(p: Projet, tranche: number): number | null {
  const pistes = lesPistes(p);
  const i = pistes.findIndex((x) => x.tranche === tranche);
  if (i < 0) return null;
  return (pistes[i + 1] ?? pistes[i - 1])?.tranche ?? null;
}

// La forme et la durée d'un son à soi, comme l'index les donne pour ceux de l'app : une note d'une seconde, à 120, sur sa
// note à lui. Le moteur la rend à part (PRINT), ici on la lit. Les lois sont celles de « mesurer » (moteur/src/outils/
// mesurer_son.cpp) : changées là-bas, elles se reportent ici, et l'essai de l'app compare aux mesures de l'index.
import {
  appliquer,
  auMorceau,
  PAS_VIDE,
  projetNeuf,
  type FichierSon,
  type Operation,
  type Projet,
} from '../../../modele';
import { operationCharger } from '../../ecrans/sonotheque/charger';

export interface Mesure {
  /** ms. */
  readonly duree: number;
  /** Son volume en 44 colonnes de 50 ms, de 0 à 100. */
  readonly forme: readonly number[];
}
export const COLONNES_DE_LA_FORME = 44;

/** Le bras qui joue la note : une mélodie, dont les pas disent leur note. */
export const BRAS = 3;
/** Quatre mesures : la note, puis de quoi s'éteindre. Elle part au troisième pas : la couture de la boucle est dans le
 * silence, pas sur son attaque. */
const [PAS, DEPART, TENUE] = [64, 2, 8] as const;
const FREQUENCE = 48_000;
/** Où part la note, en trames : deux doubles croches à 120. */
export const DEPART_TRAMES = (DEPART * FREQUENCE) / 8;

/** Le morceau d'une seule note, à imprimer. */
export function laNote(son: FichierSon): Projet {
  const note = { 'pas.actif': 1, 'pas.note': son.note, 'pas.duree': TENUE, 'pas.velocite': 100 };
  const faire = (p: Projet, o: Operation): Projet => appliquer(p, o).projet;
  const charge = faire(projetNeuf(''), operationCharger(projetNeuf(''), BRAS, '', son).operation);
  const suite: readonly Operation[] = [
    { op: 'regler', adresse: { tranche: BRAS, rang: 0, id: 'motif.longueur' }, valeur: PAS },
    { op: 'regler', adresse: auMorceau('morceau.tempo'), valeur: 120 },
    { op: 'poser_pas', tranche: BRAS, rang: DEPART, pas: [{ ...PAS_VIDE, reglages: note }] },
  ];
  return suite.reduce(faire, charge);
}

/** « x » : la boucle, en entiers de 16 bits, deux voies entrelacées ; « depart » : la trame où part la note. null : muette. */
export function mesurer(x: Int16Array, depart = DEPART_TRAMES): Mesure | null {
  const F = 384; // 8 ms
  const MS = (1000 * F) / FREQUENCE;
  const trames = x.length >> 1;
  const nf = Math.floor(trames / F);
  const e = Array.from({ length: nf }, (_, k) => {
    let somme = 0;
    for (let i = 0; i < F; i++) {
      const t = 2 * ((depart + k * F + i) % trames);
      somme += (x[t] ?? 0) ** 2 + (x[t + 1] ?? 0) ** 2;
    }
    return Math.sqrt(somme / (2 * F));
  });
  const fort = Math.max(0, ...e);
  if (fort <= 0) return null;
  const fin = e.findLastIndex((v) => v >= 0.0316 * fort);
  const forme = Array.from({ length: COLONNES_DE_LA_FORME }, (_, c) => {
    const [de, a] = [Math.floor((c * 50) / MS), Math.floor(((c + 1) * 50) / MS) + 1];
    return Math.round((100 * Math.max(0, ...e.slice(de, a))) / fort);
  });
  return { duree: (fin + 1) * MS, forme };
}

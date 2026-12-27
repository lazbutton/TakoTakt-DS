// Ce qui arrive d'un projet de la DS, sans écran : ce que joue chaque piste, le son qu'elle aura, et le morceau
// entier qu'on entend à l'ouverture. Des fonctions pures.
import { FUTS, NOMBRES, TRANCHES } from '../../../gen/registre';
import {
  appliquer,
  auMorceau,
  BATTERIE,
  samplesDeLaDs,
  sonProche,
  valeurDe,
  type Operation,
  type Projet,
  type SonIndexe,
} from '../../../modele';
import { aPousser } from './pousses';
import { miniature, modelesDesFuts, nomDuSon } from '../../etat/vues';
import { REPRENDRE as T } from '../../textes/depart';

/**
 * Le morceau repris s'entend en entier. La DS écrit dans son fichier les coupures de la scène en cours : avec plusieurs
 * scènes, ce sont celles de la scène où l'on s'est arrêté, pas un réglage du morceau. On les remet à zéro, en une
 * opération : les pistes et les fûts. Avec une scène ou aucune, les coupures sont les tiennes : on les garde.
 */
export function toutEntendre(p: Projet): Projet {
  if (valeurDe(p, auMorceau('morceau.nb_scenes')) <= 1) return p;
  const operations: Operation[] = [
    ...Array.from({ length: NOMBRES.pistes_ds }, (_, tranche): Operation => {
      return { op: 'regler', adresse: { tranche, rang: 0, id: 'tranche.muet' }, valeur: 0 };
    }),
    ...FUTS.map((_, rang): Operation => {
      return { op: 'regler', adresse: { tranche: BATTERIE, rang, id: 'fut_jeu.muet' }, valeur: 0 };
    }),
  ];
  return appliquer(p, { op: 'ensemble', nom: T.toutEntendre, operations }).projet;
}

/** Le nombre de barres d'une forme : la moitié des 44 colonnes de l'index des sons. */
export const BARRES = 22;

/** Une forme ramenée à 22 barres, de 0 à 100 : la plus forte de chaque paire, ou du morceau qui lui revient. */
export function enBarres(forme: readonly number[]): number[] {
  return Array.from({ length: BARRES }, (_, i) => {
    const de = Math.floor((i * forme.length) / BARRES);
    const a = Math.max(de + 1, Math.floor(((i + 1) * forme.length) / BARRES));
    return Math.min(100, Math.max(0, ...forme.slice(de, a)));
  });
}

export interface Arrivee {
  readonly tranche: number;
  /** La piste : « Accords », « Batterie ». */
  readonly piste: string;
  readonly teinte: string;
  /** Ce qu'elle joue sur la DS. */
  readonly avant: string;
  /** Le son qu'elle aura ici. */
  readonly apres: string;
  readonly pousse: boolean;
  /** Les fichiers de samples que nomme le morceau et qu'on n'a pas trouvés. */
  readonly manquent: readonly string[];
  /** Elle lit son sample d'une façon que l'Atelier ne sait pas : la console la joue. */
  readonly aLaConsole: boolean;
  /** Sa forme, en 22 barres ; vide : on ne la connaît pas. La batterie montre son motif. */
  readonly forme: readonly number[];
}

/** Une ligne par piste. « pousses » : les sons arrivent poussés. */
export function arrivees(p: Projet, index: readonly SonIndexe[], pousses: boolean): Arrivee[] {
  const poussees = new Map(pousses ? aPousser(p, index).map((a) => [a.tranche, a.id]) : []);
  return TRANCHES.slice(0, NOMBRES.pistes_ds).map(({ nom, teinte }, tranche): Arrivee => {
    const batterie = tranche === BATTERIE;
    const avant = batterie ? modelesDesFuts(p).join(', ') : nomDuSon(p, tranche);
    const version = index.find((s) => s.id === poussees.get(tranche));
    // Tel quel : la forme du son d'usine de la DS que joue la piste, ou dont il vient (« d'après Reese »).
    const prereglage = p.pistes[tranche]?.ds.prereglage;
    const usine = typeof prereglage === 'string' ? prereglage : sonProche(p, tranche)?.nom;
    const dUsine = index.find((s) => s.ds !== '' && s.pousseDe === '' && s.ds === usine);
    const samples = samplesDeLaDs(p, tranche);
    const forme = batterie
      ? enBarres(miniature(p.pistes[BATTERIE], null).velocites.map((v) => v ?? 0))
      : enBarres((version ?? dUsine)?.forme ?? []);
    return {
      tranche,
      piste: nom,
      teinte,
      avant,
      apres: version?.nom ?? (batterie ? T.kitDs : avant),
      pousse: version !== undefined,
      manquent: samples.flatMap((s) => (s.sort === 'manque' ? [`${s.nom}.son`] : [])),
      aLaConsole: samples.some((s) => s.sort === 'console'),
      forme: forme.some((v) => v > 0) ? forme : [],
    };
  });
}

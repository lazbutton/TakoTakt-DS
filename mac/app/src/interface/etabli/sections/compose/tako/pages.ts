// Ce que montrent les quatre demandes : quatre de ses annonces, telles quelles. Au repos, chacune est à la pose où son
// dessin se comprend ; touchée, elle se joue une fois, puis y revient.
import { nomDeLaPiste, oreille, type Operation, type Projet } from '../../../../../modele';
import { nomDuSon } from '../../../../etat/vues';
import { MESURE, Partition } from '../../../../ecrans/pas/partition';
import { court } from '../../../../pupitre/ecrans/lettres.js';
import { ECRANS } from '../../../../pupitre/ecrans/tous.js';
import { CLES, pas, rangsDe } from '../../../../pupitre/morceau';
import type { Page } from '../../../../pupitre/pages';
import { motDe } from '../../../../pupitre/regie.svelte';
import { ETABLI_TAKO as T } from '../../../../textes/etabli-tako';
import type { Demande } from './demandes.svelte';

const DESSINS: Readonly<Record<Demande, string>> = {
  idees: 'annonce-chapeau',
  varier: 'annonce-des',
  doubler: 'annonce-etire',
  defaire: 'yoyo',
};
/** Le yo-yo met ce temps à remonter ; au repos, il est en chemin. */
const REMONTEE = 0.9;
/** La pose de repos de ce dessin, en secondes depuis son début. */
export function reposDe(quoi: Demande): number {
  const t = ECRANS[DESSINS[quoi]]?.FICHE.repos['t'];
  return typeof t === 'number' ? t : 0;
}
/** Combien de temps il se joue, une fois touché : jusqu'à cette pose, ou toute la remontée. */
export const dureeDe = (quoi: Demande): number => (quoi === 'defaire' ? REMONTEE : reposDe(quoi));

/** Combien de mesures ferait le motif doublé ; il revient à une quand il ne peut plus doubler. */
function mesuresDuDouble(p: Projet, tranche: number): number {
  const piste = p.pistes[tranche];
  const x = oreille.doubler(p, tranche);
  if (piste === undefined || x === null) return 2;
  return Math.max(Math.round((x.longueur * new Partition(p.morceau, piste, tranche).d) / MESURE), 1);
}

export interface Dit {
  readonly projet: Projet;
  readonly tranche: number;
  readonly des: readonly [number, number];
  /** Ce que défaire défera ; null : rien, ou ce que l'app propose. */
  readonly aAnnuler: Operation | null;
  readonly propose: boolean;
  /** Quand on l'a demandée, à la montre de la page ; sans rien : jamais. */
  readonly depuis: number | undefined;
}
function etatDe(quoi: Demande, { projet: p, tranche, des, aAnnuler, propose }: Dit): Readonly<Record<string, unknown>> {
  switch (quoi) {
    case 'idees':
      return { piste: court(nomDeLaPiste(p, tranche)) };
    case 'varier':
      return { nom: court(nomDuSon(p, tranche)), des };
    case 'doubler':
      // Les notes qu'elle étire sont celles que les dessins rangent sous le rôle de la piste.
      return { mesures: mesuresDuDouble(p, tranche), piste: CLES[rangsDe(p).indexOf(tranche)] ?? '' };
    case 'defaire':
      return { sens: -1, quoi: propose ? T.proposition : aAnnuler === null ? '' : motDe(aAnnuler, p) };
  }
}

export function pageDeLaDemande(quoi: Demande, dit: Dit): Page {
  const etat = etatDe(quoi, dit);
  const [duree, repos] = [dureeDe(quoi), reposDe(quoi)];
  return {
    ecran: DESSINS[quoi],
    molette: -1,
    tranche: dit.tranche,
    cle: `tako ${quoi}`,
    etat: () => ({ v: [0, 0, 0, 0], ...etat }),
    pas: (_, d) => {
      const age = dit.depuis === undefined ? Infinity : Math.max(d.montre - dit.depuis, 0);
      return pas(age < duree ? age : repos);
    },
  };
}
/** La première des quatre, au repos : ce que le plan montre d'ASK TAKO. */
export const pageDesIdees = (projet: Projet, tranche: number): Page =>
  pageDeLaDemande('idees', { projet, tranche, des: [1, 1], aAnnuler: null, propose: false, depuis: undefined });

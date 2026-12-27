// Les départs d'un morceau neuf (S210) : quatre styles, et « Empty ». Un style est écrit, rien ne s'y compose : un tempo,
// des pistes, un son d'usine pour chacune, et le rang d'une « Idée » de batterie (modes/zones/grille/lois/idees.ts), que
// l'interface pose : une mesure. Ses autres pistes attendent leurs notes.
//
//   projetDuDepart(EMPTY, sons)      le morceau, pour les sons déjà lus : identifiant → fichier (sonsDuDepart)
//
// Tout morceau neuf a ses deux retours équipés, un écho et une réverbe, à 100 % de mélange : un envoi
// s'entend, et n'ajoute jamais de son direct à la piste (l'import de la DS fait de même).
// « projetNeuf » (projet.ts) reste nu, sans un son ni un effet : les essais en partent, l'écran jamais.
//
// Les styles, leur tempo : « Tes décisions » de mac/PLAN-SIMPLE.md. Leurs sons ont été pris sur leur fiche et leurs
// mesures (mac/sons/index.json), pas à l'oreille.
import { avecLesMacrosDOffice } from './macros';
import { appliquer, type Operation } from './operations';
import { auMorceau, BATTERIE, PROJET_NU, SORTES, type Effet, type Projet, type Sorte } from './projet';
import type { FichierSon } from './sons';

/** Le son avec lequel arrive une piste de chaque sorte : un de sa famille, qui tient sa place dans un morceau. */
export const PREMIERS_SONS = {
  batterie: 'kits/neon',
  basse: 'basses/basse_ronde_pousse',
  accords: 'claviers/piano_elec_pousse',
  arpege: 'claviers/pluck_pousse',
  melodie: 'solos/lead_carre_pousse',
} as const satisfies Record<Sorte, string>;

export interface PisteDeDepart {
  readonly sorte: Sorte;
  /** Son identifiant dans la sonothèque. */
  readonly son: string;
}
export interface Depart {
  readonly tempo: number;
  /** Dans l'ordre de leurs places. */
  readonly pistes: readonly PisteDeDepart[];
}
export interface Style extends Depart {
  readonly id: 'tekno' | 'techno' | 'house' | 'ambient';
  /** Son nom à l'écran. Il est ici, avec son tempo : l'utilisateur les changera d'un seul endroit. */
  readonly nom: string;
  /** Le rang de l'« Idée » qui fait sa boucle de batterie. */
  readonly idee: number;
}

/** Une piste de chaque sorte, à la place qu'elle a sur la DS. */
const pistes = (sons: Readonly<Record<Sorte, string>>): readonly PisteDeDepart[] =>
  SORTES.map((sorte) => ({ sorte, son: sons[sorte] }));

export const EMPTY: Depart = { tempo: 120, pistes: pistes(PREMIERS_SONS) };

export const STYLES: readonly Style[] = [
  {
    id: 'tekno',
    nom: 'Tekno',
    tempo: 170,
    pistes: pistes({
      accords: 'nappes/super_scie_pousse',
      basse: 'basses/bitume',
      arpege: 'basses/vipere',
      melodie: 'solos/rasoir',
      batterie: 'kits/beton',
    }),
    idee: 43,
  },
  {
    id: 'techno',
    nom: 'Techno',
    tempo: 132,
    pistes: pistes({
      accords: 'claviers/stab_quinte_pousse',
      basse: 'basses/rondin',
      arpege: 'solos/lead_fm_pousse',
      melodie: 'solos/comete',
      batterie: 'kits/forge',
    }),
    idee: 16,
  },
  {
    id: 'house',
    nom: 'House',
    tempo: 124,
    pistes: pistes({
      accords: 'claviers/ivoire',
      basse: 'basses/gomme',
      arpege: 'claviers/marimba_pousse',
      melodie: 'solos/orgue_pousse',
      batterie: 'kits/neon',
    }),
    idee: 0,
  },
  {
    id: 'ambient',
    nom: 'Ambient',
    tempo: 90,
    pistes: pistes({
      accords: 'nappes/brume_pousse',
      basse: 'basses/cachemire',
      arpege: 'claviers/harpe_pousse',
      melodie: 'solos/ondes',
      batterie: 'kits/velours',
    }),
    idee: 40,
  },
];

/** Ce que les deux retours d'un morceau neuf ont dans leur premier emplacement. */
const RETOURS: readonly { readonly tranche: number; readonly effet: Effet }[] = [
  { tranche: 5, effet: { sorte: 'echo', reglages: { 'echo.melange': 100 } } },
  { tranche: 6, effet: { sorte: 'reverbe', reglages: { 'reverbe.melange': 100 } } },
];

/** Le morceau de ce départ, chaque piste avec son son et ses huit macros, sans une note. Un son qui manque dans « sons »
 * laisse sa piste à celui par défaut. Un style s'ouvre sur sa batterie : c'est elle qui joue. */
export function projetDuDepart(d: Depart, sons: ReadonlyMap<string, FichierSon>): Projet {
  const operations: Operation[] = [
    { op: 'regler', adresse: { tranche: 7, rang: 0, id: 'general.continu' }, valeur: 1 },
    { op: 'regler', adresse: auMorceau('morceau.tempo'), valeur: d.tempo },
    ...d.pistes.map(({ sorte, son }): Operation => {
      const fichier = sons.get(son);
      return { op: 'ajouter_piste', sorte, ...(fichier === undefined ? {} : { son: { id: son, fichier } }) };
    }),
    ...RETOURS.map(({ tranche, effet }): Operation => ({ op: 'poser_effet', tranche, emplacement: 0, effet })),
  ];
  const p = avecLesMacrosDOffice(operations.reduce((q, o) => appliquer(q, o).projet, PROJET_NU));
  return 'idee' in d ? { ...p, ecran: { piste: BATTERIE } } : p;
}

// Le morceau des planches de Compo : un projet fait de mac/maquettes/compo/donnees.json. Ses cinq premières pistes
// sont celles du morceau des maquettes de la grille (les accords, les motifs, les scènes, les sons : un essai
// vérifie que les deux fichiers disent pareil), avec ce que « pistes » dit de plus ou d'autre : le nom, la teinte, le
// panoramique, les envois, le volume, les macros. La sixième, « Acide », s'y ajoute (S105) : un instrument de plus,
// qui prend la tranche que lui donne le modèle. Une fonction pure : la galerie lui donne les sons que Vite a pris, un
// essai ceux qu'il lit sur le disque.
//
// Ce qu'il n'a pas encore : les chaînes d'effets des planches (« effets »), que pose la vue du mixage (S107), comme
// celles de la planche du mixage.
import donnees from '../../../../../maquettes/compo/donnees.json';
import type { IdReglage } from '../../../gen/registre';
import {
  ErreurOperation,
  estUneTeinte,
  Historique,
  tranchePour,
  type FichierSon,
  type Operation,
  type Projet,
} from '../../../modele';
import { velociteDe } from '../../ecrans/morceau/force';
import { gammeDe } from '../../ecrans/morceau/gamme';
import { morceauDesMaquettes, SONS_DU_MORCEAU as SONS_DES_CINQ } from '../grille/morceau';

/** Le son de la sixième : celui dont les macros portent les noms de la planche (la version poussée en a deux autres). */
const SON_ACIDE = 'basses/basse_acide';
/** Les sons du morceau, dans l'ordre des places. */
export const SONS_DU_MORCEAU = [...SONS_DES_CINQ, SON_ACIDE] as const;
export type SonsDuMorceau = Readonly<Record<(typeof SONS_DU_MORCEAU)[number], FichierSon>>;

/** Les pistes des planches, dans l'ordre de leurs places. */
export const PISTES_DES_PLANCHES = donnees.pistes;
/** Les cinq premières, celles du morceau de la grille : la tranche de chacune est sa place moins une. La sixième a la
 * tranche que dit projet.places. */
export const PISTES_DU_MORCEAU = PISTES_DES_PLANCHES.slice(0, SONS_DES_CINQ.length);

const regler = (tranche: number, id: IdReglage, valeur: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: { tranche, rang, id },
  valeur,
});

/** La première note de « acide », B3 (C3 = 60). */
const SI_3 = 71;
const PAS_DU_MOTIF = 64;

/** Le morceau des planches de Compo : « Démo », 124 à la noire, en B majeur, six pistes. */
export function morceauCompo(sons: SonsDuMorceau): Projet {
  const h = new Historique(morceauDesMaquettes(sons), false);

  // La sixième : une mélodie, sur le son d'une basse.
  const acide = tranchePour(h.projet, 'melodie');
  if (acide === null) throw new ErreurOperation('le morceau de la grille n’a plus de place pour une piste');
  h.faire({ op: 'ajouter_piste', sorte: 'melodie', son: { id: SON_ACIDE, fichier: sons[SON_ACIDE] } });
  h.faire(regler(acide, 'motif.longueur', PAS_DU_MOTIF));
  const { demiTons } = gammeDe(h.projet);
  for (const n of donnees.acide.notes) {
    const note = SI_3 + 12 * Math.floor(n.rangee / 7) + (demiTons[n.rangee % 7] ?? 0);
    h.faire(regler(acide, 'pas.actif', 1, n.pas));
    h.faire(regler(acide, 'pas.note', note, n.pas));
    h.faire(regler(acide, 'pas.duree', n.duree, n.pas));
    h.faire(regler(acide, 'pas.velocite', velociteDe(n.force), n.pas));
  }

  for (const [k, piste] of PISTES_DES_PLANCHES.entries()) {
    const tranche = h.projet.places[k];
    if (tranche === undefined || !estUneTeinte(piste.teinte)) throw new ErreurOperation(`la piste ${piste.nom}`);
    h.faire({ op: 'nommer', cible: { quoi: 'piste', tranche }, nom: piste.nom });
    h.faire({ op: 'teinter_piste', tranche, teinte: piste.teinte });
    for (const [rang, macro] of piste.macros.entries()) {
      h.faire({ op: 'nommer', cible: { quoi: 'macro', tranche, rang }, nom: macro.nom });
      h.faire(regler(tranche, 'macro.valeur', macro.valeur, rang));
    }
    h.faire(regler(tranche, 'tranche.volume', piste.volume_db));
    h.faire(regler(tranche, 'tranche.pano', piste.pano));
    h.faire(regler(tranche, 'tranche.envoi_echo', piste.echo));
    h.faire(regler(tranche, 'tranche.envoi_reverbe', piste.reverbe));
  }
  return h.projet;
}

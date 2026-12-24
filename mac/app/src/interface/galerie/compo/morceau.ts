// Le morceau des planches de Compo : un projet fait de mac/maquettes/compo/donnees.json. Ses cinq premières pistes
// sont celles du morceau des maquettes de la grille (les accords, les motifs, les scènes, les sons : un essai
// vérifie que les deux fichiers disent pareil), avec ce que « pistes » dit de plus ou d'autre : le panoramique, les
// envois, le volume, les macros. Une fonction pure : la galerie lui donne les sons que Vite a pris, un essai ceux
// qu'il lit sur le disque.
//
// Ce qu'il n'a pas encore : la sixième piste (« Acide », place 6), qui arrive avec le modèle à huit pistes (S101,
// S105) ; les chaînes d'effets des planches (« effets »), que pose la vue du mixage (S107), comme celle du Mixer
// d'aujourd'hui ; le nom et la teinte de chaque piste, qui sont encore ceux de sa tranche.
import donnees from '../../../../../maquettes/compo/donnees.json';
import type { IdReglage } from '../../../gen/registre';
import { Historique, type Operation, type Projet } from '../../../modele';
import { morceauDesMaquettes, SONS_DU_MORCEAU, type SonsDuMorceau } from '../grille/morceau';

export { SONS_DU_MORCEAU, type SonsDuMorceau };

/** Les pistes des planches, dans l'ordre de leurs places. */
export const PISTES_DES_PLANCHES = donnees.pistes;
/** Les cinq premières, celles du morceau : la tranche de chacune est sa place moins une. Cinq, et non le nombre de
 * pistes du contrat : la tranche 5 est un retour, et la sixième piste aura la tranche que lui donnera le modèle. */
export const PISTES_DU_MORCEAU = PISTES_DES_PLANCHES.slice(0, SONS_DU_MORCEAU.length);

const regler = (tranche: number, id: IdReglage, valeur: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: { tranche, rang, id },
  valeur,
});

/** Le morceau des planches de Compo : « Démo », 124 à la noire, en B majeur. */
export function morceauCompo(sons: SonsDuMorceau): Projet {
  const h = new Historique(morceauDesMaquettes(sons), false);
  for (const [tranche, piste] of PISTES_DU_MORCEAU.entries()) {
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

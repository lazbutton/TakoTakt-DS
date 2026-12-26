// Le morceau des planches de la batterie (mac/maquettes/batterie/donnees.json) : « Tekno 170 », le kit Béton et ses huit
// motifs, ses six scènes, sur les quatre instruments du morceau des maquettes de la grille. Une fonction pure : la galerie
// lui donne les sons que Vite a pris, un essai ceux qu'il lit sur le disque.
//
// Ce qu'il n'a pas : ce que d'autres fiches apprennent à poser (« pousse_la_basse », qui est un effet sur la basse), et
// la tonalité des planches, où aucune note de la batterie ne dépend d'elle.
import donnees from '../../../../../maquettes/batterie/donnees.json';
import type { IdReglage } from '../../../gen/registre';
import {
  auMorceau,
  BATTERIE,
  chargerSon,
  cibleDuFut,
  ErreurOperation,
  Historique,
  type FichierSon,
  type Operation,
  type Projet,
} from '../../../modele';
import { morceauDesMaquettes, SONS_DU_MORCEAU as SONS_DES_CINQ } from '../grille/morceau';

const KIT = 'kits/beton';
/** Les sons du morceau : les cinq de la grille, et le kit des planches. */
export const SONS_DES_FUTS = [...SONS_DES_CINQ, KIT] as const;
export type SonsDesFuts = Readonly<Record<(typeof SONS_DES_FUTS)[number], FichierSon>>;

const PAS = 64;
const DE_SCENE = ['1', '2', '3', '4', '5', '6', '7', '8'].map((n) => `scene.fut${n}` as IdReglage);
/** Le volume d'un fût est au carré, sur 100 (gain_de, moteur/src/batterie/). */
const volumeDe = (db: number): number => Math.round(100 * 10 ** (db / 40));

/** Le morceau des planches « batterie/… ». */
export function morceauDesFuts(sons: SonsDesFuts): Projet {
  const h = new Historique(morceauDesMaquettes(sons), false);
  const regler = (tranche: number, id: IdReglage, valeur: number, rang = 0): void => {
    h.faire({ op: 'regler', adresse: { tranche, rang, id }, valeur });
  };
  const morceau = (id: IdReglage, valeur: number, rang = 0): void => {
    h.faire({ op: 'regler', adresse: auMorceau(id, rang), valeur });
  };
  morceau('morceau.tempo', donnees.tempo);
  morceau('morceau.swing', donnees.swing);

  // Le kit d'abord : il pose aussi ses envois.
  h.faire(chargerSon(h.projet, BATTERIE, KIT, sons[KIT]));
  for (const [tranche, piste] of donnees.pistes.entries()) {
    h.faire({ op: 'nommer', cible: { quoi: 'piste', tranche }, nom: piste.nom });
    regler(tranche, 'tranche.volume', piste.volume_db);
    regler(tranche, 'tranche.pano', piste.pano);
    regler(tranche, 'tranche.envoi_echo', piste.echo);
    regler(tranche, 'tranche.envoi_reverbe', piste.reverbe);
    regler(tranche, 'tranche.muet', piste.coupee ? 1 : 0);
  }

  h.faire({ op: 'vider_motif', tranche: BATTERIE });
  regler(BATTERIE, 'motif.longueur', PAS);
  regler(BATTERIE, 'motif.relance', [0, 4, 8, 16].indexOf(donnees.relance));
  regler(BATTERIE, 'grondement.quantite', donnees.grondement);
  for (const [f, fut] of donnees.futs.entries()) {
    regler(BATTERIE, 'fut_jeu.longueur', fut.longueur === PAS ? 0 : fut.longueur, f);
    regler(BATTERIE, 'fut_jeu.muet', fut.coupe ? 1 : 0, f);
    regler(BATTERIE, 'fut_couleur.volume', volumeDe(fut.niveau_db), f);
    regler(BATTERIE, 'fut_couleur.pano', fut.pano, f);
    regler(BATTERIE, 'fut_couleur.reverbe', fut.reverbe, f);
    const frappes: readonly {
      pas: number;
      force: number;
      fois?: number;
      chance?: number;
      decalage_ms?: number;
      hauteur?: number;
    }[] = fut.frappes;
    for (const x of frappes) {
      const rang = f * PAS + x.pas;
      regler(BATTERIE, 'frappe.actif', 1, rang);
      regler(BATTERIE, 'frappe.velocite', x.force, rang);
      if (x.fois !== undefined) regler(BATTERIE, 'frappe.roulement', x.fois, rang);
      if (x.chance !== undefined) regler(BATTERIE, 'frappe.chance', x.chance, rang);
      if (x.decalage_ms !== undefined) regler(BATTERIE, 'frappe.decalage', x.decalage_ms, rang);
      if (x.hauteur !== undefined) verrouiller(h, rang, cibleDuFut('fut_huit.accord', f), x.hauteur);
    }
  }

  morceau('morceau.nb_scenes', donnees.scenes.length);
  for (const [rang, s] of donnees.scenes.entries()) {
    h.faire({ op: 'nommer', cible: { quoi: 'scene', rang }, nom: s.nom });
    morceau('scene.cycle', s.mesures, rang);
    morceau('scene.energie', s.energie, rang);
    for (const [f, id] of DE_SCENE.entries()) morceau(id, s.futs[f] ?? 1, rang);
  }
  return { ...h.projet, nom: 'Tekno 170' };
}

function verrouiller(h: Historique, pas: number, cible: string, valeur: number): void {
  const o: Operation = { op: 'verrouiller', tranche: BATTERIE, pas, cible, valeur };
  try {
    h.faire(o);
  } catch (e) {
    if (!(e instanceof ErreurOperation)) throw e;
    throw new ErreurOperation(`${cible} ne se verrouille pas sur une frappe`);
  }
}

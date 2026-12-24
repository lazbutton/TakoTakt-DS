// Ce que montre chaque rangée de la page du fût, sans rien de Svelte : les réglages de sa face, ce qui ne s'entend pas
// sur un son de la DS tel quel, et ce qu'il faut écrire avant de le tourner. Les règles sont celles de l'ancien écran
// Batterie (ecrans/batterie/fut.ts, importé).
import type { IdReglage } from '../../../../../../../gen/registre';
import type { Operation, Reglages } from '../../../../../../../modele';
import {
  COUCHES,
  couleurMuette,
  donnerLaCouleur,
  passerEnCouches,
  telQuel,
  valeurMontree,
} from '../../../../../../ecrans/batterie/fut';

/** Les quatre rangées de la planche. */
export const RANGEES = ['corps', 'claque', 'bruit', 'couleur'] as const;
export type Rangee = (typeof RANGEES)[number];
/** 0 : le son (la planche) ; 1 : le reste (« En plus »). */
export type Face = 0 | 1;

const module_ = (m: string, ids: readonly string[]): IdReglage[] => ids.map((id) => `${m}.${id}` as IdReglage);

/** La première face : les huit cellules de la planche, celles du « facade » du registre. */
const DEVANT: Readonly<Record<Rangee, readonly IdReglage[]>> = {
  corps: module_('fut_corps', ['accord', 'chute', 'vitesse', 'declin', 'courbe', 'fm', 'phase', 'niveau']),
  claque: module_('fut_claque', ['hauteur', 'duree', 'coupe_bas', 'durete', 'retard', 'hasard', 'velocite', 'niveau']),
  bruit: module_('fut_bruit', ['filtre', 'coupure', 'reso', 'declin', 'attaque', 'eclats', 'stereo', 'niveau']),
  couleur: module_('fut_couleur', ['saturation', 'ecrase', 'graves', 'aigus', 'volume', 'pano', 'echo', 'reverbe']),
};

/** La seconde : ce que l'ancien écran montrait en tête de ses modules et sur leurs secondes pages. */
const DERRIERE: Readonly<Record<Rangee, readonly IdReglage[]>> = {
  corps: module_('fut_corps', ['onde', 'rapport', 'second', 'second_declin']),
  claque: module_('fut_claque', ['sorte']),
  bruit: module_('fut_bruit', ['sorte', 'accord', 'mele', 'ecart', 'traine', 'hasard']),
  // Le jeu du fût : ses scènes complètent la rangée.
  couleur: ['fut_couleur.genre', 'fut_couleur.velocite', 'fut.groupe', 'fut.note', 'fut_jeu.muet', 'fut_jeu.solo'],
};

/** Un son de la DS tel quel n'a pas de corps : sa place montre les quatre réglages de la DS. */
const DE_LA_DS: readonly IdReglage[] = ['fut.ds_accord', 'fut.ds_declin', 'fut.ds_timbre', 'fut.ds_volume'];

/** Les identifiants de cette rangée, dans l'ordre ; les places qui restent sont vides. */
export function places(rangee: Rangee, face: Face, r: Reglages): readonly IdReglage[] {
  if (face === 1) return DERRIERE[rangee];
  return rangee === 'corps' && telQuel(r) ? DE_LA_DS : DEVANT[rangee];
}

export const deCouche = (id: IdReglage): boolean => COUCHES.some((m) => id.startsWith(`${m}.`));

/** Pourquoi ce réglage ne s'entend pas sur ce fût ; null : il s'entend. */
export function muet(r: Reglages, id: IdReglage): 'couches' | 'telQuel' | 'eteinte' | 'velocite' | null {
  if (deCouche(id)) return telQuel(r) ? 'couches' : null;
  return couleurMuette(r, id);
}

/** Ce qu'il faut écrire avant de tourner ce réglage pour qu'il s'entende ; null : rien. */
export function avant(tranche: number, fut: number, r: Reglages, id: IdReglage): Operation | null {
  if (deCouche(id)) return telQuel(r) ? passerEnCouches(tranche, fut, r) : null;
  return donnerLaCouleur(tranche, fut, r, id);
}

/** La valeur montrée, quand ce n'est pas celle du projet (un son de la DS tel quel montre ses futures couches). */
export function valeurAutre(fut: number, r: Reglages, id: IdReglage): number | undefined {
  return deCouche(id) && telQuel(r) ? valeurMontree(fut, r, id) : undefined;
}

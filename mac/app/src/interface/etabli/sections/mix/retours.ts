// Les deux retours de MIX : l'écho et la réverbe où toutes les pistes envoient. Leur écran règle le premier effet de leur
// sorte dans leur chaîne. Un morceau d'avant peut n'en avoir aucun : l'app propose de le poser, comme sur le Mac
// (modes/tiroirs/mixage/VoletDuRetour.svelte).
import type { IdReglage } from '../../../../gen/registre';
import type { Adresse, Projet } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { echoDs } from '../../../etat/vues';
import { pageDeLEffet, type Page } from '../../../pupitre/pages';
import { busDe, mouille, placeLibre, premier } from '../../../modes/tiroirs/mixage/pieces/chaine';

export type Retour = 'echo' | 'reverbe';
export const TRANCHE_DU_RETOUR: Readonly<Record<Retour, number>> = { echo: 5, reverbe: 6 };

const effets = (p: Projet, r: Retour) => busDe(p, TRANCHE_DU_RETOUR[r])?.effets ?? [];
/** L'emplacement de son effet ; null : il ne l'a pas. */
export const rangDuRetour = (p: Projet, r: Retour): number | null => premier(effets(p, r), r)?.rang ?? null;

/** Ce qu'écrivent les quatre molettes de son dessin, dans l'ordre d'EFFETS_DESSINES (pupitre/effets.ts) ; un écho calé
 * au tempo se règle en doubles croches. */
export function molettesDuRetour(p: Projet, r: Retour): readonly Adresse[] {
  const rang = rangDuRetour(p, r);
  if (rang === null) return [];
  const a = (id: IdReglage): Adresse => ({ tranche: TRANCHE_DU_RETOUR[r], rang, id });
  if (r === 'reverbe') return [a('reverbe.lieu'), a('reverbe.taille'), a('reverbe.duree'), a('reverbe.melange')];
  const cale = atelier.valeur(a('echo.synchro')) !== 0;
  return [a(cale ? 'echo.temps_pas' : 'echo.temps'), a('echo.retour'), a('echo.derive'), a('echo.melange')];
}

/** Peut-on l'y poser ? */
export const sePose = (p: Projet, r: Retour): boolean =>
  rangDuRetour(p, r) === null && placeLibre(effets(p, r)) !== null;
export function poserLeRetour(r: Retour): void {
  const emplacement = placeLibre(effets(atelier.projet, r));
  if (emplacement === null) return;
  const tranche = TRANCHE_DU_RETOUR[r];
  // Un morceau venu de la DS garde le temps de son écho.
  const ds = r === 'echo' ? echoDs(atelier.projet) : null;
  const reglages = { ...(ds === null ? {} : { 'echo.temps_pas': ds.temps }), ...mouille(tranche, r) };
  atelier.faire({ op: 'poser_effet', tranche, emplacement, effet: { sorte: r, reglages } });
}

/** Son dessin ; sans son effet, celui de l'effet qu'on y poserait, tel qu'il est au départ. */
export const pageDuRetour = (p: Projet, r: Retour): Page | null =>
  pageDeLEffet(TRANCHE_DU_RETOUR[r], rangDuRetour(p, r) ?? 0, r);

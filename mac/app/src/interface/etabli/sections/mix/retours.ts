// Les deux retours de MIX : l'écho et la réverbe où toutes les pistes envoient. Leur écran règle le premier effet de leur
// sorte dans leur chaîne. Un morceau d'avant peut n'en avoir aucun : l'app propose de le poser, comme sur le Mac
// (modes/tiroirs/mixage/VoletDuRetour.svelte).
import type { Projet } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { echoDs } from '../../../etat/vues';
import { pageDeLEffet, type Page } from '../../../pupitre/pages';
import type { Molette } from '../../brique';
import { molettesDe } from '../../pieces/chaine/loi';
import { pageDeLaPlace } from '../../pieces/chaine/pages';
import { busDe, mouille, placeLibre, premier } from '../../../modes/tiroirs/mixage/pieces/chaine';

export type Retour = 'echo' | 'reverbe';
export const TRANCHE_DU_RETOUR: Readonly<Record<Retour, number>> = { echo: 5, reverbe: 6 };

const effets = (p: Projet, r: Retour) => busDe(p, TRANCHE_DU_RETOUR[r])?.effets ?? [];
/** L'emplacement de son effet ; null : il ne l'a pas. */
export const rangDuRetour = (p: Projet, r: Retour): number | null => premier(effets(p, r), r)?.rang ?? null;

/** Ce qu'écrivent les quatre molettes de son dessin : celles de cet effet dans toute chaîne (pieces/chaine/). */
export function molettesDuRetour(p: Projet, r: Retour): readonly Molette[] {
  const rang = rangDuRetour(p, r);
  return rang === null
    ? []
    : molettesDe(p, TRANCHE_DU_RETOUR[r], rang, (a, valeur, geste) => atelier.regler(a, valeur, geste));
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
export function pageDuRetour(p: Projet, r: Retour): Page | null {
  const [tranche, rang] = [TRANCHE_DU_RETOUR[r], rangDuRetour(p, r)];
  return rang === null ? pageDeLEffet(tranche, 0, r) : pageDeLaPlace(p, tranche, rang);
}

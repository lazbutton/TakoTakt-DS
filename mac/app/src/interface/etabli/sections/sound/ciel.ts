// La carte du ciel de PICK, sans écran : la place d'un son dans sa famille, telle que le dessin la compte. Une famille est
// une constellation, un son une étoile, dans l'ordre du nom ; au-delà de douze, le dessin tourne la page.
import { FAMILLES, FAMILLES_DE_LA_SORTE, sorteDe, type Famille, type Projet } from '../../../../modele';
import type { Entree } from '../../../ecrans/sonotheque/catalogue';
import { nomSansVariation, numeroDeVariation } from '../../../ecrans/sonotheque/charger';
import { sonotheque } from '../../../ecrans/sonotheque/sonotheque.svelte';
import { nomDuSon } from '../../../etat/vues';
import type { AuCiel } from '../../../pupitre/pages';

/** Les neuf constellations, dans l'ordre du dessin : toutes les familles, moins celle des kits. */
export const CONSTELLATIONS: readonly Famille[] = FAMILLES.filter((f) => f !== 'kits');
/** Autant d'étoiles que le dessin en montre à la fois. */
export const PAR_PAGE = 12;

/** Les sons d'une constellation, dans l'ordre où l'on passe de l'un à l'autre. */
export const sonsDe = (famille: string): readonly Entree[] =>
  sonotheque.entrees.filter((e) => e.son.famille === famille);

/** Le nom d'un son tel que l'établi l'écrit : « STAB DOUX 3 » pour sa troisième variation. */
export function nomCourt(p: Projet, tranche: number): string {
  const nom = nomDuSon(p, tranche);
  const n = numeroDeVariation(nom);
  return n === 0 ? nom : `${nomSansVariation(nom)} ${n}`;
}

/** Où est le son de cette piste. Celui que la sonothèque ne connaît pas est à la première étoile de la première famille
 * de sa sorte, sous son nom à lui. */
export function auCiel(p: Projet, tranche: number): AuCiel {
  const e = sonotheque.deLaPiste(p, tranche);
  const sorte = sorteDe(p, tranche) ?? 'accords';
  const connue = e !== null && CONSTELLATIONS.some((f) => f === e.son.famille) ? e : null;
  const famille = connue?.son.famille ?? FAMILLES_DE_LA_SORTE[sorte][0];
  const nom = nomDuSon(p, tranche);
  return {
    famille: Math.max(
      CONSTELLATIONS.findIndex((f) => f === famille),
      0,
    ),
    rang: Math.max(connue === null ? 0 : sonsDe(famille).indexOf(connue), 0),
    variation: numeroDeVariation(nom),
    nom: nomSansVariation(nom),
    sons: CONSTELLATIONS.map((f) => sonsDe(f).length),
  };
}

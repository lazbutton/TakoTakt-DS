// Les plugins d'un bras, sans écran : à quelle place va le bouton qu'on tourne dans la fenêtre d'un plugin, et ce que
// devient ce bras sur les autres appareils.
import {
  effetDe,
  estUneBoucle,
  idDeLaPlace,
  lesPistes,
  lisibleSurIPhone,
  LUE_PAR_L_IPHONE,
  PLACES_DE_PLUGIN,
  pluginsDuBras,
  sorteDe,
  valeurDe,
  type Projet,
} from '../../../../modele';
import { ecrireCible } from '../../../../modele';
import type { BoutonTouche } from '../../../etat/boutons';

/** Quelque chose mène cette place : un LFO, une macro, un pas. */
export function estMenee(p: Projet, tranche: number, rang: number, place: number): boolean {
  const piste = p.pistes[tranche];
  const cible = ecrireCible(idDeLaPlace(place), rang);
  if (piste === undefined) return false;
  return (
    piste.son.fils.some((f) => f?.cible === cible) ||
    [...piste.pas, ...piste.futs.flatMap((f) => f.frappes)].some((x) => x.verrous[cible] !== undefined)
  );
}

/**
 * La place que prend ce bouton. Une libre d'abord. Les huit prises : celle qu'on a touchée il y a le plus longtemps, parmi
 * celles que rien ne mène ; ce qu'elle tenait reste réglé où il est, dans le plugin. null : il y est déjà, ou toutes
 * servent. « touchees » : quand on a touché chaque place, 0 : jamais.
 */
export function placePour(
  p: Projet,
  tranche: number,
  rang: number,
  bouton: Pick<BoutonTouche, 'bouton'>,
  touchees: readonly number[],
): number | null {
  const tenus = effetDe(p, tranche, rang)?.plugin?.boutons ?? [];
  if (tenus.some((b) => b?.bouton === bouton.bouton)) return null;
  const places = Array.from({ length: PLACES_DE_PLUGIN }, (_, i) => i);
  const libre = places.find((i) => (tenus[i] ?? null) === null);
  if (libre !== undefined) return libre;
  const cedent = places.filter((i) => !estMenee(p, tranche, rang, i));
  return cedent.toSorted((a, b) => (touchees[a] ?? 0) - (touchees[b] ?? 0) || b - a)[0] ?? null;
}

// --- Ailleurs -----------------------------------------------------------------------------------------------

/** Un synthé ou un effet de ce bras est un plugin. */
export function aUnPlugin(p: Projet, tranche: number): boolean {
  const piste = p.pistes[tranche];
  return piste !== undefined && pluginsDuBras(piste).length > 0;
}

export type Devient = 'pasEncore' | 'imprime' | 'telQuel' | 'sansLui' | 'dehors' | 'sansEffets' | 'plusSimple';
/** Ce que l'iPhone et la DS entendront de ce bras. L'iPhone n'a pas les plugins : il joue l'imprimé, sinon
 * ses voix à lui ; mais un morceau que son app ne sait pas encore lire (« lue ») ne s'y ouvre pas du tout. La DS a cinq bras, un de chaque sorte, sans
 * aucun effet de l'app : la liste exacte de ce qui s'y perd viendra avec l'envoi (S643). */
export function ailleurs(
  p: Projet,
  tranche: number,
  lue = LUE_PAR_L_IPHONE,
): { readonly telephone: Devient; readonly ds: Devient } {
  const piste = p.pistes[tranche];
  const effets = piste?.effets.filter((e) => e !== null) ?? [];
  const synthe = piste?.synthe !== undefined;
  const premier = lesPistes(p).find(
    (x) => sorteDe(p, x.tranche) === sorteDe(p, tranche) && !estUneBoucle(p, x.tranche),
  );
  const telephone = !lisibleSurIPhone(p, lue)
    ? 'pasEncore'
    : !aUnPlugin(p, tranche)
      ? 'telQuel'
      : piste?.imprime === undefined
        ? 'sansLui'
        : 'imprime';
  const ds = (): Devient => {
    if (estUneBoucle(p, tranche) || premier?.tranche !== tranche) return 'dehors';
    if (valeurDe(p, { tranche, rang: 0, id: 'piste.cote' }) === 0) return 'telQuel';
    return synthe || effets.length > 0 ? 'sansEffets' : 'plusSimple';
  };
  return { telephone, ds: ds() };
}

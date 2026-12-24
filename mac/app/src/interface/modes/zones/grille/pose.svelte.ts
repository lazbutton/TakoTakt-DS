// Une valeur dérivée du projet, posée à l'écart. Tout ce qui lit une valeur dérivée se réveille dès que le projet
// change, même quand elle rend la même chose : une note réveillait ainsi mille six cents pads. Ici, elle n'est récrite
// que si elle dit autre chose, avant que la page se redessine ; ce qui la lit ne sait rien du reste.
//
//   const d = pose(() => ecriture.disposition);      d.v
//   const v = pose(() => ({ nom, muette }), memesChamps);     un objet neuf à chaque fois, le même s'il dit la même chose
//   const l = poseListe(() => rangees.map(…));       chaque élément qui dit la même chose reste le même objet
import { untrack } from 'svelte';

/** Les deux disent-ils la même chose, champ par champ ? */
export function memesChamps<T extends object>(a: T, b: T): boolean {
  const cles = Object.keys(a) as (keyof T)[];
  return cles.length === Object.keys(b).length && cles.every((k) => Object.is(a[k], b[k]));
}

/** Une liste, pour un {#each} : seuls les éléments qui disent autre chose sont neufs, et la liste ne l'est que si l'un
 * d'eux l'est. */
export function poseListe<T extends object>(
  lire: () => readonly T[],
  memes: (a: T, b: T) => boolean = memesChamps,
): { readonly v: readonly T[] } {
  let avant: readonly T[] = [];
  return pose((): readonly T[] => {
    const neuve = lire().map((x, i) => {
      const y = avant[i];
      return y !== undefined && memes(x, y) ? y : x;
    });
    if (neuve.length === avant.length && neuve.every((x, i) => x === avant[i])) return avant;
    return (avant = neuve);
  });
}

export function pose<T>(
  lire: () => T,
  memes: (a: T, b: T) => boolean = Object.is, // prettier-ignore
): { readonly v: T } {
  let v = $state.raw(untrack(lire));
  $effect.pre(() => {
    const neuve = lire();
    untrack(() => {
      if (!memes(neuve, v)) v = neuve;
    });
  });
  return {
    get v() {
      return v;
    },
  };
}

// Une valeur dérivée du projet, posée à l'écart. Tout ce qui lit une valeur dérivée se réveille dès que le projet
// change, même quand elle rend la même chose : une note réveillait ainsi mille six cents pads. Ici, elle n'est récrite
// que si elle dit autre chose, avant que la page se redessine ; ce qui la lit ne sait rien du reste.
//
//   const d = pose(() => ecriture.disposition);      d.v
import { untrack } from 'svelte';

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

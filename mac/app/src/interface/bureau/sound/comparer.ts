// HOLD TO COMPARE : le son du bras tel qu'on l'a pris, tant qu'on tient ; ACCEPT fait de celui-ci le nouvel « avant ». Rien
// ne s'en écrit au morceau : le son d'avant s'essaie (atelier.essayer), le bras baissé le temps du passage. Le repère est
// celui de l'iPhone (../../etabli/sections/sound/garde.svelte.ts).
import { avant } from '../../etabli/sections/sound/garde.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { SOUND as T } from '../../textes/bureau-sound';
import { bureau } from '../etat.svelte';
import type { Contexte } from '../page';
import { BLANC, bouton, CLAIR, couleurDuBras } from '../traits';

/** Fait entendre le son d'avant ; rend de quoi revenir. */
function tenir(): () => void {
  avant.comparer(true);
  return () => avant.comparer(false);
}

export function comparer(X: Contexte, _: number, h: number): void {
  const { piste } = atelier;
  if (!avant.compare && !avant.change(piste)) return;
  const teinte = couleurDuBras(bureau.place);
  bouton(X, 12, 0, 104, h, T.comparer, () => undefined, {
    a: 'g',
    n: CLAIR,
    la: avant.compare,
    teinte,
    z: 1.35,
    nom: 'comparer',
    tenir,
  });
  if (!avant.compare) bouton(X, 140, 0, 60, h, T.accepter, () => avant.noter(piste), { a: 'g', n: BLANC, z: 1.35 });
}

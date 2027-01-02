// Le niveau d'un bras, tel qu'il se dessine : vite rejoint, et qui retombe jusqu'au bout. En lecture il suit le moteur ; à
// l'arrêt, le temps que sonne ce qu'on joue à la main. Puis plus rien ne se redessine, et il ne reste pas en l'air.
import { battement } from '../../../etabli/battement.svelte';
import { vers } from '../../mouvement';
import { mouvements } from '../../mouvement/registre';
import type { Contexte } from '../../page';

const VEILLE = 'un bras sonne';
/** De quoi se refaire une fois après la dernière image du battement. */
const APRES = 0.4;
/** En secondes : ce que met le trait à rejoindre le niveau. */
const VITE = 0.05;

/** « cle » : qui le dessine ; deux zones n'ont pas le même âge. */
export function niveauDe(X: Contexte, cle: string, tranche: number): number {
  const lu = X.niveau(tranche);
  void X.age(VEILLE, APRES);
  const vif = X.joue || battement.vif;
  if (vif && !X.joue) mouvements.lancer(VEILLE, APRES);
  return Math.min(vers(X, `${cle} ${tranche}`, vif ? lu : 0, VITE), 1);
}

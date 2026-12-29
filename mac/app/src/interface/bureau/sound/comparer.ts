// HOLD TO COMPARE : le son du bras tel qu'on l'a pris, tant qu'on tient ; ACCEPT fait de celui-ci le nouvel « avant ». Rien
// ne s'en écrit au morceau : le son d'avant s'essaie (atelier.essayer), le bras baissé le temps du passage. Le repère est
// celui de l'iPhone (../../etabli/sections/sound/garde.svelte.ts).
import { untrack } from 'svelte';

import { aUnKit, estUneBoucle, lesPistes, sorteDe, type Projet } from '../../../modele';
import { operationCharger } from '../../ecrans/sonotheque/charger';
import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
import { avant } from '../../etabli/sections/sound/garde.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { SOUND as T } from '../../textes/bureau-sound';
import { bureau } from '../etat.svelte';
import type { Type } from '../gestes';
import type { Contexte } from '../page';
import { BLANC, bouton, CLAIR, couleurDuBras } from '../traits';

const typeDe = (p: Projet, tranche: number): Type | null => (estUneBoucle(p, tranche) ? 'boucle' : sorteDe(p, tranche));
/** Un bras qui change de type n'a plus de son d'avant : celui d'un instrument ne va pas à un kit, ni l'inverse. Suivi par
 * la fenêtre (Fenetre.svelte) : d'où que vienne le changement, une annulation comprise, le repère repart de là. */
export function suivreLesTypes(): void {
  const p = atelier.projet;
  for (const { tranche } of lesPistes(p)) {
    const la = avant.de(p, tranche);
    if (la !== null && typeDe(la, tranche) !== typeDe(p, tranche)) untrack(() => avant.noter(tranche, p));
  }
}

/** Chaque appui a son numéro : lâché, ou suivi d'un autre, il ne fait plus rien. */
let tour = 0;
/** Fait entendre le son d'avant ; rend de quoi revenir. « avant.comparer » de l'établi ne regarde pas si le bras a changé
 * pendant les 30 ms où il se baisse : ici, tout se juge au moment d'essayer. */
function tenir(): () => void {
  const [moi, tranche] = [++tour, atelier.piste];
  avant.compare = true;
  void atelier
    .enSourdine(tranche, () => {
      const p = atelier.projet;
      if (moi !== tour || atelier.piste !== tranche || p.pistes[tranche] === undefined) return;
      suivreLesTypes();
      const la = avant.de(p, tranche);
      if (la === null) return;
      const son = sonotheque.sonDeLaPiste(la, tranche);
      if (aUnKit(p, tranche) !== (son.futs !== null)) return;
      const origine = la.pistes[tranche]?.son.origine ?? '';
      atelier.essayer(operationCharger(p, tranche, origine, son, true).operation);
    })
    .then(() => {
      if (moi === tour && atelier.essai !== null) avant.entendre(tranche);
    });
  return () => {
    tour++;
    avant.compare = false;
    avant.rendre();
  };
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

// Le spectre du bras, avant ses effets et après eux. Le moteur le dit avant le fader, et se tait avec le bras.
import { estAllume } from '../../../etabli/pieces/chaine/loi';
import { atelier } from '../../../etat/atelier.svelte';
import { SOUND } from '../../../textes/bureau-sound';
import { VOIR as T } from '../../../textes/compose-voir';
import type { Contexte } from '../../page';
import { BLANC, CLAIR, FAIBLE, largeurMot, lib, trait, type Teinte } from '../../traits';
import { courbeDe, sonne } from '../courbe';
import { pris } from '../etapes';
import { montre, son } from '../etat.svelte';
import { TITRE, titre } from './communs';
import { axe } from './filtre';
import { regarder } from './regarder.svelte';

const Z = 1.35;
export function leSpectreSeul(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const { tranche, teinte } = son;
  regarder({ effets: tranche });
  const sol = axe(X, l, h);
  const haut = TITRE + 2;
  const s = atelier.regards.spectreDesEffets(tranche);
  if (s === null || !(sonne(s.apres) || sonne(s.avant)))
    return titre(X, l, T.spectre, X.joue ? '' : SOUND.lire, FAIBLE);
  const tracer = (bandes: readonly number[], n: number, sienne: Teinte | null, gras: number): void =>
    trait(E, courbeDe(bandes).map(([x, y]): [number, number] => [x * l, sol - 1 - y * (sol - haut)]), n, { teinte: sienne, gras }); // prettier-ignore
  const p = montre();
  // Sans effet qui joue, avant et après sont les mêmes.
  const avant = pris(p, tranche).some((i) => estAllume(p, tranche, i));
  titre(X, l, T.spectre, avant ? SOUND.apres : '', CLAIR);
  if (avant) {
    tracer(s.avant, 5, null, 0.7);
    lib(E, l - largeurMot(SOUND.apres, Z) - 8, 1, SOUND.avant, { n: FAIBLE, a: 'd', z: Z });
  }
  tracer(s.apres, BLANC, teinte, 1);
}

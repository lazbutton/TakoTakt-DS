// Ce qu'on voit du son, en bas de SOUND : l'onde après l'étape où l'on est ; au milieu, ce que cette étape en fait (un filtre sur
// son spectre, une enveloppe, les quatre LFO, sinon le spectre avant et après les effets) ; puis qui bouge quoi. Les vues sont
// celles de voir/ ; le spectre des effets est ici.
import { estAllume } from '../../etabli/pieces/chaine/loi';
import { atelier } from '../../etat/atelier.svelte';
import { SOUND as T } from '../../textes/bureau-sound';
import { VOIR } from '../../textes/compose-voir';
import type { Contexte } from '../page';
import { BLANC, CLAIR, FAIBLE, largeurMot, lib, trait, type Teinte } from '../traits';
import { courbeDe, sonne } from './courbe';
import { pris } from './etapes';
import { montre, son } from './etat.svelte';
import { lEnveloppe, leFiltre, lesLfo, lOnde, quiBougeQuoi } from './voir';
import { TITRE } from './voir/communs';
import { axe } from './voir/filtre';
import { regarder } from './voir/regarder.svelte';

/** L'air entre deux vues, et ce que prennent celles des bords. */
const ECART = 16;
const borne = (v: number, min: number, max: number): number => Math.min(Math.max(v, min), max);

export function leSpectre(X: Contexte, l: number, h: number): void {
  const { etape, bus } = son;
  const onde = borne(l * 0.22, 84, 170);
  // Rien ne mène un retour ni ALL : sa place va au spectre.
  const liste = bus === null ? borne(l * 0.27, 124, 190) : -ECART;
  const milieu = l - onde - liste - 2 * ECART;
  lOnde(X, onde, h, etape);
  X.dans(onde + ECART, 0, (Y) => {
    if (etape === 'filtre') leFiltre(Y, milieu, h);
    else if (etape === 'env') lEnveloppe(Y, milieu, h);
    else if (etape === 'lfo') lesLfo(Y, milieu, h);
    else avantApres(Y, milieu, h);
  });
  if (bus === null) X.dans(l - liste, 0, (Y) => quiBougeQuoi(Y, liste, h));
}

/** Le spectre du bras après ses effets, à sa teinte ; avant eux, plus sombre. Le moteur le dit avant le fader, et se tait avec le
 * bras. */
function avantApres(X: Contexte, l: number, h: number): void {
  const { E } = X;
  regarder({ effets: son.tranche });
  const sol = axe(X, l, h);
  const haut = TITRE + 2;
  const s = atelier.regards.spectreDesEffets(son.tranche);
  if (s === null || !(sonne(s.apres) || sonne(s.avant))) {
    if (!X.joue) lib(E, 0, 1, T.lire, { n: FAIBLE, z: 1.35 });
    return;
  }
  lib(E, 0, 1, VOIR.spectre, { n: CLAIR, z: 1.35 });
  const teinte = son.teinte;
  const tracer = (bandes: readonly number[], n: number, sienne: Teinte | null, gras: number): void =>
    trait(E, courbeDe(bandes).map(([x, y]): [number, number] => [x * l, sol - 1 - y * (sol - haut)]), n, { teinte: sienne, gras }); // prettier-ignore
  const p = montre();
  // Sans effet qui joue, avant et après sont les mêmes.
  const avant = pris(p, son.tranche).some((i) => estAllume(p, son.tranche, i));
  if (avant) {
    tracer(s.avant, 5, null, 0.7);
    lib(E, l - largeurMot(T.apres, 1.35) - 8, 1, T.avant, { n: FAIBLE, a: 'd', z: 1.35 });
  }
  tracer(s.apres, BLANC, teinte, 1);
  lib(E, l, 1, T.apres, { n: CLAIR, a: 'd', z: 1.35 });
}

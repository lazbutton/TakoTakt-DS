// Ce qu'on entend du bras : son spectre après ses effets, à sa teinte ; avant eux, plus sombre. Le moteur le dit tant que
// SOUND est là (etat.svelte.ts), avant le fader ; il se tait quand le bras se tait.
import { estAllume } from '../../etabli/pieces/chaine/loi';
import { atelier } from '../../etat/atelier.svelte';
import { SOUND as T } from '../../textes/bureau-sound';
import { bureau } from '../etat.svelte';
import type { Contexte } from '../page';
import { BLANC, CLAIR, couleurDuBras, ETEINT, FAIBLE, largeurMot, lib, trait, type Teinte } from '../traits';
import { courbeDe, placeDuHertz, sonne } from './courbe';
import { pris } from './etapes';
import { montre } from './etat.svelte';

const PIED = 12;
const REPERES = [
  [100, '100'],
  [1000, '1K'],
  [10000, '10K'],
] as const;

export function leSpectre(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const sol = h - PIED;
  for (const [hz, dit] of REPERES) {
    const u = l * placeDuHertz(hz);
    trait(E, [[u, 0], [u, sol]], 2, { gras: 0.5 }); // prettier-ignore
    lib(E, u + 4, sol + 4, dit, { n: FAIBLE, z: 1.2 });
  }
  trait(E, [[0, sol], [l, sol]], ETEINT, { gras: 0.6 }); // prettier-ignore
  const s = atelier.regards.spectreDesEffets(atelier.piste);
  if (s === null || !(sonne(s.apres) || sonne(s.avant))) {
    if (X.joue) return;
    const w = largeurMot(T.lire, 1.35) + 16;
    E.vider((l - w) / 2, h / 2 - 12, w, 16);
    lib(E, l / 2, h / 2 - 8, T.lire, { n: FAIBLE, a: 'c', z: 1.35 });
    return;
  }
  const teinte = couleurDuBras(bureau.place);
  const tracer = (bandes: readonly number[], n: number, sienne: Teinte | null, gras: number): void =>
    trait(E, courbeDe(bandes).map(([x, y]): [number, number] => [x * l, sol - 1 - y * (sol - 4)]), n, { teinte: sienne, gras }); // prettier-ignore
  const p = montre();
  // Sans effet qui joue, avant et après sont les mêmes.
  const avant = pris(p, atelier.piste).some((i) => estAllume(p, atelier.piste, i));
  if (avant) {
    tracer(s.avant, 5, null, 0.7);
    lib(E, l, 1, T.avant, { n: FAIBLE, a: 'd', z: 1.25 });
  }
  tracer(s.apres, BLANC, teinte, 1.05);
  lib(E, l - (avant ? largeurMot(T.avant, 1.25) + 10 : 0), 1, T.apres, { n: CLAIR, a: 'd', z: 1.25, teinte });
}

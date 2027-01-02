// La petite carte de la phrase, seulement quand on a grossi : toutes ses notes, allumées là où l'on est. La tirer, ou la
// cliquer, y mène ; deux clics, ou SHOW ALL, remontrent tout.
import { REPERES as T } from '../../../textes/compose-grille';
import type { Contexte } from '../../page';
import { BLANC, bouton, ETEINT, MOT, trait, type Teinte } from '../../traits';
import { ligneDe, type Note, type Vue } from '../loi';
import { zoom } from '../zoom.svelte';
import { filets } from './encre';
import { CARTE, TOUT } from './place';

export function laCarte(
  X: Contexte,
  x0: number,
  h: number,
  v: Vue,
  toutes: readonly Note[],
  teinte: Teinte | null,
): void {
  const { E } = X;
  const f = zoom.fenetre(v.tranche, v.n);
  const w = CARTE / v.n;
  const ys = toutes.map((x) => (v.sorte === 'note' || v.sorte === 'degre' ? ligneDe(v, 0, x.hauteur) : -x.velocite));
  const [haut, bas] = [Math.min(...ys), Math.max(...ys)];
  const dedans: [number, number, number][] = [];
  const dehors: [number, number, number][] = [];
  for (const [i, x] of toutes.entries()) {
    const y = 4 + (bas === haut ? 0.5 : ((ys[i] ?? 0) - haut) / (bas - haut)) * (h - 11);
    const la = x.k + x.duree > f.de && x.k < f.de + f.large;
    (la ? dedans : dehors).push([x0 + x.k * w, x0 + Math.max((x.k + x.duree) * w - 0.5, x.k * w + 0.8), y]);
  }
  filets(E, dehors, ETEINT, 1);
  filets(E, dedans, BLANC, 1);
  trait(E, [[x0, h - 3], [x0 + CARTE, h - 3]], ETEINT, { gras: 0.6 }); // prettier-ignore
  trait(E, [[x0 + f.de * w, h - 3], [x0 + (f.de + f.large) * w, h - 3]], BLANC, { gras: 1.4, teinte }); // prettier-ignore
  X.cible(x0, 0, CARTE, h, {
    nom: 'carte de la phrase',
    curseur: 'ew-resize',
    faire: (g) => zoom.montrer(v.tranche, v.n, { ...f, de: (g.x - x0) / w - f.large / 2 }),
    double: () => zoom.toutMontrer(v.tranche, v.n),
    valeur: () => zoom.fenetre(v.tranche, v.n).de,
    glisser: (_, de, g) => zoom.montrer(v.tranche, v.n, { ...f, de: de + g.dx / w }),
  });
  bouton(X, x0 + CARTE + 2, 0, TOUT, h, T.tout, () => zoom.toutMontrer(v.tranche, v.n), {
    nom: 'toute la phrase',
    z: 1.25,
    n: MOT + 2,
  });
}

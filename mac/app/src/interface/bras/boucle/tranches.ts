// Une boucle, sous les doigts : ses huit tranches et leur onde, dans l'ordre où on l'a attrapée. Un doigt en joue une ; en
// glissant, la suivante. L'onde est celle que rend le moteur : à l'envers ou plus haute, elle se voit ainsi.
import { atelier } from '../../etat/atelier.svelte';
import type { Contexte } from '../page';
import { ici } from '../pas/ici.svelte';
import { rec } from '../rec/rec.svelte';
import type { Teinte } from '../toile';
import { BLANC, CLAIR, FAIBLE, MOT, sous, trait } from '../traits';
import { laForme, quiPasse } from './cases';
import { CASES } from './loi';

const [MARGE, L] = [4, 31];

/** L'onde d'une tranche, son milieu à la hauteur m. */
export function onde(
  X: Contexte,
  forme: readonly number[],
  x: number,
  l: number,
  m: number,
  haut: number,
  n: number,
  teinte: Teinte | null,
): void {
  // prettier-ignore
  const e = l / forme.length;
  for (const [i, v] of forme.entries()) {
    const [cx, h] = [x + (i + 0.5) * e, Math.max(0.6, v * haut)];
    trait(X.E, [[cx, m - h], [cx, m + h]], n, { teinte, gras: 0.8 }); // prettier-ignore
  }
}

export function lesTranches(X: Contexte, y: number, h: number, tranche: number, teinte: Teinte): void {
  const { E } = X;
  const p = atelier.projet;
  const formes = laForme(p, tranche);
  const passe = X.joue ? quiPasse(p, tranche, X.pasEntier) : null;
  const [m, haut] = [y + h / 2 - 2, h / 2 - 6];
  for (let f = 0; f < CASES; f++) {
    const x = MARGE + f * L;
    const on = atelier.jeu.futs.includes(f) || passe?.fut === f;
    onde(X, formes[f] ?? [], x + 2.5, L - 5, m, haut, on ? BLANC : f % 2 === 0 ? CLAIR : MOT, on ? teinte : null);
    if (f > 0) trait(E, [[x, y + 3], [x, y + h - 5]], FAIBLE, { gras: 0.6 }); // prettier-ignore
    if (ici.fut === f) sous(E, x + 5, x + L - 5, y + h - 2, { n: BLANC, teinte });
    X.cible(x, y, L, h, {
      nom: `jouer la tranche ${f + 1}`,
      tenir: (force) => {
        rec.partir(tranche, f);
        atelier.jeu.frapper(tranche, f, force);
        return () => atelier.jeu.lever(f);
      },
    });
  }
}

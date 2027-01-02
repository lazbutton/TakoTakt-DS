// Ce qu'on voit du son, en bas de SOUND : l'onde après l'étape où l'on est ; au milieu, ce que cette étape en fait (un filtre sur
// son spectre, une enveloppe, les quatre LFO, sinon le spectre de chaque côté des effets) ; puis qui bouge quoi. Tout est dans
// voir/ ; ici, qui va où.
import type { Contexte } from '../page';
import { son } from './etat.svelte';
import { lEnveloppe, leFiltre, lesLfo, leSpectreSeul, lOnde, quiBougeQuoi } from './voir';

/** L'air entre deux vues. */
const ECART = 16;
const borne = (v: number, min: number, max: number): number => Math.min(Math.max(v, min), max);

export function leSpectre(X: Contexte, l: number, h: number): void {
  const { etape, page, bus } = son;
  const onde = borne(l * 0.22, 84, 170);
  // Rien ne mène un retour ni ALL : sa place va au spectre.
  const liste = bus === null ? borne(l * 0.27, 124, 190) : -ECART;
  const milieu = l - onde - liste - 2 * ECART;
  lOnde(X, onde, h, etape);
  X.dans(onde + ECART, 0, (Y) => {
    if (etape === 'filtre') leFiltre(Y, milieu, h, page === 1 ? 2 : 1);
    else if (etape === 'env') lEnveloppe(Y, milieu, h);
    else if (etape === 'lfo') lesLfo(Y, milieu, h);
    else leSpectreSeul(Y, milieu, h);
  });
  if (bus === null) X.dans(l - liste, 0, (Y) => quiBougeQuoi(Y, liste, h));
}

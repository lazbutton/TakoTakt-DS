// Ce qu'on voit du son du bras, sous ses réglages : l'onde, le filtre sur son spectre, et ce qui sort de tout le morceau. Les vues
// sont celles de SOUND (../../sound/voir/), en petit ; elles demandent elles-mêmes au moteur ce qu'elles montrent.
import { aUnKit } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { etapesDe } from '../../sound/etapes';
import { leFiltre, laSortie, leSpectreSeul, lOnde } from '../../sound/voir';
import type { Zone } from '../../page';
import type { Piece } from '../piece';

/** Le retrait des réglages du panneau au-dessus, l'air entre deux vues, et la barre du bas. */
const [MARGE, ECART, SORTIE] = [12, 10, 26] as const;
/** La part de l'onde. */
const ONDE = 0.36;

const filtre: Zone['dessiner'] = (X, l, h) => {
  const t = atelier.piste;
  if (!aUnKit(atelier.projet, t) && etapesDe(atelier.projet, t).includes('filtre')) leFiltre(X, l, h);
  else leSpectreSeul(X, l, h);
};

export const piece: Piece = {
  zones({ mesures: b }) {
    const [x, l] = [b.x + MARGE, b.l - 2 * MARGE];
    const reste = b.h - SORTIE - 2 * ECART;
    const onde = Math.round(reste * ONDE);
    const zone = (nom: string, y: number, h: number, dessiner: Zone['dessiner']): Zone => ({
      nom: `mesures, ${nom}`,
      x,
      y,
      l,
      h,
      air: [3, 0, 3, 0],
      dessiner,
    });
    return [
      zone('onde', b.y, onde, (X, large, h) => lOnde(X, large, h)),
      zone('filtre', b.y + onde + ECART, reste - onde, filtre),
      zone('sortie', b.y + b.h - SORTIE, SORTIE, laSortie),
    ];
  },
};

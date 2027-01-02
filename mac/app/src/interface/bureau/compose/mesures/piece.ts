// Ce qu'on voit du son du bras, sous ses réglages : l'onde, le filtre sur son spectre, et ce qui sort de tout le morceau. Les vues
// sont celles de SOUND (../../sound/voir/), en petit ; elles demandent elles-mêmes au moteur ce qu'elles montrent.
import { aUnKit } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { etapesDe } from '../../sound/etapes';
import { leFiltre, laSortie, leSpectreSeul, lOnde } from '../../sound/voir';
import type { Boite, Zone } from '../../page';
import type { Piece } from '../piece';

/** Le retrait des réglages du panneau au-dessus, l'air entre deux vues, et la barre du bas. */
const [MARGE, ECART, SORTIE] = [12, 10, 26] as const;
/** La part de l'onde ; sous cette hauteur, elle se met à côté du filtre, et non au-dessus. */
const [ONDE, DEBOUT] = [0.36, 130] as const;

const filtre: Zone['dessiner'] = (X, l, h) => {
  const t = atelier.piste;
  if (!aUnKit(atelier.projet, t) && etapesDe(atelier.projet, t).includes('filtre')) leFiltre(X, l, h);
  else leSpectreSeul(X, l, h);
};

export const piece: Piece = {
  zones({ mesures: b, son }) {
    // Tout le son est ouvert : il a les siennes, en grand, et sa pièce prend la place.
    if (son !== null) return [];
    const [x, l] = [b.x + MARGE, b.l - 2 * MARGE];
    const zone = (nom: string, c: Boite, dessiner: Zone['dessiner']): Zone => ({
      nom: `mesures, ${nom}`,
      ...c,
      air: [3, 0, 3, 0],
      dessiner,
    });
    const reste = b.h - SORTIE - ECART;
    const debout = reste >= DEBOUT;
    const part = Math.round((debout ? reste : l) * ONDE);
    const [onde, sien]: readonly [Boite, Boite] = debout
      ? [{ x, y: b.y, l, h: part }, { x, y: b.y + part + ECART, l, h: reste - part - ECART }] // prettier-ignore
      : [{ x, y: b.y, l: part, h: reste }, { x: x + part + ECART, y: b.y, l: l - part - ECART, h: reste }]; // prettier-ignore
    return [
      zone('onde', onde, (X, large, h) => lOnde(X, large, h)),
      zone('filtre', sien, filtre),
      zone('sortie', { x, y: b.y + b.h - SORTIE, l, h: SORTIE }, laSortie),
    ];
  },
};

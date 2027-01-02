// Ce qu'on écrit d'un kit, dans la boîte qu'on lui donne : ses fûts, leurs pas, et sous eux ce qui le charge et l'allège.
// COMPO et COMPOSE la posent ; les réglages du pas sont à part.
import type { Boite, Zone } from '../page';
import { ENERGIE, energie } from './energie';
import { NOMS } from './grille';
import { grilleDuKit, lesFuts } from './kit';

export function zonesDuKit(b: Boite): readonly Zone[] {
  const ye = b.y + b.h - ENERGIE;
  const h = ye - 2 - b.y;
  return [
    { ...b, nom: 'les fûts', l: NOMS, h, air: [4, 0, 0, 0], dessiner: lesFuts },
    { ...b, nom: 'la grille', x: b.x + NOMS, l: b.l - NOMS, h, air: [0, 1, 2, 1], dessiner: grilleDuKit },
    { ...b, nom: 'l’énergie', y: ye, h: ENERGIE, air: [6, 1, 4, 2], dessiner: energie },
  ];
}

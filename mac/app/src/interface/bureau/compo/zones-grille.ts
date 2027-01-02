// Ce qu'on écrit d'un bras qui n'est pas un kit, dans la boîte qu'on lui donne : les noms et la grille d'une mélodie ou d'une
// basse, la bande des accords, d'un arpège et d'une boucle. COMPO et COMPOSE la posent ; les réglages du pas sont à part.
import type { Boite, Zone } from '../page';
import { bande } from './bande';
import { ecriture } from './etat.svelte';
import { grille, hauteurs, NOMS } from './grille';

export function zonesDeLaGrille(b: Boite): readonly Zone[] {
  const enLignes = ecriture.sorte === 'note' || ecriture.sorte === 'degre';
  if (!enLignes) return [{ ...b, nom: 'la bande', air: [1, 1, 2, 1], dessiner: bande }];
  return [
    { ...b, nom: 'les hauteurs', l: NOMS, air: [4, 0, 0, 0], dessiner: hauteurs },
    { ...b, nom: 'la grille', x: b.x + NOMS, l: b.l - NOMS, air: [0, 1, 2, 1], dessiner: grille },
  ];
}

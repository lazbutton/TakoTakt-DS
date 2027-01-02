// La banque de sons du bras choisi, à la place d'un lieu : le nom du son, à droite, l'ouvre. Dans COMPOSE, elle est une bande
// (../../compose/banque/), et il ne reste ici que FILES et REC SAMPLE. Ses touches : ../../banque/touches.ts.
import { atelier } from '../../../etat/atelier.svelte';
import { BANQUE, banque } from '../../banque/etat.svelte';
import { lesFichiers } from '../../banque/fichiers';
import { lesKits } from '../../banque/kits';
import { lesSons } from '../../banque/sons';
import { toucheDeLaBanque } from '../../banque/touches';
import type { Lieu } from '../../page';
import type { Boite } from '../../place';

/** Où sont les noms : les flèches montent et descendent d'une rangée. */
let noms: Boite | null = null;

export const feuille: Lieu = {
  besoins: () => ({ bras: true, droite: true, bas: 0 }),
  droite: () => (banque.desFichiers ? 'fichiers' : atelier.kit ? 'son' : BANQUE),
  zones(b) {
    if (banque.desFichiers) {
      const l = lesFichiers(b, atelier.kit);
      noms = l.find((z) => z.nom === 'banque, les fichiers') ?? null;
      return l;
    }
    if (atelier.kit) return lesKits(b);
    const l = lesSons(b);
    noms = l.at(-1) ?? null;
    return l;
  },
  touche: (e) => toucheDeLaBanque(e, noms),
};

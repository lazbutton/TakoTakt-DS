// IDEA : ce que la pieuvre propose pour la variation qu'on regarde. On l'entend sans qu'elle soit écrite (enAttente,
// etabli/sections/compose/attente.svelte.ts) : la ligne montre AGAIN, KEEP, BACK, la page la dessine en pointillé. Ce qu'elle
// propose : idee-loi.ts. Changer de bras, d'onglet, de variation, ouvrir une feuille la rend (veille.svelte.ts).
import type { Operation } from '../../modele';
import { atelier } from '../etat/atelier.svelte';
import { enAttente } from '../etabli/sections/compose/attente.svelte';
import { uneIdee } from './idee-loi';
import { ici } from './pas/ici.svelte';
import { veille } from './veille.svelte';

/** Une graine à chaque demande : AGAIN en prend une autre. */
let graine = Date.now() % 100_000;
/** Une graine peut ne rien changer : on en essaie quelques-unes. */
const ESSAIS = 12;

export const idee = {
  /** A-t-elle quelque chose à proposer pour cette piste ? */
  possible: (tranche: number): boolean => atelier.projet.pistes[tranche] !== undefined,
  /** Le fait entendre, ou une autre idée à la place de la précédente : toujours tirée de ce qui est écrit. */
  demander(tranche: number): void {
    const variation = ici.variationDe(tranche);
    for (let i = 0; i < ESSAIS; i++) {
      const x = uneIdee(atelier.projet, tranche, variation, ++graine);
      if (x === null) continue;
      poser(tranche, x.operation, variation);
      return;
    }
  },
  /** On retouche ce qu'elle propose : c'est toujours sa proposition, et rien n'est écrit. */
  retoucher: (tranche: number, operation: Operation): void => poser(tranche, operation, ici.variationDe(tranche)),
};
function poser(tranche: number, operation: Operation, variation: number): void {
  veille.garder({ operation, variation });
  enAttente.entendre({ tranche, operation });
}

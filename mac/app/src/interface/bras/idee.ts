// IDEA : ce que la pieuvre propose pour la variation qu'on regarde. On l'entend sans qu'elle soit écrite (enAttente,
// etabli/sections/compose/attente.svelte.ts) : la ligne montre AGAIN, KEEP, BACK, la page la dessine en pointillé. Ce qu'elle
// propose : idee-loi.ts. Changer de bras, d'onglet, de variation, ouvrir une feuille la rend (veille.svelte.ts).
//
// Sur un kit, ou un bras qui joue ses notes, la barre tourne entre cette idée et les motifs prêts (modele/motifs.ts) : ‹ ›.
import { motifsPour, poserLeMotif, type Operation } from '../../modele';
import { atelier } from '../etat/atelier.svelte';
import { enAttente } from '../etabli/sections/compose/attente.svelte';
import { autourDe, uneAutreIdee } from './idee-loi';
import { ici } from './pas/ici.svelte';
import { veille } from './veille.svelte';

/** Une graine à chaque demande : AGAIN en prend une autre. */
let graine = Date.now() % 100_000;

/** Ce que montre la barre pour la proposition qu'on entend : « rang » d'un motif, -1 l'idée tirée au sort. */
let notre: { readonly operation: Operation; readonly rang: number } | null = null;

export const idee = {
  /** A-t-elle quelque chose à proposer pour cette piste ? */
  possible: (tranche: number): boolean => atelier.projet.pistes[tranche] !== undefined,
  /** La place de la barre ; null : la proposition qu'on entend n'est pas la sienne. */
  place(tranche: number): number | null {
    const la = enAttente.ici;
    return notre !== null && la?.tranche === tranche && la.operation === notre.operation ? notre.rang : null;
  },
  /** Le fait entendre, ou une autre idée à la place de la précédente : toujours tirée de ce qui est écrit. Sans rien à
   * tirer au sort, le premier motif. */
  demander(tranche: number): void {
    if (!auSort(tranche) && motifsPour(atelier.projet, tranche).length > 0) unMotif(tranche, 0);
  },
  /** La flèche : la place d'à côté. */
  tourner(tranche: number, sens: 1 | -1): void {
    const motifs = motifsPour(atelier.projet, tranche).length;
    const rang = autourDe(idee.place(tranche) ?? -1, sens, motifs);
    if (rang >= 0) unMotif(tranche, rang);
    else if (!auSort(tranche)) unMotif(tranche, autourDe(rang, sens, motifs));
  },
  /** On retouche ce qu'elle propose : c'est toujours sa proposition, et rien n'est écrit. */
  retoucher: (tranche: number, operation: Operation): void =>
    poser(tranche, operation, ici.variationDe(tranche), idee.place(tranche) ?? -1),
};
/** Une idée tirée au sort ; faux : rien à proposer. */
function auSort(tranche: number): boolean {
  const variation = ici.variationDe(tranche);
  const la = enAttente.ici;
  const deja = la?.tranche === tranche ? la.operation : null;
  const x = uneAutreIdee(atelier.projet, tranche, variation, deja, () => ++graine);
  if (x !== null) poser(tranche, x.operation, variation, -1);
  return x !== null;
}
function unMotif(tranche: number, rang: number): void {
  const variation = ici.variationDe(tranche);
  poser(tranche, poserLeMotif(atelier.projet, tranche, variation, rang), variation, rang);
}
function poser(tranche: number, operation: Operation, variation: number, rang: number): void {
  notre = { operation, rang };
  veille.garder({ operation, variation });
  enAttente.entendre({ tranche, operation });
}

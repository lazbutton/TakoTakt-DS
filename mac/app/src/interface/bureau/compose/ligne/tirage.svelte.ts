// VARY et le dé : ce que l'app propose pour la section qu'on regarde. On l'entend, la grille le montre en pointillé, et rien
// n'est écrit : KEEP l'écrit, d'un seul « défaire » ; ANOTHER en tire une autre ; BACK le rend. Aller ailleurs le rend aussi.
//
//   tirage.demander('vary')     ou 'rythme', 'accords', 'effets', 'section' ; redemandé, une autre
//   tirage.tient                ce qui attend KEEP ; null : rien
//
// Cela attend où attend IDEA (enAttente) : l'app n'essaie qu'une chose à la fois. Ce que KEEP écrit est « etapes », dans l'ordre,
// sous un même numéro : la copie du motif, sa lettre, puis les notes. Jamais un ensemble : le moteur apprendrait la lettre avant
// ses pas.
import { untrack } from 'svelte';

import { caseDuBras, ceQuiSEfface, lesPistes, oreille, type Operation } from '../../../../modele';
import { nouveauGeste } from '../../../composants/gestes';
import { enAttente } from '../../../etabli/sections/compose/attente.svelte';
import { atelier } from '../../../etat/atelier.svelte';
import { LIGNE as T } from '../../../textes/compose-ligne';
import { bureau } from '../../etat.svelte';
import { idee } from '../../harmonie/idee.svelte';
import { lancer, tracer } from '../../mouvement';
import { avis } from '../editeur/avis.svelte';
import { compose } from '../etat.svelte';
import { dit } from './dit.svelte';

export type SorteDeTirage = 'vary' | oreille.SorteDeDe;
export interface Tirage {
  readonly sorte: SorteDeTirage;
  readonly section: number;
  readonly tranche: number;
  readonly graine: number;
  readonly operation: Operation;
  readonly etapes: readonly Operation[];
  readonly avec: readonly number[];
}

/** Bien des graines se redisent : on en essaie autant avant de redonner la même. */
const ESSAIS = 24;
/** Ce que roule le dé, en secondes ; la ligne en change la face. */
export const ROULE = 0.42;
let graine = Date.now() % 100_000;

class LeTirage {
  private x = $state.raw<Tirage | null>(null);

  readonly tient = $derived.by((): Tirage | null =>
    this.x !== null && enAttente.la && enAttente.ici?.operation === this.x.operation ? this.x : null,
  );

  demander(sorte: SorteDeTirage): void {
    const deja = this.tient?.sorte === sorte ? JSON.stringify(this.tient.operation) : null;
    const [p, section, tranche] = [atelier.projet, compose.section, atelier.piste];
    let x: Omit<Tirage, 'sorte' | 'section' | 'tranche' | 'graine'> | null = null;
    for (let i = 0; i < ESSAIS; i++) {
      graine++;
      x =
        sorte === 'vary'
          ? oreille.varierDans(p, section, tranche, graine)
          : oreille.jeter(p, sorte, { section, tranche, graine });
      if (x === null || JSON.stringify(x.operation) !== deja) break;
    }
    if (x === null) {
      const duBras = sorte === 'vary' || sorte === 'rythme';
      return dit.dire(duBras && caseDuBras(p, section, tranche)?.joue !== true ? T.muet : T.rien);
    }
    dit.dire(null);
    const { operation, etapes, avec } = x;
    const neuf: Tirage = { sorte, section, tranche, graine, operation, etapes, avec };
    if (sorte !== 'vary') lancer('dé', ROULE);
    this.enDouceur(sorte, tranche, () => {
      // (Le temps d'une sourdine, on a pu aller ailleurs.)
      if (atelier.projet !== p || compose.section !== section || atelier.piste !== tranche) return;
      idee.revenir();
      this.x = neuf;
      enAttente.entendre({ tranche, operation });
      tracer('section', DERNIER);
    });
  }
  autre(): void {
    if (this.tient !== null) this.demander(this.tient.sorte);
  }
  garder(): void {
    const la = this.tient;
    if (la === null) return;
    this.x = null;
    const numero = nouveauGeste();
    this.enDouceur(la.sorte, la.tranche, () => {
      const avant = atelier.projet;
      for (const o of la.etapes) atelier.faire(o, numero);
      // Le dé d'une section écrit dans plusieurs bras : tous ceux dont un motif attendait, et les lettres du sien.
      const efface = lesPistes(avant).map((x) => ({
        ...ceQuiSEfface(avant, atelier.projet, x.tranche, la.section),
        tranche: x.tranche,
      }));
      avis.efface(la.section, la.tranche, numero, {
        recouvre: efface.find((x) => x.tranche === la.tranche)?.recouvre ?? [],
        attendaient: [...new Set(efface.flatMap((x) => x.attendaient))].sort((a, b) => a - b),
      });
    });
  }
  revenir(): void {
    const la = this.tient;
    this.x = null;
    if (la !== null) this.enDouceur(la.sorte, la.tranche, () => enAttente.revenir());
  }

  /** D'autres effets sous une note tenue lâchent une bouffée d'aigus : le bras se tait le temps de les changer. */
  private enDouceur(sorte: SorteDeTirage, tranche: number, faire: () => void): void {
    if (sorte === 'effets' && atelier.joue) void atelier.enSourdine(tranche, faire);
    else faire();
  }
  /** Il attend encore, et l'on regarde ailleurs. */
  get perdu(): boolean {
    const la = this.tient;
    if (la === null) return false;
    return bureau.lieu !== 'compose' || bureau.feuille !== null || compose.section !== la.section;
  }
}
/** Le dernier pas d'une mesure : ce qu'on vient de tirer se trace de gauche à droite. */
const DERNIER = 15;
export const tirage = new LeTirage();

$effect.root(() => {
  $effect(() => {
    if (tirage.perdu) untrack(() => tirage.revenir());
  });
});

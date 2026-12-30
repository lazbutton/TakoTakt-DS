// Quelles lignes d'une mélodie on voit. Elles ne bougent jamais sous le doigt : elles se choisissent en arrivant sur une
// piste, une variation, une idée, d'après ses notes et au plus près de ce qu'on voyait ; ensuite, seul un doigt sur leurs
// noms les fait défiler.
import type { Operation } from '../../../modele';
import type { Gamme } from '../../ecrans/morceau/gamme';
import { borner, bornerLesTranches, cadrer, cadrerLesTranches } from './loi';

class Fenetre {
  /** Par tranche, la ligne du haut. Hors de Svelte : la page la pose en se dessinant. */
  private hauts: Record<number, number | undefined> = {};
  private cle = '';
  private proposee: Operation | null = null;
  /** On a défilé : la page se redessine. */
  private tour = $state(0);

  /** La ligne du haut pour ces notes. « ou » : ce qui fait qu'on regarde autre chose. */
  pour(
    ou: string,
    tranche: number,
    proposee: Operation | null,
    gamme: Gamme,
    notes: () => readonly number[],
    tranches = 0,
  ): number {
    void this.tour;
    const cle = `${ou} ${tranche} ${gamme.tonique} ${gamme.mode} ${tranches}`;
    const avant = this.hauts[tranche] ?? null;
    if (avant !== null && cle === this.cle && proposee === this.proposee) return avant;
    // La retouche d'une proposition n'en est pas une autre.
    const meme = cle === this.cle && proposee !== null && this.proposee !== null && this.retouche;
    this.retouche = false;
    [this.cle, this.proposee] = [cle, proposee];
    const haut =
      meme && avant !== null
        ? avant
        : tranches > 0
          ? cadrerLesTranches(tranches, notes(), avant)
          : cadrer(gamme, notes(), avant);
    this.hauts[tranche] = haut;
    return haut;
  }
  private retouche = false;
  /** Ce qui vient n'est qu'une retouche de ce qu'on propose. */
  tenir(): void {
    this.retouche = true;
  }
  defiler(tranche: number, gamme: Gamme, haut: number, tranches = 0): void {
    const vers = tranches > 0 ? bornerLesTranches(tranches, haut) : borner(gamme, haut);
    if (vers === this.hauts[tranche]) return;
    this.hauts[tranche] = vers;
    this.tour++;
  }
}
export const fenetre = new Fenetre();

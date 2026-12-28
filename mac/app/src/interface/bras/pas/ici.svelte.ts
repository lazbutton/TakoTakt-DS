// Ce que STEPS regarde : la variation, le pas choisi, le pas qu'on tient. Rien du morceau, rien qui se garde avec lui. Les
// pas et la grille lisent et changent le même : passer d'un type à l'autre reste au même endroit.
//
//   ici.variation         celle qu'on montre, de 0 à 3 ; tant qu'on n'en a touché aucune, celle qui joue
//   ici.montrer(v)        en montre une autre, sans rien lancer (lancer : ligne.ts)
//   ici.pas               le pas choisi dans cette mesure, de 0 à 15
//   ici.ecrit             le même parmi les 64 de la piste : ce que prend une opération (pas.rang)
//   ici.rang              son rang pour une adresse : pour un kit, celui de la frappe du fût choisi (futs.choisi)
//   ici.fut               le fût de cette frappe : futs.choisi ; d'une boucle, la tranche que joue la case choisie
//   ici.tenu              le pas écrit qu'on tient du doigt ; null : aucun
import { NOMBRES } from '../../../gen/registre';
import { estUneBoucle, PAS_PAR_VARIATION, pasEcrit } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { futs } from '../../etat/futs.svelte';
import { lesCases, ouEst } from '../boucle/loi';
import { jouee } from './jouee';

class Ici {
  /** Par tranche, celle qu'on a touchée ; « de » : le morceau où c'était. */
  private montrees = $state.raw<{ readonly de: string; readonly v: Readonly<Record<number, number>> }>({
    de: '',
    v: {},
  });
  private choisi = $state(0);
  tenu = $state<number | null>(null);

  private get morceau(): string {
    return atelier.fichier?.chemin ?? '';
  }
  variationDe(tranche: number): number {
    const m = this.montrees;
    return (m.de === this.morceau ? m.v[tranche] : undefined) ?? jouee(tranche);
  }
  get variation(): number {
    return this.variationDe(atelier.piste);
  }
  montrer(v: number, tranche = atelier.piste): void {
    const { de, v: avant } = this.montrees;
    this.montrees = { de: this.morceau, v: { ...(de === this.morceau ? avant : {}), [tranche]: v } };
  }

  get pas(): number {
    return this.choisi;
  }
  set pas(j: number) {
    this.choisi = Math.min(Math.max(j, 0), PAS_PAR_VARIATION - 1);
  }
  get ecrit(): number {
    return pasEcrit(this.variation, this.choisi);
  }
  get rang(): number {
    return this.rangDe(this.choisi);
  }
  /** Le rang, pour une adresse, du pas j de la mesure qu'on montre. */
  rangDe(j: number): number {
    const k = pasEcrit(this.variation, j);
    return atelier.kit ? this.fut * NOMBRES.pas + k : k;
  }
  get fut(): number {
    const { projet, piste } = atelier;
    if (!estUneBoucle(projet, piste)) return futs.choisi;
    const ou = ouEst(projet, piste, this.variation);
    const j = Math.floor((this.ecrit - ou.debut) / ou.ecart);
    return lesCases(projet, piste, ou)[j]?.[0]?.fut ?? j;
  }
}
export const ici = new Ici();

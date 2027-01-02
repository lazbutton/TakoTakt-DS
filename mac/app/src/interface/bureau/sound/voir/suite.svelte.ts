// La liste « qui bouge quoi » est plus longue que sa place : « 4 MORE » montre la suite, puis revient au début.
class Suite {
  private vue = $state.raw<{ readonly tranche: number; readonly de: number }>({ tranche: -1, de: 0 });
  /** Le rang du premier qu'on montre ; sur un autre bras, ou quand la liste a raccourci, le début. */
  debut(tranche: number, combien: number): number {
    return this.vue.tranche === tranche && this.vue.de < combien ? this.vue.de : 0;
  }
  montrer(tranche: number, de: number): void {
    this.vue = { tranche, de };
  }
}
export const suite = new Suite();

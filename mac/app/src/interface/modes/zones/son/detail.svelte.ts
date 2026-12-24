// « Tout régler » : le volet qui montre tout du pas tenu et du motif est-il ouvert ? Un seul état pour les deux boutons
// qui l'ouvrent (LePas.svelte, LeMotif.svelte) et pour le volet (ToutRegler.svelte).
class Detail {
  ouvert = $state(false);
  basculer(): void {
    this.ouvert = !this.ouvert;
  }
}
export const detail = new Detail();

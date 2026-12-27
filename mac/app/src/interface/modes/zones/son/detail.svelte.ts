// « Tout régler » : le volet qui montre tout du pas tenu et du motif est-il ouvert ? Un seul état pour les deux boutons
// qui l'ouvrent (LePas.svelte, LeMotif.svelte) et pour le volet (ToutRegler.svelte).
import { tick } from 'svelte';

class Detail {
  ouvert = $state(false);
  /** Combien de volets sont posés : d'un kit à un instrument, le panneau change et le suivant arrive avant que l'autre
   * ne soit oublié. */
  private poses = 0;
  /** Le volet se pose ; rend de quoi l'ôter. Le dernier parti (Live, une piste de moins), il est fermé. */
  poser(): () => void {
    this.poses++;
    return () => {
      this.poses--;
      void tick().then(() => {
        if (this.poses === 0) this.ouvert = false;
      });
    };
  }
  basculer(): void {
    this.ouvert = !this.ouvert;
  }
}
export const detail = new Detail();

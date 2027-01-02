// Une main est occupée à quelque chose qui parle de la section qu'on voit : tant qu'elle y est, la page ne suit pas la lecture
// (lecture.svelte.ts, suivie.ts). Une seule règle, pour tout ce qui se tient :
//
//   un champ où l'on tape, un menu ouvert
//   ce que la souris règle, tire ou dessine (un accord, un bord, un fader, un effet, une case de la carte) ; sa molette, le temps
//   d'un même geste (ecran.svelte.ts)
//   une flèche enfoncée, qui pousse des notes (../clavier.ts)
//   un pas que tient un pad, une molette ou un fader qu'on tourne (../../etat/manettes/de-compo.svelte.ts)
//
// Pas ce qui joue tant qu'on le tient, une touche, un fût, un fill : en jouant d'un bout à l'autre du morceau, la page ne suivrait
// plus. Ce qui se tiendra de plus s'ajoute ici.
import { manettes } from '../../etat/manettes.svelte';
import { menu } from '../aide/menu.svelte';
import { bureau } from '../etat.svelte';
import { DELAIS } from '../souris';

class LaMain {
  souris = $state.raw(false);
  fleche = $state.raw(false);
  private molette = $state.raw(false);
  private fin: ReturnType<typeof setTimeout> | undefined;

  /** Un cran de molette : le suivant est du même geste s'il vient assez tôt. */
  tourner(): void {
    this.molette = true;
    clearTimeout(this.fin);
    this.fin = setTimeout(() => (this.molette = false), DELAIS.molette);
  }
  readonly tient = $derived.by(
    (): boolean =>
      this.souris ||
      this.molette ||
      this.fleche ||
      bureau.saisie !== null ||
      menu.ouvert !== null ||
      manettes.compo.enMain,
  );
}
export const laMain = new LaMain();

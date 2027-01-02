// Un son, un effet qu'on tire d'une pièce (compose.tire) et qu'on amène sur un bras : lequel est dessous, et le lâcher. La
// souris est à la pièce d'où il vient : on la suit ici, sur la page. Lâché sur un bras, il est à lui ; ailleurs, à la pièce
// d'après de le prendre, ou à la sienne de le ranger.
import { ecran } from '../../ecran.svelte';
import { compose, type Tire } from '../etat.svelte';

const PRISES: readonly Tire['sorte'][] = ['son', 'effet'];

class SurUnBras {
  /** Le bras qu'on survole avec lui ; null : aucun. */
  vise = $state.raw<number | null>(null);
  private suivi = false;

  /** À appeler en dessinant : tant qu'on tire, on suit la souris. */
  suivre(): void {
    if (this.suivi || typeof window === 'undefined') return;
    this.suivi = true;
    window.addEventListener('pointermove', this.bouger, { capture: true });
    window.addEventListener('pointerup', this.lever, { capture: true });
  }
  private readonly bouger = (e: PointerEvent): void => {
    const vise = this.dessous(e);
    if (vise !== this.vise) this.vise = vise;
  };
  /** Avant la fenêtre, qui rend la souris à la pièce d'où il vient : elle voit alors qu'il est pris. */
  private readonly lever = (e: PointerEvent): void => {
    const { tire } = compose;
    const tranche = this.dessous(e);
    this.vise = null;
    if (tire === null || tranche === null) return;
    compose.tire = null;
    tire.lacher({ section: null, tranche });
  };
  private dessous(e: PointerEvent): number | null {
    const { tire } = compose;
    if (tire === null || !PRISES.includes(tire.sorte)) return null;
    const [x, y] = ecran.enUnites(e.clientX, e.clientY);
    return this.ou(x, y);
  }
  /** La console dit où elle est : le bras sous ce point de la fenêtre. */
  ou: (x: number, y: number) => number | null = () => null;
}
export const surUnBras = new SurUnBras();

// Ce qu'on tire d'une autre pièce (compose.tire) et qu'on amène sur la carte : la case dessous, et le lâcher. Comme la console
// (../console/tire.svelte.ts) : chacun prend chez soi. La souris est à la pièce d'où il vient, on la suit donc sur la page ; au
// lever, qui l'a au-dessus de lui met compose.tire à null, puis appelle « lacher ». Personne dessous : la sienne le range.
import { ecran } from '../../ecran.svelte';
import { compose, type Tire } from '../etat.svelte';
import type { PlaceDeCompose } from '../place';
import { carte, ceQuiEstLa, type Vise } from './etat.svelte';

/** Un son, un effet vont à un bras ; une suite d'accords, à une section. */
const AU_BRAS: readonly Tire['sorte'][] = ['son', 'effet'];

class SurLaCarte {
  /** Où elle est, la dernière fois que la page s'est rangée. */
  place: PlaceDeCompose | null = null;
  private suivi = false;

  suivre(C: PlaceDeCompose): void {
    this.place = C;
    if (this.suivi || typeof window === 'undefined') return;
    this.suivi = true;
    window.addEventListener('pointermove', this.bouger, { capture: true });
    window.addEventListener('pointerup', this.lever, { capture: true });
  }
  private readonly bouger = (e: PointerEvent): void => {
    const v = this.dessous(e);
    if (v?.section !== carte.vise?.section || v?.tranche !== carte.vise?.tranche) carte.vise = v;
  };
  private readonly lever = (e: PointerEvent): void => {
    const { tire } = compose;
    const v = this.dessous(e);
    if (carte.vise !== null) carte.vise = null;
    if (tire === null || v === null) return;
    compose.tire = null;
    tire.lacher(v);
  };
  /** null : pas sur la carte, ou pas pour elle. */
  private dessous(e: PointerEvent): Vise | null {
    const [{ tire }, C] = [compose, this.place];
    if (tire === null || C === null) return null;
    const [x, y] = ecran.enUnites(e.clientX, e.clientY);
    if (x < C.carte.x) return null;
    const v = ceQuiEstLa(C, x, y);
    if (AU_BRAS.includes(tire.sorte)) return v.tranche === null ? null : v;
    return tire.sorte === 'suite' && v.section !== null ? v : null;
  }
}
export const surLaCarte = new SurLaCarte();

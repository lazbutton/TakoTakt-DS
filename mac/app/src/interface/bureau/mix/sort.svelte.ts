// Ce qui sort, en mots et en courbe tout faits : le moteur en parle soixante fois par seconde, même à l'arrêt, et les zones
// de MIX ne se refont que quand ce qu'elles écrivent change.
import { atelier } from '../../etat/atelier.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { SILENCE } from '../../etat/niveaux.svelte';
import { MIX as T } from '../../textes/bureau-mix';

/** Le bas du spectre, en dB. */
export const PLANCHER = -66;
/** La tranche de tout ce qui sort. */
const TOUT = 7;
const mesure = (v: number | undefined): string =>
  v === undefined || v <= SILENCE ? T.rien : (Math.round(v * 10) / 10 || 0).toFixed(1);

class CeQuiSort {
  /** L'intensité depuis le début de la lecture (LUFS). */
  readonly intensite = $derived(mesure(magasin.niveaux?.intensite_morceau));
  /** Ce que retient le limiteur, en dB au dixième. */
  readonly retient = $derived(Math.round((magasin.baisses?.limiteur ?? 0) * 10) / 10);
  /** En dB par bande ; null : rien au-dessus du plancher. */
  readonly spectre = $derived.by((): readonly number[] | null => {
    const points = atelier.regards.spectre(TOUT);
    return points?.some((db) => db > PLANCHER) === true ? points : null;
  });
}
export const sort = new CeQuiSort();

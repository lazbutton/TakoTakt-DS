<script lang="ts">
  // L'onde d'un fût en petit, telle que la rend le moteur (etat/ondes.svelte.ts), dans la teinte de ce qui l'entoure
  // (--piste) : sur le pad d'une ligne, en tête d'une tranche. Tant qu'elle n'est pas arrivée, sa ligne seule. Elle prend
  // toute la place de son parent, qui a une taille.
  import type { Echantillon, Reglages } from '../../../../modele';
  import { Toile } from '../../../composants/grille';
  import type { Pinceau } from '../../../composants/dessins';
  import type { OndeDessinee } from '../../../ecrans/batterie/onde-du-sample';
  import { cleDuSample, ondes } from '../../../etat/ondes.svelte';
  import { colonnesDe, formeDuSon } from './petite';

  interface Props {
    fut: number;
    reglages: Reglages;
    /** La tranche de sa piste : un sample se lit là. */
    tranche: number;
    /** L'endroit de l'écran, d'un mot : un seul par place (ondes.de). */
    place: string;
    /** La largeur en points : autant de colonnes. */
    largeur: number;
    eteinte?: boolean;
    /** Le sample de ce fût, s'il en joue un. */
    echantillon?: Echantillon | undefined;
    /** Une onde déjà faite, à la place de celle du moteur (ecrans/batterie/onde-du-sample.ts). */
    faite?: OndeDessinee | undefined;
  }
  let { fut, reglages, tranche, place, largeur, eteinte = false, echantillon, faite }: Props = $props();

  /** Écrit : une note ou un fader qui bouge ne la redemande pas. */
  const duSon = $derived(JSON.stringify(formeDuSon(reglages)));
  const siens = $derived(JSON.parse(duSon) as Reglages);
  const onde = $derived(
    faite ??
      ondes.de(fut, siens, { colonnes: colonnesDe(largeur), place, tranche, echantillon: cleDuSample(echantillon) }),
  );
  const donnees = $derived({ onde, eteinte });

  function dessin(p: Pinceau, d: { onde: OndeDessinee | null; eteinte: boolean }): void {
    const { ctx, l, h } = p;
    const [y, demi] = [h / 2, h / 2 - 1];
    ctx.fillStyle = ctx.strokeStyle = d.eteinte ? p.teintes.eteint : p.teintes.piste;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, y - 0.5, l, 1);
    if (d.onde === null || d.onde.colonnes < 2) {
      ctx.globalAlpha = 1;
      return;
    }
    ctx.globalAlpha = d.eteinte ? 0.6 : 0.9;
    const { colonnes, points } = d.onde;
    const pas = l / colonnes;
    ctx.beginPath();
    for (let c = 0; c < colonnes; c++) ctx.lineTo((c + 0.5) * pas, y - ((points[2 * c + 1] ?? 0) / 127) * demi - 0.4);
    for (let c = colonnes - 1; c >= 0; c--) ctx.lineTo((c + 0.5) * pas, y - ((points[2 * c] ?? 0) / 127) * demi + 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
</script>

<Toile {dessin} {donnees} />

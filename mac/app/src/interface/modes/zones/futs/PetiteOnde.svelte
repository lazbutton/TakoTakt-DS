<script lang="ts">
  // L'onde d'un fût en petit, telle que la rend le moteur (etat/ondes.svelte.ts), dans la teinte de ce qui l'entoure
  // (--piste) : sur le pad d'une ligne, en tête d'une tranche. Tant qu'elle n'est pas arrivée, sa ligne seule. Elle prend
  // toute la place de son parent, qui a une taille.
  import { reglageNomme } from '../../../../gen/registre';
  import type { Echantillon, Reglages } from '../../../../modele';
  import { Toile } from '../../../composants/grille';
  import type { Pinceau } from '../../../composants/dessins';
  import { cleDuSample, ondes, type Onde } from '../../../etat/ondes.svelte';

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
  }
  let { fut, reglages, tranche, place, largeur, eteinte = false, echantillon }: Props = $props();

  /** Ce qui change le son : le jeu du morceau (couper, la boucle) et la place dans le mixage n'en sont pas. */
  const SANS_EFFET = ['fut_couleur.volume', 'fut_couleur.pano', 'fut_couleur.echo', 'fut_couleur.reverbe'];
  const duSon = $derived(
    JSON.stringify(
      Object.entries(reglages).filter(
        ([id]) => reglageNomme(id) !== undefined && !id.startsWith('fut_jeu.') && !SANS_EFFET.includes(id),
      ),
    ),
  );
  const siens = $derived(Object.fromEntries(JSON.parse(duSon) as [string, number][]) as Reglages);
  const onde = $derived(
    ondes.de(fut, siens, {
      colonnes: Math.max(Math.round(largeur), 8),
      place,
      tranche,
      echantillon: cleDuSample(echantillon),
    }),
  );
  const donnees = $derived({ onde, eteinte });

  function dessin(p: Pinceau, d: { onde: Onde | null; eteinte: boolean }): void {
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

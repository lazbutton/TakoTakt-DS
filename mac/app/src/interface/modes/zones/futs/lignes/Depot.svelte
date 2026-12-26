<script lang="ts">
  // Un fichier du Finder tenu au-dessus des lignes (S322) : la ligne visée s'éclaire et dit ce qu'elle jouera ; plusieurs
  // d'un coup, les suivantes aussi. Rien ne se voit et rien ne se touche tant qu'on ne tient pas de fichier.
  import { enTeinte } from '../../../../composants/grille';
  import { futs } from '../../../../etat/futs.svelte';
  import { FUTS } from '../../../../textes/futs';
  import { FUTS_SAMPLE as T } from '../../../../textes/futs-sample';
  import { samples } from '../../fut/samples.svelte';

  let { pas, hauteur, largeur }: { pas: number; hauteur: number; largeur: number } = $props();

  const NB = 8;
  let zone: HTMLDivElement | undefined = $state();

  const vise = $derived(samples.vise);
  const lignes = $derived(
    vise === null ? [] : Array.from({ length: Math.min(vise.nombre, NB - vise.fut) }, (_, i) => vise.fut + i),
  );

  /** Ce qu'on tient, si ce sont des fichiers ; sinon null : du texte, une piste qu'on déplace. */
  const fichiers = (e: DragEvent): DataTransfer | null =>
    e.dataTransfer?.types.includes('Files') === true ? e.dataTransfer : null;
  function ligneSous(e: DragEvent): number | null {
    const r = zone?.getBoundingClientRect();
    if (r === undefined || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      return null;
    // Les lignes peuvent être agrandies avec toute la fenêtre.
    return Math.min(Math.floor(((e.clientY - r.top) / r.height) * NB), NB - 1);
  }
  function viser(e: DragEvent): void {
    const d = fichiers(e);
    if (d === null) return;
    // Sans cela, la page refuse le lâcher, et macOS renvoie le fichier d'où il vient.
    e.preventDefault();
    const fut = ligneSous(e);
    d.dropEffect = fut === null ? 'none' : 'copy';
    const nombre = Math.max(d.items.length, 1);
    if (fut === null) samples.vise = null;
    else if (samples.vise?.fut !== fut || samples.vise.nombre !== nombre) samples.vise = { fut, nombre };
  }
  function lacher(e: DragEvent): void {
    const d = fichiers(e);
    if (d === null) return;
    e.preventDefault();
    const fut = ligneSous(e);
    samples.vise = null;
    if (fut !== null && d.files.length > 0) void samples.poser([...d.files], fut);
  }
  // Les lignes s'en vont pendant qu'on tient un fichier : plus rien n'est visé.
  $effect(() => () => (samples.vise = null));
</script>

<svelte:window
  ondragenter={viser}
  ondragover={viser}
  ondragleave={(e) => {
    if (e.relatedTarget === null) samples.vise = null;
  }}
  ondrop={lacher}
/>

<div class="zone" bind:this={zone} style:width="{largeur}px" style:height="{NB * pas}px" data-depot>
  {#each lignes as f, i (f)}
    <div
      class="ici"
      style={enTeinte(futs.teinte(f))}
      style:top="{f * pas - 2}px"
      style:height="{hauteur + 4}px"
      data-ligne-visee={f}
    >
      {#if i === 0}{T.ici(lignes.map((x) => FUTS.nom(x)))}{/if}
    </div>
  {/each}
</div>

<style>
  .zone {
    position: absolute;
    z-index: 3;
    left: 0;
    top: 0;
    pointer-events: none;
  }
  .ici {
    position: absolute;
    left: -2px;
    right: -2px;
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    border-radius: 11px;
    background: color-mix(in srgb, var(--piste) 86%, transparent);
    box-shadow: inset 0 0 0 1.5px var(--blanc);
    font-size: 14px;
    font-weight: 700;
    color: var(--ecran);
  }
</style>

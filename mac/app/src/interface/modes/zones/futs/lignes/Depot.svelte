<script lang="ts">
  // Un fichier du Finder au-dessus des huit lignes (S322) : celle qu'on vise s'éclaire et dit ce qu'elle jouera ; plusieurs
  // fichiers prennent les suivantes, dans l'ordre. Lâchés, la page n'en lit que les octets, jamais où ils sont. Ailleurs
  // dans la fenêtre, un fichier ne fait rien.
  import { NOMBRES } from '../../../../../gen/registre';
  import { SON_OCTETS_MAX } from '../../../../../pont/api';
  import { enTeinte } from '../../../../composants/grille';
  import { SampleRefuse } from '../../../../ecrans/batterie/sample';
  import { futs } from '../../../../etat/futs.svelte';
  import { modes } from '../../../../etat/modes.svelte';
  import { FUTS } from '../../../../textes/futs';
  import { FUTS_SAMPLE as T } from '../../../../textes/futs-sample';
  import { samples } from '../samples.svelte';

  const t = $derived(modes.taille.futs);
  const pas = $derived(t.pad[1] + t.ecartDesLignes);
  const vises = $derived.by((): readonly number[] => {
    const { vise } = samples;
    if (vise === null) return [];
    return Array.from({ length: Math.min(vise.nombre, NOMBRES.futs - vise.fut) }, (_, i) => vise.fut + i);
  });
  let lieu: HTMLElement | undefined = $state();

  const porteUnFichier = (e: DragEvent): boolean => e.dataTransfer?.types.includes('Files') === true;
  /** La ligne sous la souris ; null : elle n'est sur aucune. */
  function ligneDe(e: DragEvent): number | null {
    const r = lieu?.getBoundingClientRect();
    if (r === undefined || lieu?.closest('[inert]') !== null) return null;
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY >= r.top + NOMBRES.futs * pas)
      return null;
    return Math.min(Math.floor((e.clientY - r.top) / pas), NOMBRES.futs - 1);
  }

  function survoler(e: DragEvent): void {
    if (!porteUnFichier(e) || e.dataTransfer === null) return;
    // Sans cela, la page refuserait le dépôt ; hors des lignes, elle le refuse.
    e.preventDefault();
    const fut = ligneDe(e);
    e.dataTransfer.dropEffect = fut === null ? 'none' : 'copy';
    samples.viser(fut, Math.max([...e.dataTransfer.items].filter((i) => i.kind === 'file').length, 1));
  }
  function lacher(e: DragEvent): void {
    if (!porteUnFichier(e)) return;
    e.preventDefault();
    const fut = ligneDe(e);
    samples.viser(null);
    if (fut === null) return;
    const fichiers = [...(e.dataTransfer?.files ?? [])];
    void samples.poser(
      fut,
      fichiers.map((f) => ({
        nom: f.name,
        // Trop gros, il ne se lit même pas.
        lire: async () => {
          if (f.size > SON_OCTETS_MAX) throw new SampleRefuse('trop_gros');
          return new Uint8Array(await f.arrayBuffer());
        },
      })),
    );
  }
</script>

<svelte:window
  ondragover={survoler}
  ondrop={lacher}
  ondragleave={(e) => {
    if (e.relatedTarget === null) samples.viser(null);
  }}
/>

<div class="lieu" bind:this={lieu} data-depot>
  {#if vises.length > 0}
    <div
      class="vise"
      role="status"
      style={enTeinte(futs.teinte(vises[0] ?? 0))}
      style:top="{(vises[0] ?? 0) * pas - 2}px"
      style:height="{vises.length * pas - t.ecartDesLignes + 4}px"
    >
      {T.joue(vises.map((f) => FUTS.nom(f)))}
    </div>
  {/if}
</div>

<style>
  .lieu {
    position: absolute;
    inset: 0;
    z-index: 3;
    pointer-events: none;
  }
  .vise {
    position: absolute;
    left: -2px;
    right: -2px;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 11px;
    border: 2px solid var(--blanc);
    background: color-mix(in srgb, var(--piste) 85%, transparent);
    color: var(--encre);
    font-size: 14px;
    font-weight: 700;
  }
</style>

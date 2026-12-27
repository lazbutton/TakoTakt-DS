<script lang="ts">
  // Une puce : un filtre qu'on allume, un effet qu'on ajoute.
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  interface Props extends Omit<HTMLButtonAttributes, 'children' | 'class'> {
    children: Snippet;
    /** Allumée ou non ; sans rien, c'est un simple bouton. */
    allumee?: boolean | undefined;
  }
  let { children, allumee, ...reste }: Props = $props();
</script>

<button type="button" aria-pressed={allumee} {...reste} class={{ allumee }}>{@render children()}</button>

<style>
  button {
    height: 26px;
    padding: 0 9px;
    border-radius: 7px;
    background: var(--releve);
    font-size: 12px;
    font-weight: 550;
    white-space: nowrap;
  }
  button:hover {
    background: var(--survol);
  }
  .allumee,
  .allumee:hover {
    background: color-mix(in srgb, var(--piste) 26%, var(--panneau));
  }
</style>

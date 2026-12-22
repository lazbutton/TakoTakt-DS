<script lang="ts">
  // Un titre de groupe ou d'écran, en petites capitales espacées, comme sur la DS.
  import type { Snippet } from 'svelte';

  interface Props {
    children: Snippet;
    ton?: 'legende' | 'texte' | 'blanc' | 'discret' | 'piste';
    taille?: number;
  }
  let { children, ton = 'legende', taille = 11 }: Props = $props();
</script>

<span style:color="var(--{ton})" style:font-size="{taille}px">{@render children()}</span>

<style>
  span {
    font-weight: 650;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    white-space: nowrap;
  }
</style>

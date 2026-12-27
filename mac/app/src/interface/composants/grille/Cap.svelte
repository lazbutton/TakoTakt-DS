<script lang="ts">
  // Un titre de zone, en capitales espacées, comme sur la DS (CAP() des maquettes).
  import type { Snippet } from 'svelte';

  interface Props {
    children: Snippet;
    ton?: 'legende' | 'texte' | 'blanc' | 'discret' | 'second' | 'piste' | 'citron';
    taille?: number;
  }
  let { children, ton = 'legende', taille = 11 }: Props = $props();
</script>

<span style:color="var(--{ton})" style:font-size="{taille}px">{@render children()}</span>

<style>
  span {
    font-weight: 650;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    white-space: nowrap;
  }
</style>

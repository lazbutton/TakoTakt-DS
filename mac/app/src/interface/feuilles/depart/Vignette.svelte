<script lang="ts">
  // Un morceau en seize pads (vignette() des maquettes) : de quoi le reconnaître dans la liste.
  let { pads }: { pads: readonly (string | null)[] | null } = $props();
  const T = 44;
  const G = T / 4;
</script>

<svg width={T} height={T} viewBox="0 0 {T} {T}" aria-hidden="true">
  {#each { length: 16 }, i (i)}
    <rect
      x={(i % 4) * G + 1}
      y={Math.floor(i / 4) * G + 1}
      width={G - 2}
      height={G - 2}
      rx="2.5"
      style:fill={pads?.[i] ? `var(--${pads[i]})` : 'var(--releve)'}
    />
  {/each}
</svg>

<style>
  svg {
    display: block;
    flex: none;
  }
</style>

<script lang="ts">
  // L'épingle des planches de la batterie (base.js) : ce fût reste quand le kit change.
  let { taille = 12 }: { taille?: number } = $props();
</script>

<svg width={taille} height={taille} viewBox="0 0 16 16" aria-hidden="true">
  <path
    d="M8 9.8v4M5.3 2.5h5.4l-.8 3.7 1.9 2.2c.3.4 0 1-.5 1H4.700c-.5 0-.8-.6-.5-1l1.9-2.2z"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
</svg>

<style>
  svg {
    display: block;
    flex: none;
  }
</style>

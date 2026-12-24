<script lang="ts">
  // Le bec d'une bulle, sous elle : il vise la place d'où elle s'est ouverte.
  import { BEC } from './geometrie';
  let { x }: { x: number } = $props();
</script>

<svg width={2 * BEC} height={BEC} viewBox="0 0 22 11" aria-hidden="true" style:left="{x - BEC}px">
  <path d="M0 0h22L11 11z" />
</svg>

<style>
  svg {
    position: absolute;
    bottom: -10px;
    display: block;
    fill: var(--survol);
  }
</style>

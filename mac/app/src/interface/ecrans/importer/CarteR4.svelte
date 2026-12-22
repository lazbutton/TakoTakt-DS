<script lang="ts">
  // La carte de la R4, en petit ; éteinte quand il n'y en a pas.
  import { IMPORTER } from '../../textes/importer';

  let { la }: { la: boolean } = $props();
</script>

<svg width="38" height="46" viewBox="0 0 38 46" aria-hidden="true" class={{ la }}>
  <path class="corps" d="M4 1h22l11 10v31a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z" />
  {#each [0, 1, 2, 3] as i (i)}<rect class="contact" x={6 + 5.4 * i} y="5" width="3.4" height="9" rx="1" />{/each}
  <rect class="etiquette" x="6" y="20" width="26" height="18" rx="2" />
  <text x="19" y="33">{IMPORTER.r4}</text>
</svg>

<style>
  svg {
    display: block;
    flex: none;
    opacity: 0.35;
  }
  .la {
    opacity: 1;
  }
  .corps {
    fill: var(--ivoire);
  }
  .contact {
    fill: var(--contacts);
  }
  .etiquette {
    fill: var(--ecran);
  }
  text {
    fill: var(--rose);
    font-size: 12px;
    font-weight: 750;
    text-anchor: middle;
  }
</style>

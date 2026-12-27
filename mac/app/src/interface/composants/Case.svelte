<script lang="ts">
  // Une case à cocher.
  import Icone from './Icone.svelte';

  interface Props {
    cochee: boolean;
    etiquette: string;
    changer: (cochee: boolean) => void;
  }
  let { cochee, etiquette, changer }: Props = $props();
</script>

<button
  type="button"
  role="checkbox"
  aria-checked={cochee}
  aria-label={etiquette}
  class={{ cochee }}
  onclick={(e) => {
    e.stopPropagation();
    changer(!cochee);
  }}
>
  {#if cochee}<Icone nom="coche" taille={12} epaisseur={2.2} />{/if}
</button>

<style>
  button {
    position: relative;
    width: 16px;
    height: 16px;
    flex: none;
    border-radius: 5px;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: inset 0 0 0 1.5px var(--eteint);
  }
  button::after {
    content: '';
    position: absolute;
    inset: -5px;
  }
  .cochee {
    background: var(--piste);
    color: var(--encre);
    box-shadow: none;
  }
</style>

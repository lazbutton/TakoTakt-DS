<script lang="ts">
  // Le repère d'un contrôleur : quatre coins blancs autour de ce que montrent ses pads en ce moment, et leur
  // étiquette (repere_apc() des maquettes). Il se pose dans un élément en « position: relative » qui a la taille de
  // ce qu'il entoure, et le déborde de six points ; il ne prend aucun clic.
  let {
    texte = '',
    bas = false,
    droite = false,
  }: {
    texte?: string;
    /** L'étiquette en bas plutôt qu'en haut ; à droite plutôt qu'à gauche. */
    bas?: boolean;
    droite?: boolean;
  } = $props();

  /** Un coin : 16 de long, arrondi de 5, au trait de 2. Les trois autres sont ses reflets. */
  const COIN = 'M1 17V6Q1 1 6 1H17';
</script>

<span class="repere">
  {#each ['hg', 'hd', 'bg', 'bd'] as coin (coin)}
    <svg class={coin} width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d={COIN} /></svg>
  {/each}
  {#if texte !== ''}<span class={['etiquette', { bas, droite }]}>{texte}</span>{/if}
</span>

<style>
  .repere {
    position: absolute;
    inset: -6px;
    pointer-events: none;
  }
  svg {
    position: absolute;
    display: block;
    fill: none;
    stroke: var(--blanc);
    stroke-width: 2;
    stroke-linecap: round;
  }
  .hg {
    left: 0;
    top: 0;
  }
  .hd {
    right: 0;
    top: 0;
    transform: scaleX(-1);
  }
  .bg {
    left: 0;
    bottom: 0;
    transform: scaleY(-1);
  }
  .bd {
    right: 0;
    bottom: 0;
    transform: scale(-1);
  }
  .etiquette {
    position: absolute;
    left: 22px;
    top: -8px;
    display: flex;
    align-items: center;
    height: 16px;
    padding: 0 7px;
    border-radius: 8px;
    background: var(--blanc);
    color: var(--nuit);
    font-size: 10px;
    font-weight: 750;
    letter-spacing: 0.06em;
    white-space: nowrap;
  }
  .etiquette.droite {
    left: auto;
    right: 22px;
  }
  .etiquette.bas {
    top: auto;
    bottom: -8px;
  }
</style>

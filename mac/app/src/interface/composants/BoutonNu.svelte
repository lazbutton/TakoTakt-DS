<script lang="ts">
  // Une icône qu'on touche, sans fond : couper une piste, l'écouter seule, annuler. La cible fait au
  // moins 24 pixels, même quand l'icône en fait 15.
  import Icone from './Icone.svelte';
  import type { NomIcone } from './icones';

  interface Props {
    icone: NomIcone;
    etiquette: string;
    taille?: number;
    epaisseur?: number;
    enfonce?: boolean | undefined;
    /** La couleur quand il est enfoncé : « rouge » pour muet, « citron » pour l'écoute seule. */
    teinte?: string;
    ton?: 'second' | 'legende';
    disabled?: boolean;
    onclick?: (e: MouseEvent) => void;
  }
  let {
    icone,
    etiquette,
    taille = 16,
    epaisseur = 1.5,
    enfonce,
    teinte = 'blanc',
    ton = 'second',
    disabled = false,
    onclick,
  }: Props = $props();
  const debord = $derived(Math.max(0, (24 - taille) / 2));
</script>

<button
  type="button"
  aria-label={etiquette}
  aria-pressed={enfonce}
  {disabled}
  {onclick}
  style:color="var(--{enfonce === true ? teinte : ton})"
  style:--debord="-{debord}px"
>
  <Icone nom={icone} {taille} {epaisseur} />
</button>

<style>
  button {
    position: relative;
    display: block;
    flex: none;
    border-radius: 5px;
  }
  /* La cible déborde l'icône sans rien pousser. */
  button::after {
    content: '';
    position: absolute;
    inset: var(--debord);
  }
  button:hover:not(:disabled) :global(svg) {
    filter: brightness(1.25);
  }
  button:disabled {
    opacity: 0.45;
    cursor: default;
  }
</style>

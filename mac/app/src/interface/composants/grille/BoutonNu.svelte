<script lang="ts">
  // Une icône qu'on touche, sans fond, dans un carré de 28 (bouton_nu() des maquettes) : annuler, fermer.
  import Icone from './Icone.svelte';
  import type { NomIcone } from './icones';

  interface Props {
    icone: NomIcone;
    etiquette: string;
    /** Le côté du carré, et celui de l'icône. */
    cote?: number;
    taille?: number;
    ton?: 'legende' | 'second' | 'eteint' | 'texte';
    enfonce?: boolean | undefined;
    disabled?: boolean;
    onclick?: (e: MouseEvent) => void;
  }
  let {
    icone,
    etiquette,
    cote = 28,
    taille = 16,
    ton = 'legende',
    enfonce,
    disabled = false,
    onclick,
  }: Props = $props();
</script>

<button
  type="button"
  aria-label={etiquette}
  aria-pressed={enfonce}
  {disabled}
  {onclick}
  style:width="{cote}px"
  style:height="{cote}px"
  style:color="var(--{ton})"
>
  <Icone nom={icone} {taille} />
</button>

<style>
  button {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    border-radius: 8px;
  }
  button:hover:not(:disabled) {
    background: var(--releve);
  }
  button:disabled {
    color: var(--eteint) !important;
    cursor: default;
  }
</style>

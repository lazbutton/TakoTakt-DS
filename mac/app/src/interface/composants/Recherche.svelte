<script lang="ts">
  // Le champ où l'on cherche. Échap l'efface.
  import { TEXTES_COMPOSANTS } from '../textes/composants';
  import Icone from './Icone.svelte';

  interface Props {
    texte: string;
    chercher: (texte: string) => void;
    etiquette?: string;
    exemple?: string;
  }
  let { texte, chercher, etiquette = TEXTES_COMPOSANTS.recherche, exemple = '' }: Props = $props();
</script>

<label>
  <Icone nom="chercher" taille={15} />
  <input
    type="text"
    value={texte}
    placeholder={exemple}
    aria-label={etiquette}
    autocomplete="off"
    spellcheck="false"
    oninput={(e) => chercher(e.currentTarget.value)}
    onkeydown={(e) => {
      if (e.key !== 'Escape' || texte === '') return;
      e.stopPropagation();
      chercher('');
    }}
  />
</label>

<style>
  label {
    height: 34px;
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 11px;
    border-radius: 8px;
    background: var(--ecran);
    color: var(--legende);
  }
  label:focus-within {
    box-shadow: inset 0 0 0 1.5px var(--blanc);
  }
  input {
    flex: 1;
    min-width: 0;
    border: 0;
    padding: 1px 2px;
    background: none;
    font: inherit;
    font-size: 13px;
    color: var(--texte);
    user-select: text;
    cursor: text;
  }
  input:focus,
  input:focus-visible {
    outline: none;
  }
  input::placeholder {
    color: var(--discret);
  }
</style>

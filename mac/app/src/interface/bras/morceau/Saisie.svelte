<!--
  Le clavier du téléphone, tenu debout : le champ en haut, sous l'encoche, au-dessus du clavier qui monte du bas ; DONE et
  CANCEL dessous. DONE, Entrée ou la fin de la saisie écrivent ; CANCEL, Échap ou un nom resté tel quel ne changent rien.
-->
<script lang="ts">
  import { onMount } from 'svelte';

  import Mot from '../../etabli/Mot.svelte';
  import { SONG as T } from '../../textes/bras-song';

  interface Props {
    titre: string;
    nom: string;
    /** Le nom tapé ; null : rien ne change. */
    finir: (nom: string | null) => void;
  }
  const { titre, nom, finir }: Props = $props();

  let champ = $state<HTMLInputElement>();
  let fini = false;
  function rendre(garder: boolean): void {
    if (fini) return;
    fini = true;
    const tape = champ?.value.trim() ?? '';
    champ?.blur();
    finir(garder && tape !== '' && tape !== nom ? tape : null);
  }
  onMount(() => {
    champ?.focus();
    champ?.select();
  });
  /** Toucher un mot ne prend pas le champ : « CANCEL » n'est pas devancé par la fin de saisie. */
  const garde = (e: Event): void => e.preventDefault();
  function touche(e: KeyboardEvent): void {
    // La barre d'espace écrit une espace : elle ne lit ni n'arrête.
    e.stopPropagation();
    if (e.key === 'Enter') rendre(true);
    else if (e.key === 'Escape') rendre(false);
    else return;
    e.preventDefault();
  }
</script>

<div class="saisie" role="dialog" aria-label={titre}>
  <Mot texte={titre} k={2.4} gris={8} />
  <input
    bind:this={champ}
    type="text"
    value={nom}
    maxlength="80"
    autocomplete="off"
    autocorrect="off"
    autocapitalize="words"
    spellcheck="false"
    enterkeyhint="done"
    aria-label={titre}
    onkeydown={touche}
    onblur={() => rendre(true)}
  />
  <div class="mots">
    <button type="button" aria-label={T.garder} onpointerdown={garde} onmousedown={garde} onclick={() => rendre(true)}>
      <Mot texte={T.garder} k={3} gris={15} />
    </button>
    <button
      type="button"
      aria-label={T.annuler}
      onpointerdown={garde}
      onmousedown={garde}
      onclick={() => rendre(false)}
    >
      <Mot texte={T.annuler} k={3} gris={9} />
    </button>
  </div>
</div>

<style>
  .saisie {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
    box-sizing: border-box;
    padding: calc(env(safe-area-inset-top) + 18px) 16px 0;
    background: #000;
  }
  input {
    width: 100%;
    height: 52px;
    box-sizing: border-box;
    padding: 0 2px;
    border: 0;
    border-bottom: 2px solid #fff;
    border-radius: 0;
    background: none;
    color: #fff;
    caret-color: #fff;
    /* Au moins 16 px : en dessous, iOS agrandit la page. */
    font:
      500 24px/1 Inter,
      system-ui,
      sans-serif;
    outline: none;
    /* La page ne se sélectionne pas ; ce champ, si : sans cela on n'y tape pas. */
    user-select: text;
    -webkit-user-select: text;
    touch-action: manipulation;
  }
  .mots {
    display: flex;
    justify-content: space-between;
    width: 100%;
  }
  button {
    display: grid;
    place-items: center;
    min-width: 88px;
    min-height: 48px;
    padding: 0;
    border: 0;
    background: none;
  }
</style>

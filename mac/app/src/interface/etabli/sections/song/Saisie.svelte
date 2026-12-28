<!--
  Le clavier du téléphone, pour un nom (S450) : SONG · NAME · TYPE. La plume tourne une lettre à la fois ; ici on tape
  le nom d'un trait. Il est en haut de la page, au-dessus du clavier qui monte du bas, pour qu'iOS n'ait rien à faire
  défiler. DONE, Entrée, ou la fin de la saisie que propose le clavier : le nom s'écrit, d'une seule annulation. CANCEL
  ou Échap : rien ne change.
-->
<script lang="ts">
  import { onMount } from 'svelte';

  import { ETABLI_IPHONE as T } from '../../../textes/etabli-iphone';
  import Mot from '../../Mot.svelte';

  interface Props {
    /** Ce qu'on nomme. */
    titre: string;
    /** Le nom d'aujourd'hui. */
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
    const tape = champ?.value ?? '';
    champ?.blur();
    finir(garder && tape !== nom ? tape : null);
  }
  // Montée d'un trait dans le toucher qui l'ouvre (flushSync) : sans cela, iOS ne sort pas son clavier.
  onMount(() => {
    champ?.focus();
    champ?.select();
  });
  /** Toucher un mot ne prend pas le champ : le clavier reste, et « annuler » n'est pas devancé par sa fin de saisie. */
  const garde = (e: Event): void => e.preventDefault();
</script>

<div class="saisie" role="dialog" aria-label={titre}>
  <Mot texte={titre} k={2.4} gris={8} />
  <div class="ligne">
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
      onkeydown={(e) => {
        if (e.key === 'Enter') rendre(true);
        else if (e.key === 'Escape') rendre(false);
        else return;
        e.preventDefault();
      }}
      onblur={() => rendre(true)}
    />
    <button type="button" aria-label={T.fini} onpointerdown={garde} onmousedown={garde} onclick={() => rendre(true)}>
      <Mot texte={T.fini} k={2.1} gris={15} cadre />
    </button>
    <button
      type="button"
      aria-label={T.annuler}
      onpointerdown={garde}
      onmousedown={garde}
      onclick={() => rendre(false)}
    >
      <Mot texte={T.annuler} k={2.1} gris={10} cadre />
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
    align-items: stretch;
    gap: 10px;
    padding: 10px max(16px, env(safe-area-inset-right)) 0 max(16px, env(safe-area-inset-left));
    background: var(--etabli-fond);
  }
  .ligne {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  input {
    flex: 1;
    min-width: 0;
    height: 48px;
    box-sizing: border-box;
    padding: 0 14px;
    border: 1px solid var(--etabli-vif);
    border-radius: var(--etabli-coin);
    background: none;
    color: var(--etabli-vif);
    caret-color: var(--etabli-vif);
    /* Au moins 16 px : en dessous, iOS agrandit la page. */
    font:
      600 22px/1 Inter,
      system-ui,
      sans-serif;
    outline: none;
    /* La page ne se sélectionne pas (etabli.css) ; ce champ, si : sans cela on n'y tape pas. */
    user-select: text;
    -webkit-user-select: text;
    touch-action: manipulation;
  }
  button {
    display: grid;
    place-items: center;
    min-width: 44px;
    min-height: 44px;
  }
</style>

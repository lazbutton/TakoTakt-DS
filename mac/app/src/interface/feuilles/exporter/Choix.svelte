<script lang="ts">
  // Un des trois choix de la feuille (choix_export() des maquettes) : un rond, son titre, ce qu'il fait, sa durée.
  interface Props {
    titre: string;
    dit: string;
    duree: string;
    choisi: boolean;
    nom: string;
    choisir: () => void;
    onkeydown: (e: KeyboardEvent & { currentTarget: HTMLElement }) => void;
  }
  let { titre, dit, duree, choisi, nom, choisir, onkeydown }: Props = $props();
</script>

<button
  type="button"
  role="radio"
  aria-checked={choisi}
  tabindex={choisi ? 0 : -1}
  class={{ choisi }}
  data-choix={nom}
  onclick={choisir}
  {onkeydown}
>
  <span class="rond"></span>
  <span class="mots">
    <span class="titre">{titre}</span>
    <span class="dit">{dit}</span>
  </span>
  <span class="duree">{duree}</span>
</button>

<style>
  button {
    display: flex;
    flex: none;
    align-items: center;
    gap: 13px;
    height: 62px;
    box-sizing: border-box;
    padding: 0 16px;
    border-radius: 12px;
    background: var(--panneau);
    text-align: left;
    white-space: nowrap;
  }
  button:hover {
    background: var(--releve);
  }
  .choisi,
  .choisi:hover {
    background: color-mix(in srgb, var(--rose) 20%, var(--panneau));
    box-shadow: inset 0 0 0 1.5px var(--rose);
  }
  .rond {
    flex: none;
    width: 18px;
    height: 18px;
    box-sizing: border-box;
    border: 1.5px solid var(--eteint);
    border-radius: 50%;
  }
  .choisi .rond {
    border: 5.5px solid var(--rose);
    background: var(--encre);
  }
  .mots {
    display: flex;
    flex: 1;
    min-width: 0;
    flex-direction: column;
    gap: 2px;
  }
  .titre {
    font-size: 15px;
    font-weight: 680;
    color: var(--blanc);
  }
  .dit {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .duree {
    font-size: 13px;
    font-weight: 620;
    color: var(--second);
  }
</style>

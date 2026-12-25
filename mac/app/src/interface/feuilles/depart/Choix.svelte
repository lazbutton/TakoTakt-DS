<script lang="ts">
  // Une grande entrée du départ, sous les cartes de « New song » (carte_depart() des maquettes) : une icône, ce qu'elle fait, et à droite
  // un raccourci ou un compte.
  import type { Snippet } from 'svelte';

  import { Icone, type NomIcone } from '../../composants/grille';

  interface Props {
    icone: NomIcone;
    titre: string;
    quoi: string;
    onclick: () => void;
    /** La teinte de son icône. */
    teinte?: string;
    droite?: Snippet;
  }
  let { icone, titre, quoi, onclick, teinte, droite }: Props = $props();
</script>

<button type="button" {onclick}>
  <span class="case" style:color={teinte ? `var(--${teinte})` : undefined}>
    <Icone nom={icone} taille={22} epaisseur={1.7} />
  </span>
  <span class="textes"><span class="titre">{titre}</span><span class="quoi">{quoi}</span></span>
  <span class="droite">{@render droite?.()}</span>
</button>

<style>
  button {
    height: 76px;
    flex: none;
    box-sizing: border-box;
    padding: 0 20px;
    border-radius: 16px;
    display: flex;
    align-items: center;
    gap: 16px;
    text-align: left;
    white-space: nowrap;
    background: var(--panneau);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--blanc) 16%, var(--panneau));
    color: var(--blanc);
  }
  button:hover {
    background: var(--releve);
  }
  .case {
    width: 48px;
    height: 48px;
    flex: none;
    border-radius: 13px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--releve);
  }
  .textes {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
    overflow: hidden;
  }
  .titre {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 18px;
    font-weight: 720;
    letter-spacing: -0.01em;
  }
  .quoi {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    font-weight: 500;
    color: var(--legende);
  }
  .droite {
    flex: none;
    display: flex;
    font-size: 13px;
    font-weight: 700;
  }
</style>

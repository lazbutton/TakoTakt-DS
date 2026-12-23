<script lang="ts">
  // Une des trois grandes entrées du départ (carte_depart() des maquettes) : une icône, ce qu'elle fait, et à droite
  // un raccourci ou un compte.
  import type { Snippet } from 'svelte';

  import { Icone, type NomIcone } from '../../composants/grille';

  interface Props {
    icone: NomIcone;
    titre: string;
    quoi: string;
    onclick: () => void;
    /** Remplie de la teinte : celle qu'on propose d'abord. */
    plein?: boolean;
    /** La teinte de son icône. */
    teinte?: string;
    droite?: Snippet;
  }
  let { icone, titre, quoi, onclick, plein = false, teinte, droite }: Props = $props();
</script>

<button type="button" class={{ plein }} {onclick}>
  <span class="case" style:color={!plein && teinte ? `var(--${teinte})` : undefined}>
    <Icone nom={icone} taille={22} epaisseur={1.7} />
  </span>
  <span class="textes"><span class="titre">{titre}</span><span class="quoi">{quoi}</span></span>
  <span class="droite">{@render droite?.()}</span>
</button>

<style>
  button {
    height: 92px;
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
  .plein {
    background: var(--rose);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--blanc) 16%, var(--rose));
    color: var(--encre);
  }
  .plein:hover {
    background: color-mix(in srgb, var(--blanc) 10%, var(--rose));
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
  .plein .case {
    background: color-mix(in srgb, var(--nuit) 16%, var(--rose));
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
  .plein .quoi {
    color: var(--encre);
  }
  .droite {
    flex: none;
    display: flex;
    font-size: 13px;
    font-weight: 700;
  }
</style>

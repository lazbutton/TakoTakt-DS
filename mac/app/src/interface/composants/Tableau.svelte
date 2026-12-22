<script lang="ts" module>
  export interface Colonne {
    cle: string;
    titre: string;
    /** Sa part de la largeur, en %. */
    largeur: number;
    droite?: boolean;
  }
</script>

<script lang="ts" generics="L">
  // Un tableau où l'on choisit une ligne : les projets de la carte, les sons. Un vrai tableau pour les
  // lecteurs d'écran. Une seule ligne se prend par Tab ; les flèches vont de l'une à l'autre ; Entrée
  // ou un double clic l'ouvre ; Espace la coche.
  import type { Snippet } from 'svelte';

  import { ligneParTouche } from './gestes';

  interface Props {
    colonnes: readonly Colonne[];
    lignes: readonly L[];
    /** Ce qui distingue une ligne d'une autre. */
    cle: (ligne: L) => string;
    /** Le contenu d'une case. La première colonne nomme la ligne. */
    contenu: Snippet<[L, Colonne, boolean]>;
    choisie: number;
    choisir: (rang: number) => void;
    ouvrir?: ((rang: number) => void) | undefined;
    cocher?: ((rang: number) => void) | undefined;
    etiquette: string;
    hauteur?: number;
    /** La marge à gauche de la première colonne, et des autres. */
    retrait?: number;
    marge?: number;
    /** Le fond de la ligne choisie : la part de la teinte. */
    force?: number;
  }
  let {
    colonnes,
    lignes,
    cle,
    contenu,
    choisie,
    choisir,
    ouvrir,
    cocher,
    etiquette,
    hauteur = 33,
    retrait = 12,
    marge = 6,
    force = 0.26,
  }: Props = $props();

  function touche(e: KeyboardEvent & { currentTarget: HTMLElement }, i: number): void {
    // Une case ou un bouton dans la ligne garde ses propres touches.
    if (e.metaKey || e.ctrlKey || e.altKey || e.target !== e.currentTarget) return;
    if (e.key === 'Enter' && ouvrir) ouvrir(i);
    else if (e.key === ' ' && cocher) cocher(i);
    else {
      const vers = ligneParTouche(i, lignes.length, e.key);
      if (vers === null) return;
      choisir(vers);
      const l = e.currentTarget.parentElement?.children[vers];
      if (l instanceof HTMLElement) l.focus();
    }
    e.preventDefault();
  }
</script>

<table
  role="grid"
  aria-label={etiquette}
  style:--haut="{hauteur}px"
  style:--retrait="{retrait}px"
  style:--marge="{marge}px"
  style:--force="{force * 100}%"
>
  <thead>
    <tr>
      {#each colonnes as c (c.cle)}
        <th scope="col" class={{ droite: c.droite }} style:width="{c.largeur}%">{c.titre}</th>
      {/each}
    </tr>
  </thead>
  <tbody>
    {#each lignes as l, i (cle(l))}
      {const ici = $derived(i === choisie)}
      <tr
        class={{ ici }}
        aria-selected={ici}
        tabindex={ici || (choisie < 0 && i === 0) ? 0 : -1}
        onclick={() => choisir(i)}
        ondblclick={() => ouvrir?.(i)}
        onkeydown={(e) => touche(e, i)}
      >
        {#each colonnes as c, k (c.cle)}
          {#if k === 0}
            <th scope="row">{@render contenu(l, c, ici)}</th>
          {:else}
            <td class={{ droite: c.droite }}>{@render contenu(l, c, ici)}</td>
          {/if}
        {/each}
      </tr>
    {/each}
  </tbody>
</table>

<style>
  table {
    width: 100%;
    table-layout: fixed;
    border-collapse: separate;
    border-spacing: 0;
    overflow: clip;
  }
  th,
  td {
    box-sizing: border-box;
    text-align: left;
    white-space: nowrap;
    padding: 0 0 0 var(--marge);
  }
  th:first-child {
    padding-left: var(--retrait);
  }
  .droite {
    text-align: right;
    padding-right: 10px;
  }
  thead th {
    padding-bottom: 7px;
    font-size: 11px;
    font-weight: 600;
    color: var(--legende);
    border-bottom: 1px solid var(--filet);
  }
  tbody tr {
    cursor: pointer;
  }
  tbody th,
  tbody td {
    border-bottom: 1px solid color-mix(in srgb, var(--filet) 70%, var(--panneau));
  }
  tbody tr:last-child > * {
    border-bottom: 0;
  }
  tbody th {
    /* Son filet s'ajoute à sa hauteur. */
    box-sizing: content-box;
    height: var(--haut);
    font-size: 14px;
    font-weight: 600;
  }
  tbody td {
    font-size: 13px;
    color: var(--legende);
  }
  tbody tr:hover > * {
    background: color-mix(in srgb, var(--releve) 50%, transparent);
  }
  tbody .ici > *,
  tbody .ici:hover > * {
    background: color-mix(in srgb, var(--piste) var(--force), var(--panneau));
    border-bottom: 0;
  }
  .ici th {
    color: var(--blanc);
    border-radius: 8px 0 0 8px;
  }
  .ici td {
    color: var(--texte);
  }
  .ici > :last-child {
    border-radius: 0 8px 8px 0;
  }
  tr:focus-visible {
    outline-offset: -2px;
    border-radius: 8px;
  }
</style>

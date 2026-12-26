<script lang="ts">
  // Le centre d'un kit (S300 ; le() d'outils/maquettes_batterie/ecrans.js) : ses pièces, chacune à la place que dit
  // modes.taille.futs. Une pièce est <pièce>/Piece.svelte : elle se trouve seule ; tant qu'elle manque, sa place reste
  // vide. « Kits » prend la place des lignes et de la loupe, « Shape » tasse les lignes et prend celle de la loupe. Le mode
  // d'emploi : modes/LISEZMOI.md, « Poser une pièce d'un kit ».
  import { Carte } from '../../../composants/grille';
  import { futs, type VueDesFuts } from '../../../etat/futs.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import type { PieceDesFuts } from '../../taille';
  import { pieceDesFuts } from '../../trouver';

  const PIECES: Readonly<Record<VueDesFuts, readonly PieceDesFuts[]>> = {
    lignes: ['tete', 'lignes', 'loupe', 'pied'],
    kits: ['tete', 'kits', 'pied'],
    forme: ['tete', 'lignes', 'forme', 'pied'],
  };

  const t = $derived(modes.taille.futs);
  const pieces = $derived(PIECES[futs.vue].map((nom) => ({ nom, Piece: pieceDesFuts(nom), p: t.pieces[nom] })));
</script>

<Carte souple>
  {#each pieces as { nom, Piece, p } (nom)}
    <div
      class="piece"
      data-piece={nom}
      style:left="{t.marges[0] + p.x}px"
      style:top="{t.marges[1] + p.y}px"
      style:width="{p.largeur}px"
      style:height="{p.hauteur}px"
    >
      {#if Piece}<Piece />{/if}
    </div>
  {/each}
</Carte>

<style>
  /* À sa place exacte : une pièce s'y dessine sans rien recalculer. Ce qui déborde un peu (une poignée, un cadre) se
     voit : rien ne coupe. */
  .piece {
    position: absolute;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
  }
</style>

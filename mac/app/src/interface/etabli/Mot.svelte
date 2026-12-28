<!-- Un mot au trait des écrans : en petites capitales, ou en grandes lettres (« r », leur rayon). Dans un cadre, il se
     touche ; en pointillé, c'est l'app qui propose. Les dessins écrivent en capitales, sans accent. -->
<script lang="ts">
  import { mot, type Gris } from './toile';

  interface Props {
    texte: string;
    /** 0 : en petites capitales ; sinon le rayon des grandes lettres. */
    r?: number;
    /** Pixels de la page par point du dessin. */
    k?: number;
    /** De 0 à 15 : 15, ce qu'on a choisi ; 7 ou 8, ce qu'on peut choisir. */
    gris?: Gris;
    cadre?: boolean;
    propose?: boolean;
  }
  const { texte, r = 0, k = 2.4, gris = 15, cadre = false, propose = false }: Props = $props();

  let canvas = $state<HTMLCanvasElement>();
  $effect(() => {
    if (canvas !== undefined) mot(canvas, texte, { r, k, gris, cadre, tirets: propose });
  });
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
  canvas {
    display: block;
    flex: none;
    pointer-events: none;
  }
</style>

<!--
  Une toile de la taille qu'on veut : la grille est plus large qu'un écran de 2 sur 1. Elle se redessine quand ce que
  lit `dessiner` change, et rend à son parent le point touché, dans les unités du dessin.

  `dessiner` ne doit rien écrire d'un `$state` qu'il lit : les zones qu'il garde pour le doigt vont dans une variable
  ordinaire.
-->
<script lang="ts">
  import type { Fine } from '../pupitre/ecrans/toile-hd.js';
  import { pointDe, Suivi, type Geste } from './ecrans/doigt';
  import { ToileLibre } from './ecrans/toile-libre';

  interface Props {
    /** Sa place à l'écran, en points. */
    largeur: number;
    hauteur: number;
    /** Combien de points d'écran vaut une unité du dessin : la toile en a `largeur / echelle` × `hauteur / echelle`. */
    echelle: number;
    /** Peindre sur la toile, de `L` × `H` unités. */
    dessiner: (toile: Fine, L: number, H: number) => void;
    /** Un doigt tombe en (x, y), en unités du dessin : ce qu'on en fait, ou rien. */
    appui?: (x: number, y: number) => Geste | null;
    etiquette: string;
  }
  let { largeur, hauteur, echelle, dessiner, appui, etiquette }: Props = $props();

  let canvas = $state<HTMLCanvasElement>();
  let toile: ToileLibre | null = null;
  const suivi = new Suivi();

  $effect(() => {
    if (canvas === undefined || largeur <= 0 || hauteur <= 0 || echelle <= 0) return;
    toile ??= new ToileLibre(canvas);
    toile.regler(largeur, hauteur, echelle);
    dessiner(toile, largeur / echelle, hauteur / echelle);
    toile.finir();
  });

  function point(e: PointerEvent): [number, number] {
    const zone = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
    return pointDe(zone, largeur / echelle, hauteur / echelle, e.clientX, e.clientY);
  }

  function enfoncer(e: PointerEvent): void {
    if (e.button !== 0 || appui === undefined) return;
    const pris = suivi.appuyer(e.pointerId, e.clientX, e.clientY, () => appui(...point(e)));
    if (pris) (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
  }
</script>

<canvas
  bind:this={canvas}
  aria-label={etiquette}
  onpointerdown={enfoncer}
  onpointermove={(e) => suivi.glisser(e.pointerId, e.clientX, e.clientY, () => point(e))}
  onpointerup={(e) => suivi.lever(e.pointerId, false, performance.now() / 1000)}
  onpointercancel={(e) => suivi.lever(e.pointerId, true, performance.now() / 1000)}
></canvas>

<style>
  canvas {
    display: block;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
  }
</style>

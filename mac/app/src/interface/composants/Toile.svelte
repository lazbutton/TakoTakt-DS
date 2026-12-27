<script lang="ts" generics="D">
  // La toile d'un dessin : un <canvas> à la taille de ce qui l'entoure et à l'échelle de l'écran. Elle
  // se redessine quand ses données changent, quand sa taille ou la teinte de la piste change, et
  // seulement alors ; toujours dans la boucle d'image commune (boucle.ts).
  import { demander, oublier } from './boucle';
  import type { Pinceau } from './dessins';
  import { lireTeintes } from './teintes';

  interface Props {
    dessin: (p: Pinceau, donnees: D) => void;
    donnees: D;
    /** Ce que dit le dessin ; sans rien, les lecteurs d'écran le passent. */
    etiquette?: string | undefined;
  }
  let { dessin, donnees, etiquette }: Props = $props();

  let toile: HTMLCanvasElement | undefined = $state();
  let ctx: CanvasRenderingContext2D | null = null;
  let l = 0;
  let h = 0;
  let echelle = 1;

  function dessiner(): void {
    if (toile === undefined || l === 0 || h === 0) return;
    ctx ??= toile.getContext('2d');
    if (ctx === null) return;
    ctx.setTransform(echelle, 0, 0, echelle, 0, 0);
    ctx.clearRect(0, 0, toile.width / echelle, toile.height / echelle);
    dessin({ ctx, l, h, teintes: lireTeintes(toile) }, donnees);
  }

  const redessiner = (): void => demander(dessiner);

  /** La toile prend des pixels entiers : une largeur de 292,5 en a 293, le dernier à moitié caché. */
  function mesurer(el: HTMLElement): () => void {
    const observateur = new ResizeObserver(([vu]) => {
      const taille = vu?.contentBoxSize[0];
      if (toile === undefined || taille === undefined) return;
      [l, h] = [taille.inlineSize, taille.blockSize];
      // Un parent agrandi (transform: scale) se dessine à sa vraie taille.
      echelle = l === 0 ? 1 : (el.getBoundingClientRect().width / l) * devicePixelRatio;
      const [largeur, hauteur] = [Math.ceil(l * echelle - 0.01), Math.ceil(h * echelle - 0.01)];
      if (toile.width !== largeur) toile.width = largeur;
      if (toile.height !== hauteur) toile.height = hauteur;
      toile.style.width = `${largeur / echelle}px`;
      toile.style.height = `${hauteur / echelle}px`;
      demander(dessiner);
    });
    observateur.observe(el, { box: 'content-box' });
    return () => {
      observateur.disconnect();
      oublier(dessiner);
    };
  }

  $effect(() => {
    // Ces deux-là, et rien d'autre, demandent un nouveau dessin.
    void dessin;
    void donnees;
    demander(dessiner);
  });
</script>

<div {@attach mesurer}>
  <canvas
    bind:this={toile}
    role={etiquette === undefined ? undefined : 'img'}
    aria-label={etiquette}
    aria-hidden={etiquette === undefined ? 'true' : undefined}
    ontransitionrun={redessiner}
    ontransitionend={redessiner}
    ontransitioncancel={redessiner}
  ></canvas>
</div>

<style>
  div {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }
  /* Quand --piste change, cette couleur change aussi, et la transition prévient : c'est ainsi que la
     toile apprend qu'on a choisi une autre piste. Revenir aussitôt à la teinte d'avant annule la
     transition sans en lancer une autre : il faut donc écouter aussi sa fin et son annulation. */
  canvas {
    display: block;
    color: var(--piste);
    transition: color 1ms;
  }
</style>

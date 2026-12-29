<!--
  L'iPhone debout : une toile, d'un bord à l'autre, et rien d'autre (S501). Ce fichier ne fait que la poser, la mesurer,
  et lui donner les doigts et le clavier ; ce qu'elle montre est dans ecran.svelte.ts, une page dans pages/<nom>/page.ts.
  Le mode d'emploi : LISEZMOI.md.
-->
<script lang="ts">
  import { onMount } from 'svelte';

  import { atelier } from '../etat/atelier.svelte';
  import { magasin } from '../etat/magasin.svelte';
  import { annulation } from '../etabli/defaire';
  import { lumiere } from '../etabli/lumiere.svelte';
  import { BRAS } from '../textes/bras-socle';
  import { lire } from './cadre';
  import { ecran } from './ecran.svelte';
  import { bras } from './etat.svelte';
  import { rec } from './rec/rec.svelte';

  let racine: HTMLElement;
  let canvas: HTMLCanvasElement;

  function mesurer(): void {
    const marge = (cote: string): number =>
      parseFloat(getComputedStyle(racine).getPropertyValue(`padding-${cote}`)) || 0;
    ecran.mesure = { l: racine.clientWidth, h: racine.clientHeight, haut: marge('top'), bas: marge('bottom') };
  }
  const point = (e: PointerEvent): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return ecran.enUnites(e.clientX - r.left, e.clientY - r.top);
  };
  function poser(e: PointerEvent): void {
    if (e.button !== 0) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    rec.toucher(e.timeStamp);
    ecran.doigts.poser(e.pointerId, ...point(e));
  }
  function bouger(e: PointerEvent): void {
    rec.toucher(e.timeStamp);
    ecran.doigts.bouger(e.pointerId, ...point(e));
  }
  function touche(e: KeyboardEvent): void {
    const commande = e.metaKey || e.ctrlKey;
    if (commande && e.key.toLowerCase() === 'z')
      (e.shiftKey ? annulation.refaire : annulation.defaire).call(annulation);
    else if (e.code === 'Space' && !e.repeat && !commande) lire();
    else if (e.key === 'Escape') bras.fermer();
    else return;
    e.preventDefault();
  }

  // En LIVE, lire lit le morceau, scène après scène ; ce qui joue déjà continue.
  $effect(() => (bras.mode === 'live' ? atelier.menerLeMorceau() : undefined));

  onMount(() => {
    mesurer();
    const yeux = new ResizeObserver(mesurer);
    yeux.observe(racine);
    // Quoi qu'il arrive, rien ne reste tenu : l'app passée derrière, un appel, la page quittée.
    const toutLever = (): void => {
      ecran.doigts.toutLever();
      // Et la prise en cours se ferme, telle qu'elle est.
      rec.fermer();
    };
    const cachee = (): void => {
      if (document.visibilityState === 'hidden') toutLever();
    };
    // Safari ferait défiler ou grossir la page malgré « touch-action ».
    const retenir = (e: Event): void => e.preventDefault();
    window.addEventListener('blur', toutLever);
    window.addEventListener('pagehide', toutLever);
    document.addEventListener('visibilitychange', cachee);
    window.addEventListener('keydown', touche);
    canvas.addEventListener('touchmove', retenir, { passive: false });
    canvas.addEventListener('gesturestart', retenir);
    const fins = [ecran.brancher(canvas), rec.suivre(), lumiere.suivre()];
    return () => {
      toutLever();
      yeux.disconnect();
      window.removeEventListener('blur', toutLever);
      window.removeEventListener('pagehide', toutLever);
      document.removeEventListener('visibilitychange', cachee);
      window.removeEventListener('keydown', touche);
      canvas.removeEventListener('touchmove', retenir);
      canvas.removeEventListener('gesturestart', retenir);
      fins.forEach((f) => f());
    };
  });
  // L'état du moteur, sur la racine : les essais de la page l'attendent, comme sur l'établi.
  $effect(() => {
    document.documentElement.dataset['moteur'] = magasin.moteur.etat;
  });
</script>

<div bind:this={racine} class="bras" data-onglet={bras.onglet} data-feuille={bras.feuille ?? ''}>
  <canvas
    bind:this={canvas}
    aria-label="{BRAS.dit}, {atelier.titre}"
    style:filter={lumiere.filtre}
    onpointerdown={poser}
    onpointermove={bouger}
    onpointerup={(e) => ecran.doigts.lever(e.pointerId)}
    onpointercancel={(e) => ecran.doigts.lever(e.pointerId, true)}
    onlostpointercapture={(e) => ecran.doigts.lever(e.pointerId, true)}
    oncontextmenu={(e) => e.preventDefault()}
  ></canvas>
</div>

<style>
  .bras {
    position: fixed;
    inset: 0;
    z-index: 50;
    box-sizing: border-box;
    /* La toile va jusqu'aux bords ; ce qu'elle montre se tient entre les marges sûres, que lit « mesurer ». */
    padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom);
    background: #000;
    overflow: hidden;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
    overscroll-behavior: none;
    touch-action: none;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    touch-action: none;
  }
</style>

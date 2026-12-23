<script lang="ts" generics="D">
  // Une voie sous le rouleau : une barre par pas, qu'on trace à la souris. Un trait rapide ne saute aucun pas. Ce que
  // vaut une hauteur, et ce qu'un trait change : celui qui la pose le dit.
  import type { Snippet } from 'svelte';

  import { nouveauGeste, Toile } from '../../composants/grille';
  import type { Pinceau } from '../../composants/dessins';
  import { instantA, VOIE, type Temps } from './geometrie';

  interface Props {
    temps: Temps;
    /** Ce que dure un pas. */
    d: number;
    dessin: (p: Pinceau, donnees: D) => void;
    donnees: D;
    /** Ce qu'on y fait, pour la bulle. */
    dire: string;
    /** On appuie sur ce pas : vrai, c'est tout le groupe choisi qui bougera. */
    prendre: (k: number, efface: boolean) => boolean;
    /** Ces pas, à ces hauteurs (depuis le haut de la voie). */
    tracer: (points: readonly { k: number; y: number }[], geste: number, efface: boolean) => void;
    /** Tout le groupe, à cette hauteur. */
    mener: (y: number, geste: number) => void;
    enMain: (oui: boolean) => void;
    nom: Snippet;
  }
  let { temps, d, dessin, donnees, dire, prendre, tracer, mener, enMain, nom }: Props = $props();

  let trait: { geste: number; k: number; y: number; groupe: boolean; efface: boolean } | null = null;

  const place = (e: PointerEvent & { currentTarget: HTMLElement }): { k: number; y: number } => {
    const c = e.currentTarget.getBoundingClientRect();
    return { k: Math.floor(instantA(temps, e.clientX - c.left) / d), y: e.clientY - c.top };
  };
  function appuyer(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    enMain(true);
    const { k, y } = place(e);
    const efface = e.altKey;
    trait = { geste: nouveauGeste(), k, y, efface, groupe: prendre(k, efface) };
    if (trait.groupe) mener(y, trait.geste);
    else tracer([{ k, y }], trait.geste, efface);
  }
  function bouger(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (trait === null) return;
    const { k, y } = place(e);
    if (trait.groupe) {
      mener(y, trait.geste);
      return;
    }
    const n = Math.max(Math.abs(k - trait.k), 1);
    const de = trait;
    const points = Array.from({ length: n }, (_, i) => ({
      k: de.k + Math.sign(k - de.k) * (i + 1),
      y: de.y + ((y - de.y) * (i + 1)) / n,
    }));
    tracer(points, de.geste, de.efface);
    [trait.k, trait.y] = [k, y];
  }
  function lever(): void {
    trait = null;
    enMain(false);
  }
  // Quitter le lieu la main dessus : rien ne reste tenu.
  $effect(() => () => enMain(false));
</script>

<div class="voie">
  <div class="nom">{@render nom()}</div>
  <div
    class="barres"
    role="presentation"
    title={dire}
    style:height="{VOIE}px"
    onpointerdown={appuyer}
    onpointermove={bouger}
    onpointerup={lever}
    onpointercancel={lever}
  >
    <Toile {dessin} {donnees} />
  </div>
</div>

<style>
  .voie {
    display: flex;
    gap: 6px;
  }
  .nom {
    width: 72px;
    height: 26px;
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    justify-content: center;
    min-width: 0;
  }
  .barres {
    position: relative;
    flex: 1;
    min-width: 0;
    border-radius: 6px;
    overflow: hidden;
    background: var(--ecran);
    touch-action: none;
    cursor: ns-resize;
  }
</style>

<script lang="ts">
  // Ce que montre l'iPad, et où : un écran pour Compo, un pour Live. À gauche, l'iPad lui-même, vivant, dessiné par le programme
  // qui tourne sur la tablette (aquarium/ecran.ts) ; on y choisit une place, puis à droite ce qui y va. On peut aussi glisser :
  // un contenu sur une place, ou une place sur une autre, et les deux s'échangent.
  import { onMount } from 'svelte';

  import {
    cadrer,
    CONTENUS,
    D_OFFICE,
    ECRANS_DE,
    FORMES,
    hauteurDe,
    placesDe,
    poser,
    type Contenu,
    type EcranDe,
  } from '../../../aquarium/disposition';
  import type { Ecran } from '../../../aquarium/ecran';
  import { suivre } from '../../composants/boucle';
  import { Bouton, Cap, Segments } from '../../composants/grille';
  import { aquarium } from '../../etat/aquarium.svelte';
  import { modes } from '../../etat/modes.svelte';
  import { AQUARIUM } from '../../textes/aquarium';

  const T = AQUARIUM.organiser;
  const [LARGE, HAUT] = [400, 300];

  let mode = $state<EcranDe>(modes.mode);
  let voulue = $state(0);
  const d = $derived(aquarium.ecrans[mode]);
  const places = $derived(placesDe(d.forme));
  const choisie = $derived(Math.min(voulue, places.length - 1));
  const cadre = $derived(cadrer(d.forme, LARGE, HAUT));

  const mettre = (k: number, c: Contenu): void => {
    voulue = k;
    aquarium.disposer(mode, poser(d, k, c));
  };

  // Ce qu'on glisse, et la place au-dessus de laquelle il est.
  let porte = $state<Contenu | null>(null);
  let dessus = $state<number | null>(null);
  const lacher = (): void => void (porte = dessus = null);
  const glisser = (c: Contenu) => ({
    draggable: true,
    ondragstart: (e: DragEvent) => {
      porte = c;
      e.dataTransfer?.setData('text/plain', c);
    },
    ondragend: lacher,
  });

  let canvas = $state<HTMLCanvasElement>();
  onMount(() => {
    let ecran: Ecran | null = null;
    let fini = false;
    void import('../../../aquarium/ecran').then((m) => {
      if (fini || canvas === undefined) return;
      ecran = new m.Ecran(canvas);
      const f = window.devicePixelRatio || 1;
      ecran.toile.tailler(LARGE * f, HAUT * f);
    });
    const fins = [
      aquarium.apercevoir(
        () => mode,
        (x, ms) => ecran?.recevoir(x, ms),
      ),
      suivre(() => ecran?.image(performance.now())),
    ];
    return () => {
      fini = true;
      for (const f of fins) f();
      canvas?.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
    };
  });
</script>

<section>
  <div class="tete">
    <Cap>{T.titre}</Cap>
    <Segments
      neutre
      hauteur={28}
      corps={12}
      etiquette={T.titre}
      noms={ECRANS_DE.map((e) => T.ecrans[e])}
      choisi={ECRANS_DE.indexOf(mode)}
      choisir={(i) => (mode = ECRANS_DE[i] ?? 'compo')}
    />
    <span>{T.dit}</span>
  </div>

  <div class="table">
    <div class="ipad" role="group" aria-label={T.image} style:width="{LARGE}px" style:height="{HAUT}px">
      <canvas bind:this={canvas} style:width="{LARGE}px" style:height="{HAUT}px"></canvas>
      {#each places as [x, y, l], k (k)}
        {const quoi = $derived(d.cases[k] ?? 'suit')}
        <button
          type="button"
          class={{ place: true, choisie: k === choisie, dessus: dessus === k }}
          aria-label={T.place(k, T.contenus[quoi][0])}
          aria-pressed={k === choisie}
          data-sur-ipad={k}
          data-contenu={quoi}
          style:left="{cadre.gauche + x * cadre.large}px"
          style:top="{cadre.haut + y * cadre.large}px"
          style:width="{l * cadre.large}px"
          style:height="{(l * cadre.large) / 2}px"
          onclick={() => (voulue = k)}
          ondragover={(e) => {
            if (porte === null) return;
            e.preventDefault();
            dessus = k;
          }}
          ondragleave={() => dessus === k && (dessus = null)}
          ondrop={(e) => {
            e.preventDefault();
            if (porte !== null) mettre(k, porte);
            lacher();
          }}
          {...glisser(quoi)}
        ></button>
      {/each}
    </div>

    <div class="choix">
      <div class="formes" role="radiogroup" aria-label={T.forme}>
        {#each FORMES as f (f)}
          <button
            type="button"
            role="radio"
            aria-checked={f === d.forme}
            aria-label={T.formes[f]}
            title={T.formes[f]}
            data-forme={f}
            onclick={() => aquarium.disposer(mode, { ...d, forme: f })}
          >
            <svg viewBox="-0.04 {(hauteurDe(f) - 0.79) / 2 - 0.02} 1.08 0.83" aria-hidden="true">
              {#each placesDe(f) as [x, y, l] (`${x} ${y}`)}
                <rect x={x + 0.02} {y} width={l - 0.04} height={l / 2 - 0.02} rx="0.04" />
              {/each}
            </svg>
          </button>
        {/each}
        <span class="souple"></span>
        <Bouton hauteur={26} corps={12} onclick={() => aquarium.disposer(mode, D_OFFICE[mode])}>{T.remettre}</Bouton>
      </div>
      <div class="contenus" role="radiogroup" aria-label={T.contenu}>
        {#each CONTENUS as c (c)}
          {const k = $derived(d.cases.slice(0, places.length).indexOf(c))}
          <button
            type="button"
            role="radio"
            class={{ montre: k >= 0 }}
            aria-checked={k === choisie}
            data-choix={c}
            onclick={() => mettre(choisie, c)}
            {...glisser(c)}
          >
            <b>{T.contenus[c][0]}</b>
            <small>{T.contenus[c][1]}</small>
          </button>
        {/each}
      </div>
      <p>{T.consigne}</p>
    </div>
  </div>
</section>

<style>
  section {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 12px;
    padding: 14px 16px 16px;
    border-radius: 14px;
    background: var(--panneau);
  }
  .tete {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .tete span,
  p {
    flex: 1;
    margin: 0;
    font-size: 12px;
    line-height: 1.4;
    color: var(--legende);
  }
  .table {
    display: flex;
    align-items: flex-start;
    gap: 16px;
  }
  .ipad {
    position: relative;
    flex: none;
    overflow: hidden;
    border-radius: 12px;
    background: var(--nuit);
  }
  canvas {
    display: block;
  }
  .place {
    position: absolute;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 8px;
    background: none;
    cursor: grab;
  }
  .place:hover {
    border-color: var(--eteint);
  }
  .place.choisie {
    border-color: var(--legende);
  }
  .place.dessus {
    border-color: var(--blanc);
    border-style: dashed;
  }
  .choix {
    display: flex;
    flex: 1;
    min-width: 0;
    flex-direction: column;
    gap: 10px;
  }
  .formes {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .formes > button {
    width: 40px;
    height: 32px;
    padding: 3px;
    border: 1px solid transparent;
    border-radius: 8px;
    background: var(--releve);
  }
  .formes svg {
    width: 100%;
    height: 100%;
    fill: var(--eteint);
  }
  .formes > button[aria-checked='true'] {
    border-color: var(--legende);
  }
  .formes > button[aria-checked='true'] svg {
    fill: var(--blanc);
  }
  .souple {
    flex: 1;
  }
  .contenus {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  .contenus button {
    display: flex;
    min-width: 0;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    padding: 7px 10px;
    border: 1px solid transparent;
    border-radius: 9px;
    background: var(--releve);
    text-align: left;
    cursor: grab;
  }
  .contenus b {
    font-size: 13px;
    font-weight: 600;
    color: var(--legende);
  }
  .contenus .montre b {
    color: var(--blanc);
  }
  .contenus small {
    font-size: 11px;
    line-height: 1.3;
    color: var(--discret);
  }
  .contenus button[aria-checked='true'] {
    border-color: var(--legende);
  }
</style>

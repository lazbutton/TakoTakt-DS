<script lang="ts">
  // Croiser : quatre sons aux coins, le point les mêle. On le glisse ou on le pousse aux flèches ; la part d'un coin,
  // cliquée, y met le son qu'on écoute. Les coins, le mélange et les parts sont ceux de la Sonothèque ; les gestes
  // sont recopiés d'ecrans/sonotheque/Croiser.svelte, et le dessin est celui de la planche. Entrée choisit et ferme
  // la feuille (l'écran Sonothèque charge et reste).
  import { onDestroy, tick } from 'svelte';

  import { partsDuPoint } from '../../../modele';
  import { Cap } from '../../composants/grille';
  import { sonotheque as s } from '../../ecrans/sonotheque/sonotheque.svelte';
  import { SONS_COMPLET as T } from '../../textes/sons-complet';
  import type { ChoixDeSon } from '../sons/choix.svelte';
  import { abrege, auMillieme, auPoint, ecourte, sousLeDoigt } from './croiser';

  interface Props {
    choix: ChoixDeSon;
    /** La feuille a été ouverte pour croiser : le point a la main, la carte est entourée. */
    arrivee: boolean;
  }
  let { choix, arrivee }: Props = $props();

  /** La trace du point : ses dernières places. */
  const TRACE = 40;

  let zone = $state<HTMLElement>();
  let largeur = $state(262);
  let hauteur = $state(132);
  let trace = $state.raw<readonly { x: number; y: number }[]>([]);
  let glisse = false;

  const point = $derived(auPoint(s.croisement.x, s.croisement.y, largeur, hauteur));
  const poids = $derived(partsDuPoint(s.croisement.x, s.croisement.y).map((v) => Math.round(v * 100)));
  const chemin = $derived(
    trace
      .map((p, i) => {
        const q = auPoint(p.x, p.y, largeur, hauteur);
        return `${i === 0 ? 'M' : 'L'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
      })
      .join(''),
  );
  const coinsEcrits = $derived(Math.max(8, Math.floor((largeur - 30) / 14)));

  // Les sons des coins se lisent d'avance : le mélange ne les attend pas (comme dans la Sonothèque).
  $effect(() => {
    for (const c of s.coins) if (c.id !== '' && s.dejaLu(c.id) === null) void s.fichier(c.id);
  });

  $effect(() => {
    if (arrivee) void tick().then(() => zone?.focus());
  });

  function ou(e: PointerEvent & { currentTarget: Element }): [number, number] {
    const b = e.currentTarget.getBoundingClientRect();
    return sousLeDoigt(e.clientX - b.left, e.clientY - b.top, b.width, b.height);
  }
  /** L'image où le mélange du glissé se fera ; 0 : aucun n'attend. */
  let image = 0;
  function oublier(): void {
    cancelAnimationFrame(image);
    image = 0;
  }
  onDestroy(oublier);

  /** « note » : le geste est fini, le mélange se fait tout de suite et se fait entendre. */
  function aller(x: number, y: number, note: boolean): void {
    s.placerPoint(x, y);
    trace = [...trace, s.croisement].slice(-TRACE);
    if (note) {
      oublier();
      s.croiserIci(true);
    } else if (image === 0) {
      image = requestAnimationFrame(() => {
        image = 0;
        s.croiserIci(false);
      });
    }
  }
  function prendre(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus();
    glisse = true;
    trace = [s.croisement];
    aller(...ou(e), false);
  }
  function lacher(e: PointerEvent & { currentTarget: Element }): void {
    if (!glisse) return;
    glisse = false;
    aller(...ou(e), true);
  }
  function touche(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const pas: Readonly<Record<string, readonly [number, number]>> = {
      ArrowLeft: [-0.05, 0],
      ArrowRight: [0.05, 0],
      ArrowUp: [0, -0.05],
      ArrowDown: [0, 0.05],
    };
    const de = pas[e.key];
    if (de !== undefined) {
      e.preventDefault();
      aller(auMillieme(s.croisement.x + de[0]), auMillieme(s.croisement.y + de[1]), !e.repeat);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) void choix.choisir();
    }
  }
</script>

<div class={['croiser', { arrivee }]}>
  <div class="tete">
    <Cap>{T.croiser}</Cap>
    <span class="legende">{T.quatre}</span>
  </div>
  <!-- Le point se pousse aux flèches. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div
    class="zone"
    data-garde-focus
    data-croiser
    role="application"
    tabindex="0"
    aria-label={T.point(Math.round(s.croisement.x * 100), Math.round(s.croisement.y * 100))}
    bind:this={zone}
    bind:clientWidth={largeur}
    bind:clientHeight={hauteur}
    onpointerdown={prendre}
    onpointermove={(e) => {
      if (glisse) aller(...ou(e), false);
    }}
    onpointerup={lacher}
    onpointercancel={() => {
      glisse = false;
      oublier();
    }}
    onkeydown={touche}
  >
    <svg viewBox="0 0 {largeur} {hauteur}" width="100%" height="100%" aria-hidden="true">
      <line class="trait" x1={point.x} x2={point.x} y1="8" y2={hauteur - 8} />
      <line class="trait" x1="8" x2={largeur - 8} y1={point.y} y2={point.y} />
      {#if trace.length > 1}<path class="trace" d={chemin} />{/if}
      <circle class="point" cx={point.x} cy={point.y} r="9" />
      {#each s.coins as c, i (i)}
        <text
          x={i % 2 === 0 ? 12 : largeur - 12}
          y={i < 2 ? 18 : hauteur - 10}
          text-anchor={i % 2 === 0 ? 'start' : 'end'}
        >
          {ecourte(c.nom, coinsEcrits)}
        </text>
      {/each}
    </svg>
  </div>
  <div class="parts">
    {#each s.coins as c, i (i)}
      <button
        type="button"
        data-coin={i + 1}
        aria-label={T.coin(c.nom, poids[i] ?? 0)}
        title={c.nom}
        onclick={() => s.poserAuCoin(i)}
      >
        <span class="nom">{abrege(c.nom)}</span>
        <span class="part">{T.pourcent(poids[i] ?? 0)}</span>
      </button>
    {/each}
  </div>
</div>

<style>
  .croiser {
    width: 290px;
    flex: none;
    min-width: 0;
    box-sizing: border-box;
    padding: 12px 14px;
    border-radius: 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    background: var(--panneau);
  }
  .arrivee {
    box-shadow: inset 0 0 0 1.5px var(--piste);
  }
  .tete {
    display: flex;
    align-items: baseline;
    gap: 8px;
    white-space: nowrap;
  }
  .legende {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .zone {
    position: relative;
    height: 132px;
    flex: none;
    overflow: hidden;
    border-radius: 10px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
    cursor: pointer;
    touch-action: none;
  }
  .zone:focus-visible {
    outline: 1.5px solid var(--blanc);
    outline-offset: -2px;
  }
  svg {
    position: absolute;
    inset: 0;
    display: block;
  }
  .trait {
    stroke: var(--filet);
  }
  .trace {
    fill: none;
    stroke: var(--piste);
    stroke-opacity: 0.7;
    stroke-width: 1.6;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .point {
    fill: var(--blanc);
    stroke: var(--piste);
    stroke-width: 3;
  }
  text {
    fill: var(--second);
    font-size: 11px;
    font-weight: 600;
    pointer-events: none;
  }
  .parts {
    display: flex;
    justify-content: space-between;
    gap: 2px;
  }
  .parts button {
    min-width: 0;
    padding: 0;
    display: flex;
    align-items: baseline;
    gap: 2px;
    white-space: nowrap;
    overflow: hidden;
  }
  .nom {
    font-size: 10px;
    font-weight: 560;
    color: var(--legende);
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* Plus étroite, la carte range les quatre parts comme les coins : deux par deux. */
  @media (max-width: 1299px) {
    .zone {
      height: 118px;
    }
    .parts {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      column-gap: 8px;
    }
    .parts button:nth-child(even) {
      justify-content: flex-end;
    }
  }
  .part {
    font-size: 11.5px;
    font-weight: 680;
    color: var(--blanc);
  }
</style>

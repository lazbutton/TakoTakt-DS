<script lang="ts">
  // Quatre sons aux coins ; le point les mêle (ecran_croiser() des maquettes). On le glisse, ou on le pousse aux
  // flèches ; la case d'un coin y met le son qu'on écoute. Pendant un glissé, un mélange par image au plus.
  import { onDestroy } from 'svelte';

  import { partsDuPoint } from '../../../modele';
  import { Module, Plaque, Rang } from '../../composants';
  import { SONOTHEQUE as T } from '../../textes/sonotheque';
  import { sonotheque as s } from './sonotheque.svelte';

  let { hauteur }: { hauteur: number } = $props();

  /** La trace du point : ses dernières places. */
  const TRACE = 40;

  let largeur = $state(276);
  let haut = $state(156);
  let trace = $state.raw<readonly { x: number; y: number }[]>([]);
  let glisse = false;

  const boite = $derived({ x0: 12, x1: largeur - 12, y0: 34, y1: haut - 10 });
  const place = (p: { x: number; y: number }): { x: number; y: number } => ({
    x: boite.x0 + (boite.x1 - boite.x0) * p.x,
    y: boite.y0 + (boite.y1 - boite.y0) * p.y,
  });
  const point = $derived(place(s.croisement));
  const poids = $derived(partsDuPoint(s.croisement.x, s.croisement.y).map((v) => Math.round(v * 100)));
  const chemin = $derived(
    trace
      .map((p, i) => {
        const q = place(p);
        return `${i === 0 ? 'M' : 'L'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
      })
      .join(''),
  );

  function ou(e: PointerEvent & { currentTarget: Element }): [number, number] {
    const b = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - b.left) / b.width) * largeur;
    const y = ((e.clientY - b.top) / b.height) * haut;
    return [(x - boite.x0) / (boite.x1 - boite.x0), (y - boite.y0) / (boite.y1 - boite.y0)];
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
    const pas: Readonly<Record<string, readonly [number, number]>> = {
      ArrowLeft: [-0.05, 0],
      ArrowRight: [0.05, 0],
      ArrowUp: [0, -0.05],
      ArrowDown: [0, 0.05],
    };
    const de = pas[e.key];
    if (de !== undefined) {
      e.preventDefault();
      aller(s.croisement.x + de[0], s.croisement.y + de[1], !e.repeat);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      s.chargerEcoute();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      s.rendre();
    }
  }
</script>

<div class="croiser">
  <Module titre={T.croiser.titre} {hauteur}>
    {#snippet ecran()}
      <!-- Le point se pousse aux flèches. -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
      <div
        class="zone"
        role="application"
        tabindex="0"
        aria-label={T.croiser.point(Math.round(s.croisement.x * 100), Math.round(s.croisement.y * 100))}
        bind:clientWidth={largeur}
        bind:clientHeight={haut}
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
        <svg viewBox="0 0 {largeur} {haut}" width="100%" height="100%" aria-hidden="true">
          <rect
            class="fond"
            x={boite.x0}
            y={boite.y0}
            width={Math.max(0, boite.x1 - boite.x0)}
            height={Math.max(0, boite.y1 - boite.y0)}
            rx="8"
          />
          <line
            class="trait"
            x1={(boite.x0 + boite.x1) / 2}
            x2={(boite.x0 + boite.x1) / 2}
            y1={boite.y0}
            y2={boite.y1}
          />
          <line
            class="trait"
            x1={boite.x0}
            x2={boite.x1}
            y1={(boite.y0 + boite.y1) / 2}
            y2={(boite.y0 + boite.y1) / 2}
          />
          {#if trace.length > 1}<path class="trace" d={chemin} />{/if}
          <line class="vise" x1={boite.x0} x2={boite.x1} y1={point.y} y2={point.y} />
          <line class="vise" x1={point.x} x2={point.x} y1={boite.y0} y2={boite.y1} />
          <circle class="point" cx={point.x} cy={point.y} r="8" />
          {#each s.coins as c, i (i)}
            <text
              x={i % 2 === 0 ? boite.x0 + 9 : boite.x1 - 9}
              y={i < 2 ? boite.y0 + 17 : boite.y1 - 9}
              text-anchor={i % 2 === 0 ? 'start' : 'end'}
            >
              {c.nom}
            </text>
          {/each}
        </svg>
      </div>
    {/snippet}
    <Rang>
      {#each s.coins as c, i (i)}
        <div class="coin">
          <Plaque
            balise="button"
            premiere={i === 0}
            legende={c.nom}
            texte={String(poids[i] ?? 0)}
            unite="%"
            place={(poids[i] ?? 0) / 100}
            aria-label={T.croiser.coin(c.nom)}
            onclick={() => s.poserAuCoin(i)}
          />
        </div>
      {/each}
    </Rang>
  </Module>
</div>

<style>
  .croiser {
    display: flex;
    min-width: 0;
    min-height: 0;
  }
  .coin {
    flex: 1 1 18px;
    min-width: 0;
    display: flex;
  }
  /* « Brume, variation 3 » ne mord pas sur le coin d'à côté : le nom entier est sur le pad, au-dessus. */
  .coin :global(.legende) {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .zone {
    position: absolute;
    inset: 0;
    cursor: pointer;
    touch-action: none;
  }
  .zone:focus-visible {
    outline: 1.5px solid var(--blanc);
    outline-offset: -2px;
  }
  svg {
    display: block;
  }
  .fond {
    fill: var(--panneau);
  }
  .trait {
    stroke: var(--filet);
  }
  .trace {
    fill: none;
    stroke: color-mix(in srgb, var(--piste) 42%, var(--panneau));
    stroke-width: 1.6;
    stroke-linejoin: round;
  }
  .vise {
    stroke: color-mix(in srgb, var(--piste) 30%, var(--panneau));
  }
  .point {
    fill: var(--blanc);
  }
  text {
    fill: var(--texte);
    font-size: 12px;
    font-weight: 600;
    pointer-events: none;
  }
</style>

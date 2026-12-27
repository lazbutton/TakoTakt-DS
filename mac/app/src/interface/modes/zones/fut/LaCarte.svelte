<script lang="ts">
  // La carte des sons du fût choisi : les siens sont des points, on glisse entre eux, et tout ce qui est entre deux se
  // joue. Un geste vaut une annulation. Au clavier : les flèches, d'un pas ; Maj, d'un plus petit.
  import { sonsDuFut } from '../../../../modele';
  import { nouveauGeste } from '../../../composants/grille';
  import { futs } from '../../../etat/futs.svelte';
  import { FUTS_PANNEAU as T } from '../../../textes/futs-panneau';
  import { enPixels, enPlace, nomsDesVoisins } from './noms';
  import { panneau } from './panneau.svelte';

  let { dit }: { dit: string } = $props();

  const PAS = 0.04;
  const PETIT_PAS = 0.01;
  const FLECHES: Readonly<Record<string, readonly [number, number]>> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, 1],
    ArrowDown: [0, -1],
  };

  let l = $state(0);
  let h = $state(0);
  /** Le glissé en cours : son annulation. */
  let geste: number | null = $state(null);
  let duClavier = 0;

  const sons = $derived([...sonsDuFut(futs.choisi), ...panneau.miens]);
  const parts = $derived(panneau.parts);
  const ici = $derived(enPixels(panneau.place, l, h));
  const noms = $derived(l === 0 ? [] : nomsDesVoisins(parts, sons, panneau.place, l, h));

  function aller(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (geste === null) return;
    const r = e.currentTarget.getBoundingClientRect();
    const [x, y] = enPlace(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
    panneau.glisser(x, y, geste);
  }
  function lever(): void {
    if (geste === null) return;
    panneau.lacher(geste);
    geste = null;
  }
  function touche(e: KeyboardEvent): void {
    const sens = FLECHES[e.key];
    if (sens === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat || duClavier === 0) duClavier = nouveauGeste();
    const pas = e.shiftKey ? PETIT_PAS : PAS;
    panneau.avancer(sens[0] * pas, sens[1] * pas, duClavier);
  }
</script>

<div
  class="carte"
  role="slider"
  tabindex="0"
  aria-label={T.carte}
  aria-busy={panneau.attend}
  aria-valuemin="0"
  aria-valuemax="100"
  aria-valuenow={Math.round(100 * panneau.place.x)}
  aria-valuetext={dit}
  data-carte-du-fut
  data-aide="futs-carte"
  bind:clientWidth={l}
  bind:clientHeight={h}
  onpointerdown={(e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    geste = nouveauGeste();
    aller(e);
  }}
  onpointermove={aller}
  onpointerup={lever}
  onpointercancel={lever}
  onlostpointercapture={lever}
  onkeydown={touche}
>
  <svg width={l} height={h} aria-hidden="true">
    {#each [1, 2, 3] as i (i)}<line class="repere" x1={(i * l) / 4} y1="8" x2={(i * l) / 4} y2={h - 8} />{/each}
    {#each [1, 2] as i (i)}<line class="repere" x1="8" y1={(i * h) / 3} x2={l - 8} y2={(i * h) / 3} />{/each}
    {#if parts.length > 1}
      {#each parts as { son, part } (son)}
        {const la = $derived(enPixels(son, l, h))}
        <line
          class="lien"
          x1={ici[0]}
          y1={ici[1]}
          x2={la[0]}
          y2={la[1]}
          stroke-width={0.8 + 3.2 * part}
          stroke-opacity={0.25 + 0.55 * part}
        />
        <!-- prettier-ignore -->
      {/each}
    {/if}
    {#each sons as s (s)}
      {const la = $derived(enPixels(s, l, h))}
      {const joue = $derived(parts.some((p) => p.son === s))}
      <circle class={{ joue, mien: s.sorte === 'mien' }} cx={la[0]} cy={la[1]} r={joue ? 5.5 : 4} />
    {/each}
    {#each noms as n (n.nom)}<text class={{ fort: n.fort }} x={n.x} y={n.y}>{n.nom}</text>{/each}
    <circle class="ici" cx={ici[0]} cy={ici[1]} r="9.5" />
    <circle class="coeur" cx={ici[0]} cy={ici[1]} r="3" />
  </svg>
  <span class="mot haut">{T.brillant}</span>
  <span class="mot bas">{T.sombre}</span>
  <span class="mot bas droite">{T.long}</span>
</div>

<style>
  .carte {
    position: relative;
    flex: 1 1 0;
    min-height: 40px;
    max-height: 200px;
    border-radius: 12px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
    overflow: hidden;
    touch-action: none;
    cursor: crosshair;
  }
  .carte:focus-visible {
    outline: none;
    box-shadow: inset 0 0 0 1.5px var(--blanc);
  }
  svg {
    position: absolute;
    inset: 0;
    display: block;
  }
  .repere {
    stroke: color-mix(in srgb, var(--filet) 70%, var(--ecran));
    stroke-dasharray: 1 5;
  }
  .lien {
    stroke: var(--piste);
  }
  circle {
    fill: color-mix(in srgb, var(--piste) 50%, var(--ecran));
  }
  .mien {
    fill: color-mix(in srgb, var(--citron) 60%, var(--ecran));
  }
  .joue {
    fill: color-mix(in srgb, var(--piste) 85%, var(--blanc));
  }
  .mien.joue {
    fill: var(--citron);
  }
  .ici {
    fill: color-mix(in srgb, var(--piste) 25%, transparent);
    stroke: var(--blanc);
    stroke-width: 2.2;
  }
  .coeur {
    fill: var(--blanc);
  }
  text {
    font-size: 10px;
    font-weight: 640;
    fill: var(--second);
  }
  .fort {
    fill: var(--blanc);
  }
  .mot {
    position: absolute;
    left: 9px;
    pointer-events: none;
    font-size: 9.5px;
    font-weight: 640;
    letter-spacing: 0.03em;
    color: var(--discret);
  }
  .haut {
    top: 6px;
  }
  .bas {
    bottom: 6px;
  }
  .droite {
    left: auto;
    right: 9px;
  }
</style>

<script lang="ts">
  // Le grand fader Energy : la main sur l'énergie de la batterie, de −50 à +50. Son milieu est ce qui est écrit. Rien n'en
  // va au projet ; un double-clic, Suppr ou Option-clic rendent le milieu. Au clavier : les flèches, de cinq points ; Maj,
  // d'un.
  import { ENERGIE_MAX } from '../../../../modele';
  import { live } from '../../../etat/live.svelte';
  import { FUTS_ENERGIE } from '../../../textes/futs-energie';
  import { FUTS_LIVE as T } from '../../../textes/futs-live';

  let { hauteur }: { hauteur: number } = $props();

  const LARGEUR = 72;
  const MARGE = 10;
  const course = $derived(hauteur - 2 * MARGE);
  const points = $derived(Math.round(live.energie * ENERGIE_MAX));
  const y = $derived(MARGE + (course * (1 - live.energie)) / 2);
  const dite = $derived(points === 0 ? FUTS_ENERGIE.ecrit : FUTS_ENERGIE.signe(points));

  let depart: { readonly y: number; readonly energie: number } | null = null;
  let tenue = $state(false);

  function appuyer(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
    if (e.altKey) {
      live.energie = 0;
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    depart = { y: e.clientY, energie: live.energie };
    tenue = true;
  }
  function glisser(e: PointerEvent): void {
    if (depart !== null) live.energie = depart.energie + (2 * (depart.y - e.clientY)) / course;
  }
  function lever(): void {
    depart = null;
    tenue = false;
  }
  function touche(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const pas = (e.shiftKey ? 1 : 5) / ENERGIE_MAX;
    const vers = (
      {
        ArrowUp: live.energie + pas,
        ArrowRight: live.energie + pas,
        ArrowDown: live.energie - pas,
        ArrowLeft: live.energie - pas,
        Home: -1,
        End: 1,
        Delete: 0,
        Backspace: 0,
      } as Record<string, number>
    )[e.key];
    if (vers === undefined) return;
    e.preventDefault();
    live.energie = vers;
  }
</script>

<div class={['energie', { dosee: points !== 0 }]} style:width="{LARGEUR}px">
  <div
    class="fader"
    role="slider"
    tabindex="0"
    aria-label={T.main}
    aria-orientation="vertical"
    aria-valuemin={-ENERGIE_MAX}
    aria-valuemax={ENERGIE_MAX}
    aria-valuenow={points}
    aria-valuetext={dite}
    data-energie-de-la-main
    data-aide="futs-live-main"
    onpointerdown={appuyer}
    onpointermove={glisser}
    onpointerup={lever}
    onpointercancel={lever}
    onlostpointercapture={lever}
    ondblclick={() => (live.energie = 0)}
    onkeydown={touche}
  >
    <svg width={LARGEUR} height={hauteur} aria-hidden="true">
      <rect class="fond" x="33" y="8" width="5" height={hauteur - 16} rx="2.5" />
      {#each [0.25, 0.5, 0.75] as q (q)}
        {const x = $derived(q === 0.5 ? 12 : 18)}
        <line class={{ milieu: q === 0.5 }} x1={x} y1={hauteur * q} x2="26" y2={hauteur * q} />
        <line class={{ milieu: q === 0.5 }} x1="45" y1={hauteur * q} x2={71 - x} y2={hauteur * q} />
      {/each}
      <rect class="plein" x="33" y={Math.min(y, hauteur / 2)} width="5" height={Math.abs(y - hauteur / 2)} rx="2" />
      <rect class={['poignee', { tenue }]} x="17" y={y - 10} width="37" height="20" rx="5" />
      <line class="trait" x1="23" y1={y} x2="48" y2={y} />
    </svg>
  </div>
  <span class="nom">{FUTS_ENERGIE.nom}</span>
  <span class="dite">{dite}</span>
</div>

<style>
  .energie {
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    white-space: nowrap;
  }
  .fader {
    border-radius: 8px;
    cursor: ns-resize;
    touch-action: none;
  }
  .fader:focus-visible {
    outline: none;
  }
  .fader:focus-visible .poignee,
  .poignee.tenue {
    stroke: var(--blanc);
    stroke-width: 1.5;
  }
  svg {
    display: block;
  }
  .fond {
    fill: var(--ecran);
  }
  .plein {
    fill: var(--citron);
  }
  line {
    stroke: var(--creux);
    stroke-linecap: round;
  }
  .milieu {
    stroke: var(--discret);
    stroke-width: 1.5;
  }
  .poignee {
    fill: var(--ivoire);
  }
  .trait {
    stroke: var(--ivoire_ombre);
    stroke-width: 2;
  }
  .nom {
    margin-top: 2px;
    font-size: 12px;
    font-weight: 660;
    line-height: 15px;
    color: var(--texte);
  }
  .dite {
    font-size: 11px;
    font-weight: 560;
    line-height: 15px;
    color: var(--legende);
  }
  .dosee .dite {
    color: var(--citron);
  }
</style>

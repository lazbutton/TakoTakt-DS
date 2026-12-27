<script lang="ts">
  // Un fader de 0 à 100 % : la dose d'un effet du live (fader_droit() des maquettes). Ce n'est pas un réglage du
  // registre : il rend une dose de 0 à 1, que rien n'enregistre. Glisser, les flèches, Début et Fin ; Suppr le
  // remet en bas.
  interface Props {
    /** De 0 à 1. */
    dose: number;
    changer?: ((dose: number) => void) | undefined;
    etiquette: string;
    /** Ce que lit un lecteur d'écran pour la valeur. */
    dit?: string | undefined;
    hauteur?: number;
    largeur?: number;
    tenu?: boolean;
  }
  let { dose, changer, etiquette, dit, hauteur = 150, largeur = 44, tenu = false }: Props = $props();

  const course = $derived(hauteur - 16);
  const y = $derived(8 + course * (1 - dose));
  const borner = (v: number): number => Math.min(Math.max(v, 0), 1);
  let depart: { y: number; dose: number } | null = null;
  let prise = $state(false);

  function appuyer(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (e.button !== 0 || changer === undefined) return;
    e.preventDefault();
    e.currentTarget.focus();
    e.currentTarget.setPointerCapture(e.pointerId);
    depart = { y: e.clientY, dose };
  }
  function glisser(e: PointerEvent): void {
    if (depart !== null) changer?.(borner(depart.dose + (depart.y - e.clientY) / course));
  }
  function touche(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey || changer === undefined) return;
    const pas = e.shiftKey ? 0.01 : 0.05;
    const vers = (
      {
        ArrowUp: dose + pas,
        ArrowRight: dose + pas,
        ArrowDown: dose - pas,
        ArrowLeft: dose - pas,
        Home: 0,
        End: 1,
        Delete: 0,
        Backspace: 0,
      } as Record<string, number>
    )[e.key];
    if (vers === undefined) return;
    e.preventDefault();
    changer(borner(vers));
  }
</script>

<div
  class="fader"
  role="slider"
  tabindex="0"
  aria-label={etiquette}
  aria-orientation="vertical"
  aria-valuemin="0"
  aria-valuemax="100"
  aria-valuenow={Math.round(dose * 100)}
  aria-valuetext={dit}
  onpointerdown={appuyer}
  onpointermove={glisser}
  onpointerup={() => (depart = null)}
  onpointercancel={() => (depart = null)}
  onlostpointercapture={() => (depart = null)}
  onkeydown={touche}
  onfocus={() => (prise = true)}
  onblur={() => (prise = false)}
>
  <svg width={largeur} height={hauteur} viewBox="0 0 {largeur} {hauteur}" aria-hidden="true">
    <rect class="fond" x={largeur / 2 - 2} y="6" width="4" height={hauteur - 12} rx="2" />
    {#if dose > 0}<rect class="plein" x={largeur / 2 - 2} {y} width="4" height={hauteur - 6 - y} rx="2" />{/if}
    {#each [0, 1, 2, 3, 4] as k (k)}
      {const yy = $derived(8 + (course * k) / 4)}
      <line class="repere" x1={largeur / 2 - 13} y1={yy} x2={largeur / 2 - 8} y2={yy} />
    {/each}
    <rect class={['poignee', { tenu: tenu || prise }]} x={largeur / 2 - 13} y={y - 8} width="26" height="16" rx="4" />
    <line class="trait" x1={largeur / 2 - 8} y1={y} x2={largeur / 2 + 8} y2={y} />
  </svg>
</div>

<style>
  .fader {
    flex: none;
    touch-action: none;
    cursor: pointer;
    border-radius: 8px;
  }
  .fader:focus-visible {
    outline: none;
  }
  svg {
    display: block;
  }
  .fond {
    fill: var(--ecran);
  }
  .plein {
    fill: var(--piste);
  }
  .repere {
    stroke: var(--creux);
    stroke-width: 1;
    stroke-linecap: round;
  }
  .poignee {
    fill: var(--ivoire);
  }
  .poignee.tenu {
    stroke: var(--blanc);
    stroke-width: 1.5;
  }
  .trait {
    stroke: var(--ivoire_ombre);
    stroke-width: 2;
    stroke-linecap: round;
  }
</style>

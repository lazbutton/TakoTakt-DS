<script lang="ts">
  // Une source de mouvement qu'on prend : la glisser sur un réglage les lie (un fil), un clic ou Entrée la prend en
  // main, et le réglage touché ensuite la reçoit. Ce qu'elle montre est son contenu ; « nu » : sans rien autour.
  import type { Snippet } from 'svelte';

  import { SEUIL } from '../../../../composants/gestes';
  import { SCULPTER } from '../../../../textes/sculpter';
  import { cibleSous, sculpter } from './etat.svelte';
  import { nomDeSource } from './noms';

  interface Props {
    source: string;
    children: Snippet;
    nu?: boolean;
    /** Elle vient d'être lâchée ou liée (la palette se referme). */
    fini?: () => void;
  }
  let { source, children, nu = false, fini }: Props = $props();

  const nom = $derived(nomDeSource(source));
  const prise = $derived(sculpter.enMain?.source === source);
  let depart: { x: number; y: number } | null = null;
  let glisse = false;

  function appuyer(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    depart = { x: e.clientX, y: e.clientY };
    glisse = false;
  }
  function bouger(e: PointerEvent): void {
    if (depart === null) return;
    if (!glisse && Math.hypot(e.clientX - depart.x, e.clientY - depart.y) < SEUIL) return;
    glisse = true;
    sculpter.glisser(source, e.clientX, e.clientY, cibleSous(e.clientX, e.clientY));
  }
  function lever(e: PointerEvent): void {
    if (glisse) {
      const cible = cibleSous(e.clientX, e.clientY);
      if (cible === null) sculpter.lacher();
      else sculpter.lier(cible);
      fini?.();
    }
    depart = null;
  }
  function renoncer(): void {
    if (glisse) sculpter.lacher();
    depart = null;
  }
  function cliquer(): void {
    // Le clic qui suit un glissé n'en est pas un.
    if (glisse) {
      glisse = false;
      return;
    }
    sculpter.prendre(source);
    fini?.();
  }
</script>

<button
  type="button"
  class={{ nu, prise }}
  data-source={source}
  aria-label={SCULPTER.bouge.prendre(nom)}
  aria-pressed={prise}
  title={SCULPTER.bouge.prendre(nom)}
  onpointerdown={appuyer}
  onpointermove={bouger}
  onpointerup={lever}
  onpointercancel={renoncer}
  onclick={cliquer}
>
  {@render children()}
</button>

<style>
  button {
    height: 28px;
    padding: 0 10px;
    border-radius: 8px;
    background: var(--releve);
    font-size: 12px;
    font-weight: 650;
    white-space: nowrap;
    color: var(--citron);
    cursor: grab;
    touch-action: none;
  }
  button:active {
    cursor: grabbing;
  }
  button:hover {
    background: var(--survol);
  }
  .nu {
    height: auto;
    padding: 0;
    border-radius: 5px;
    background: none;
    font: inherit;
  }
  .nu:hover {
    background: none;
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--citron) 22%, var(--panneau));
  }
  .prise,
  .prise:hover {
    box-shadow: 0 0 0 1.5px var(--citron);
  }
</style>

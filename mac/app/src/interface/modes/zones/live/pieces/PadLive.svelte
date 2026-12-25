<script lang="ts">
  // Un effet du live, tant qu'on tient (pad_live() des maquettes) : à la souris il vaut 0,5 ; au clavier, Entrée ou la
  // barre d'espace, tant que la touche est enfoncée. Quoi qu'il arrive (la souris sort, la fenêtre perd la main, le
  // panneau s'en va), il se lâche.
  import type { EffetTenu } from '../../../../../modele/manettes/types';
  import { enTeinte } from '../../../../composants/grille';
  import { live } from '../../../../etat/live.svelte';
  import { JOUER } from '../../../../textes/jouer';

  let { effet, teinte }: { effet: EffetTenu; teinte: string } = $props();

  const [nom, quoi] = $derived(JOUER.live.tenus[effet]);
  const tenu = $derived(live.doses[effet] > 0);
  /** C'est nous qui le tenons, et non un contrôleur. */
  let prise = false;

  function prendre(): void {
    prise = true;
    live.tenir(effet);
  }
  function lacher(): void {
    if (!prise) return;
    prise = false;
    live.lacher(effet);
  }
  const deTenue = (e: KeyboardEvent): boolean => e.key === 'Enter' || e.key === ' ';
  $effect(() => lacher);
</script>

<svelte:window onblur={lacher} />

<button
  type="button"
  class={{ tenu }}
  style={enTeinte(teinte)}
  aria-label={JOUER.live.tenir(nom, quoi)}
  aria-pressed={tenu}
  data-effet={effet}
  onpointerdown={(e) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    prendre();
  }}
  onpointerup={lacher}
  onpointercancel={lacher}
  onlostpointercapture={lacher}
  onkeydown={(e) => {
    if (!deTenue(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    if (!e.repeat) prendre();
  }}
  onkeyup={(e) => {
    if (deTenue(e)) lacher();
  }}
  onblur={lacher}
>
  {nom}
</button>

<style>
  button {
    --fond: color-mix(in srgb, var(--piste) 30%, var(--panneau));
    height: 42px;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 9px;
    background: var(--fond);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--blanc) 20%, var(--fond));
    color: color-mix(in srgb, var(--blanc) 45%, var(--piste));
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: -0.02em;
    white-space: nowrap;
    touch-action: none;
  }
  .tenu {
    --fond: var(--piste);
    color: var(--encre);
    outline: 2px solid var(--blanc);
    outline-offset: 1px;
  }
</style>

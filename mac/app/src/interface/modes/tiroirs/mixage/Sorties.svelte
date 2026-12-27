<script lang="ts">
  // Au bout des pistes : un filet, les deux retours et le général, dans le tiroir et dans la bande. En Expert, le nom de
  // chacun ouvre son volet, un seul à la fois ; il s'en va avec le tiroir.
  import { tick } from 'svelte';

  import { lieux } from '../../../etat/lieux.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import Bus from './Bus.svelte';

  interface Props {
    large: boolean;
    /** La course des faders du tiroir et les lignes de leur chaîne ; la bande les calcule de la hauteur. */
    course?: number | undefined;
    lignes?: number | undefined;
    retour: number;
    /** Dans la bande : leur hauteur. */
    hauteur?: number | undefined;
    /** Le général seul : à côté des huit fûts d'un kit (S324). */
    seul?: boolean;
  }
  let { large, course, lignes, retour, hauteur, seul = false }: Props = $props();

  const SORTIES = [5, 6, 7] as const;
  const GENERAL = 7;
  let deplie = $state<number | null>(null);
  // Les volets ne sont qu'à Expert (S214) : le quitter referme le sien, qui ne revient pas avec lui.
  $effect(() => {
    if (!modes.expert) deplie = null;
  });

  /** Fermé alors qu'on y était au clavier, le volet rend le focus au nom qui l'a ouvert. */
  async function deplier(tranche: number): Promise<void> {
    const dedans = document.activeElement?.closest('[data-volet]')?.parentElement;
    deplie = deplie === tranche ? null : tranche;
    if (deplie !== null || !dedans) return;
    await tick();
    dedans.querySelector<HTMLElement>('.nom')?.focus();
  }
  /** Échap ferme le volet avant le tiroir. Une saisie, un menu ou une feuille ouverts gardent la leur. */
  function toucher(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || deplie === null || lieux.feuille !== null) return;
    if (e.target instanceof Element && e.target.closest('input, [popover]') !== null) return;
    e.preventDefault();
    e.stopPropagation();
    void deplier(deplie);
  }
</script>

<svelte:window onkeydowncapture={toucher} />

<span class="filet"></span>
{#each seul ? [GENERAL] : SORTIES as t (t)}
  <Bus
    tranche={t}
    {large}
    {course}
    {lignes}
    {hauteur}
    largeur={t === GENERAL ? undefined : retour}
    deplie={deplie === t}
    deplier={() => void deplier(t)}
  />
{/each}

<style>
  .filet {
    width: 1px;
    flex: none;
    margin: 6px 0;
    background: var(--filet);
  }
</style>

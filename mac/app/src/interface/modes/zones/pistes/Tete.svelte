<script lang="ts">
  // La tête de la bande : combien de pistes, ce qui se tait et « Tout rendre », ce que règlent les faders, la scène de
  // la boucle, et le mixage. En Live, les scènes sont juste au-dessus : la leur n'est pas redite.
  import { Bouton, Cap, Segments } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { BANQUES } from '../../../etat/live.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { COMPO_PISTES as T } from '../../../textes/compo-pistes';
  import { bande, PLACES } from './bande.svelte';
  import { lesTues, toutRendre } from './gestes';
  import Scene from './Scene.svelte';

  /** Dans le tiroir du mixage, la même tête, avec « Replier ». */
  let { tiroir = false }: { tiroir?: boolean } = $props();

  const NOMS = BANQUES.map((b) => T.banques[b]);

  const tues = $derived(lesTues(atelier.projet));
  const nommer = (tranches: readonly number[]): string[] => tranches.map((t) => atelier.nomDe(t));
  const dit = $derived(T.dit(nommer(tues.seules), nommer(tues.coupees)));
  const deplie = $derived(tiroir || modes.taille.bande === 'tranches');
</script>

<div class="tete">
  <Cap>{T.titre}</Cap>
  <span class="combien">{T.combien(atelier.places.length, PLACES)}</span>
  {#if dit !== ''}
    <span class="dit" title={dit}>{dit}</span>
    <Bouton hauteur={26} corps={11} title={T.toutRendreDit} onclick={() => toutRendre()}>{T.toutRendre}</Bouton>
  {/if}
  <span class="ressort"></span>
  <span class="faders">
    <span class="quoi">{T.faders}</span>
    <Segments
      noms={NOMS}
      choisi={BANQUES.indexOf(bande.banque)}
      choisir={(rang) => (bande.banque = BANQUES[rang] ?? 'volumes')}
      etiquette={T.fadersDit}
      hauteur={26}
      corps={11}
      neutre
    />
  </span>
  <span class="filet"></span>
  {#if modes.mode === 'compo'}<Scene />{/if}
  {#if deplie}
    <span class={{ replier: true, tiroir }}>
      <Bouton icone="bas" hauteur={26} corps={11} onclick={() => modes.replierLeMixage()}>{T.replier}</Bouton>
    </span>
  {:else}
    <Bouton icone="haut" hauteur={26} corps={11} onclick={() => modes.deplierLeMixage()}>{T.mixage}</Bouton>
  {/if}
</div>

<style>
  .tete {
    height: 26px;
    flex: none;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .combien,
  .dit,
  .quoi {
    font-size: 11px;
    white-space: nowrap;
  }
  .combien {
    font-weight: 500;
    color: var(--legende);
  }
  .dit {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 600;
    color: var(--citron);
  }
  .ressort {
    flex: 1;
  }
  .faders {
    flex: none;
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .quoi {
    font-weight: 560;
    color: var(--legende);
  }
  .replier {
    display: flex;
    flex: none;
  }
  /* Dans le tiroir, « Replier » se voit : c'est le chemin du retour (la planche l'écrit en blanc). */
  .replier.tiroir :global(button) {
    color: var(--blanc);
  }
  .filet {
    width: 1px;
    height: 16px;
    flex: none;
    background: var(--filet);
  }
</style>

<script lang="ts">
  // La tête de la bande : combien de pistes, ce qui se tait et « Tout rendre », ce que règlent les faders, la scène de
  // la boucle, et le mixage. En Live, les scènes sont juste au-dessus : la leur n'est pas redite.
  // Hors Expert (S214) les faders sont des volumes : le choix ne se montre pas, et la tête ne dit leur banque que si un
  // contrôleur l'a changée, avec de quoi revenir.
  import { Bouton, Cap, Segments } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { futs } from '../../../etat/futs.svelte';
  import { BANQUES } from '../../../etat/live.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { nomDuSon } from '../../../etat/vues';
  import { COMPO_PISTES as T } from '../../../textes/compo-pistes';
  import { FUTS_MIXAGE as F } from '../../../textes/futs-mixage';
  import { SIMPLE_BANDE as S } from '../../../textes/simple-bande';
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
  {#if deplie && atelier.kit}
    <Segments
      noms={[T.titre, F.futs]}
      choisi={futs.mixage ? 1 : 0}
      choisir={(i) => (futs.mixage = i === 1)}
      etiquette={F.quoi}
      hauteur={26}
      corps={11.5}
    />
  {:else}
    <Cap>{T.titre}</Cap>
  {/if}
  <span class="combien">
    {modes.mixeLesFuts ? F.lesHuit(nomDuSon(atelier.projet, atelier.piste)) : T.combien(atelier.places.length, PLACES)}
  </span>
  {#if dit !== ''}
    <span class="dit" title={dit}>{dit}</span>
    <Bouton hauteur={26} corps={11} title={T.toutRendreDit} onclick={() => toutRendre()}>{T.toutRendre}</Bouton>
  {/if}
  <span class="ressort"></span>
  {#if modes.expert}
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
  {:else if bande.banque !== 'volumes'}
    <span class="faders" data-banque={bande.banque}>
      <span class="quoi">{T.faders}</span>
      <span class="banque">{T.banques[bande.banque]}</span>
      <Bouton
        hauteur={26}
        corps={11}
        title={S.volumesDit}
        data-aide="bande-volumes"
        onclick={() => (bande.banque = 'volumes')}
      >
        {S.volumes}
      </Bouton>
    </span>
    <span class="filet"></span>
  {/if}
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
  .banque {
    font-size: 11px;
    font-weight: 700;
    color: var(--citron);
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

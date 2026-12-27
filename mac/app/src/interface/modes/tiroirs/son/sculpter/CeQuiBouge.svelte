<script lang="ts">
  // « Ce qui bouge » (bas_sculpter() des maquettes) : les fils de la piste, et de quoi en poser. « Lier » ouvre toutes
  // les sources ; on en glisse une sur un réglage, ou on la touche puis on touche le réglage. La liste défile de côté ;
  // « Lier » reste visible au bout.
  import { NOMBRES } from '../../../../../gen/registre';
  import { Bouton, Cap } from '../../../../composants/grille';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { SCULPTER } from '../../../../textes/sculpter';
  import { sculpter } from './etat.svelte';
  import { macroDe, nomDeSource, sourcesDe } from './noms';
  import PuceDeFil from './PuceDeFil.svelte';
  import Source from './Source.svelte';

  const T = SCULPTER.bouge;
  const tranche = $derived(atelier.piste);
  const son = $derived(atelier.projet.pistes[tranche]?.son);
  const fils = $derived((son?.fils ?? []).flatMap((fil, rang) => (fil === null ? [] : [{ fil, rang }])));
  const plein = $derived(fils.length >= NOMBRES.fils);
  const enMain = $derived(sculpter.enMain);
  let ouverte = $state(false);
  let boite: HTMLElement | undefined = $state();

  const groupes = $derived.by(() => {
    const s = sourcesDe(atelier.kit);
    return [
      { nom: T.groupes.mouvement, sources: s.mouvement },
      { nom: T.groupes.jeu, sources: s.jeu },
      { nom: T.groupes.macros, sources: s.macros },
    ];
  });
  const court = (source: string): string => {
    const m = macroDe(source);
    return m === null ? nomDeSource(source) : T.macro(m + 1, son?.macros[m]?.nom ?? '');
  };

  /** La molette de la souris fait défiler la liste de côté. */
  function rouler(e: WheelEvent & { currentTarget: HTMLElement }): void {
    if (e.defaultPrevented || e.deltaX !== 0 || e.ctrlKey) return;
    e.currentTarget.scrollLeft += e.deltaY;
  }
</script>

<svelte:window
  onpointerdown={(e) => {
    if (ouverte && e.target instanceof Node && boite?.contains(e.target) !== true) ouverte = false;
  }}
  onkeydown={(e) => {
    if (!ouverte || e.key !== 'Escape' || e.defaultPrevented) return;
    e.preventDefault();
    ouverte = false;
  }}
/>

<div class="bouge" role="group" aria-label={T.titre} bind:this={boite}>
  <div class="ligne">
    <Cap>{T.titre}</Cap>
    <span class={['comment', { tient: enMain !== null }]} role="status">
      {enMain === null ? T.comment : T.enMain(nomDeSource(enMain.source))}
    </span>
  </div>
  <div class="fils" onwheel={rouler}>
    {#each fils as f (`${tranche} ${f.rang}`)}<PuceDeFil {...f} {tranche} />{:else}<span class="rien">
        {T.aucun}
      </span>{/each}
    <span class="lier">
      <Bouton
        icone="plus"
        hauteur={30}
        corps={12}
        disabled={plein}
        enfonce={ouverte}
        onclick={() => (ouverte = !ouverte)}
      >
        {T.lier}
      </Bouton>
    </span>
  </div>
  {#if ouverte}
    <!-- Pendant qu'on glisse une source, la palette s'efface : elle cacherait le réglage qu'on vise. -->
    <div class={['palette', { efface: enMain?.ou }]} role="group" aria-label={T.sources}>
      {#each groupes as g (g.nom)}
        <div class="groupe">
          <Cap taille={10.5}>{g.nom}</Cap>
          <div class="sources">
            {#each g.sources as s (s)}<Source source={s} fini={() => (ouverte = false)}>{court(s)}</Source>{/each}
          </div>
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .bouge {
    position: relative;
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .ligne {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .comment {
    font-size: 11px;
    font-weight: 500;
    white-space: nowrap;
    color: var(--legende);
  }
  .tient {
    font-weight: 650;
    color: var(--citron);
  }
  .fils {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .rien {
    align-self: center;
    font-size: 12px;
    font-weight: 500;
    color: var(--discret);
  }
  .lier {
    position: sticky;
    right: 0;
    flex: none;
    border-radius: 9px;
    box-shadow: 0 0 0 8px var(--facade);
  }
  .palette {
    position: absolute;
    z-index: 2;
    left: -4px;
    bottom: calc(100% + 20px);
    max-width: calc(100vw - 80px);
    padding: 14px 16px 16px;
    border-radius: 14px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    background: var(--panneau);
    box-shadow:
      inset 0 0 0 1px var(--creux),
      0 12px 32px var(--nuit);
  }
  .efface {
    opacity: 0;
    pointer-events: none;
  }
  .groupe {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .sources {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
</style>

<script lang="ts">
  // Sculpter : le son d'une piste, en entier (sculpter() des maquettes). En haut la piste et son son ; puis le fil du
  // son (ou le kit), qui mène aux pages ; la page ouverte ; en bas ce qui bouge et le clavier. Une page est
  // pages/<nom>/Page.svelte, trouvée seule. Le mode d'emploi, pour en écrire une : LISEZMOI.md.
  import { BATTERIE } from '../../../modele';
  import { Carte } from '../../composants/grille';
  import { atelier } from '../../etat/atelier.svelte';
  import { regarder } from '../../etat/regarder.svelte';
  import Vide from '../../fenetre/Vide.svelte';
  import { SCULPTER } from '../../textes/sculpter';
  import CeQuiBouge from './CeQuiBouge.svelte';
  import Essayer from './Essayer.svelte';
  import { sculpter } from './etat.svelte';
  import Fil from './Fil.svelte';
  import FilDuKit from './FilDuKit.svelte';
  import { nomDeSource } from './noms';
  import { pageNommee } from './pages';
  import Tete from './Tete.svelte';

  // Les ondes et les modulations de la piste : pour le fil et les jauges. Une page n'a pas à les redemander.
  regarder(() => ({ sondes: atelier.piste }));

  const Page = $derived(pageNommee(sculpter.page));
  const main = $derived(sculpter.enMain);

  // Une autre piste, une autre page : ce qu'on tenait n'y a plus sa place. En partant aussi.
  $effect(() => {
    void atelier.piste;
    void sculpter.page;
    return () => sculpter.lacher();
  });
</script>

<svelte:window
  onkeydowncapture={(e) => {
    if (sculpter.enMain === null || e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    sculpter.lacher();
  }}
  onpointerdown={(e) => {
    // Toucher ailleurs qu'un réglage ou une source, c'est renoncer.
    if (sculpter.enMain === null || !(e.target instanceof Element)) return;
    if (e.target.closest('[data-cible], [data-source]') === null) sculpter.lacher();
  }}
/>

<div class="sculpter" data-page={sculpter.page}>
  <Tete />
  {#if atelier.piste === BATTERIE}<FilDuKit />{:else}<Fil />{/if}
  <div class="page">
    {#if Page}<Page />{:else}<Vide mot={SCULPTER.vides[sculpter.page]} />{/if}
  </div>
  <Carte marge="12px 16px">
    <div class="bas"><CeQuiBouge /><Essayer /></div>
  </Carte>
  {#if main?.ou}
    <span class="suit" style:transform="translate({main.ou.x + 10}px, {main.ou.y + 10}px)">
      {nomDeSource(main.source)}
    </span>
  {/if}
</div>

<style>
  .sculpter {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .page {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    gap: 10px;
  }
  .bas {
    display: flex;
    align-items: center;
    gap: 28px;
  }
  .suit {
    position: fixed;
    z-index: 5;
    left: 0;
    top: 0;
    padding: 6px 10px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 650;
    background: var(--citron);
    color: var(--nuit);
    pointer-events: none;
  }
  @media (max-height: 820px) {
    .sculpter {
      gap: 8px;
    }
  }
</style>

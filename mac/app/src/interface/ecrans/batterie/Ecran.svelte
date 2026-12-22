<script lang="ts">
  // L'onglet Son de la batterie (page_batterie de la maquette) : la forme du son du fût choisi, ses quatre
  // modules, puis les huit fûts et leurs pas. On choisit un fût en le touchant, ou en le frappant.
  import { untrack } from 'svelte';

  import { atelier } from '../../etat/atelier.svelte';
  import { BATTERIE_TEXTES } from '../../textes/batterie';
  import { choix } from './choix.svelte';
  import Forme from './Forme.svelte';
  import Grille from './Grille.svelte';
  import ModuleFut from './ModuleFut.svelte';

  // Les hauteurs de la maquette, pour les 642 points qu'elle donne à l'écran. Une fenêtre plus basse prend
  // d'abord à la forme du son, puis aux écrans des modules, puis aux pas ; une plus haute rend aux deux premiers.
  const HAUT = 642;
  const FORME = 152;
  const DESSIN = 118;
  /** Ce qu'il y a sous l'écran d'un module : la charnière et deux rangées de cellules. */
  const FACADE = 138;

  let hauteur = $state(0);
  const manque = $derived(Math.max(0, HAUT - hauteur));
  const surplus = $derived(Math.max(0, hauteur - HAUT));
  const cede = $derived(Math.min(52, manque));
  const forme = $derived(Math.round(FORME - cede + 0.6 * surplus));
  const dessin = $derived(Math.round(DESSIN - Math.min(48, manque - cede) + 0.4 * surplus));

  // Un fût frappé (un pad, le clavier) devient celui qu'on règle.
  let frappes: readonly number[] = atelier.jeu.futs;
  $effect(() => {
    const tenus = atelier.jeu.futs;
    untrack(() => {
      const neuf = tenus.find((f) => !frappes.includes(f));
      if (neuf !== undefined) choix.fut = neuf;
      frappes = tenus;
    });
  });
</script>

<div class="ecran" aria-label={BATTERIE_TEXTES.ecran} role="region" bind:clientHeight={hauteur}>
  {#if hauteur > 0}
    <Forme fut={choix.fut} hauteur={forme} />
    <div class="modules" style:height="{dessin + FACADE}px">
      <ModuleFut fut={choix.fut} module="fut_corps" haut={dessin} />
      <ModuleFut fut={choix.fut} module="fut_claque" haut={dessin} />
      <ModuleFut fut={choix.fut} module="fut_bruit" haut={dessin} />
      <ModuleFut fut={choix.fut} module="fut_couleur" haut={dessin} />
    </div>
    <Grille />
  {/if}
</div>

<style>
  .ecran {
    flex: 1;
    min-height: 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    container: batterie / inline-size;
  }
  .modules {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    flex: none;
    margin: 10px 0;
  }
</style>

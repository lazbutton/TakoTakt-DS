<script lang="ts">
  // Le but d'un fil du suiveur, en cellule : son nom et sa quantité, qui se dose comme un réglage.
  import { ecrire, reglage, versNorme } from '../../../gen/registre';
  import { Menu, Saisie, type Changer } from '../../composants';
  import { Manette } from '../../composants/manette.svelte';
  import Plaque from '../../composants/Plaque.svelte';

  interface Props {
    legende: string;
    /** Le nom du but, et comment le dire aux lecteurs d'écran. */
    but: string;
    nom: string;
    valeur: number;
    changer: Changer;
    prendre: () => void;
    premiere?: boolean;
    tenue?: boolean;
  }
  let { legende, but, nom, valeur, changer, prendre, premiere = false, tenue = false }: Props = $props();

  const r = reglage('fil.quantite');
  const ecrit = $derived(ecrire(r, valeur));
  const manette = new Manette(() => ({ id: 'fil.quantite', valeur, changer, prendre, nom }));
  let plaque: HTMLElement | undefined = $state();

  function fermer(rendre: boolean): void {
    manette.ouverte = false;
    if (rendre) plaque?.focus();
  }
</script>

<div class="vers" data-vers={nom} {...manette.focus}>
  {#snippet texte()}{but} <span class="quantite">{ecrit.texte}</span>{/snippet}
  <Plaque
    bind:element={plaque}
    {legende}
    {texte}
    unite={ecrit.unite}
    place={versNorme(r, valeur)}
    centre={versNorme(r, 0)}
    tenue={tenue || manette.prise}
    {premiere}
    {...manette.attributs}
    {...manette.evenements}
  />
  {#if manette.ouverte && plaque}
    {#if r.genre === 'choix'}
      <Menu options={r.choix} choisi={valeur} ancre={plaque} choisir={manette.poser} {fermer} />
    {:else}
      <span class="saisie"><Saisie {r} {valeur} poser={manette.poser} {fermer} /></span>
    {/if}
  {/if}
</div>

<style>
  .vers {
    position: relative;
    flex: 1 1 18px;
    min-width: 0;
    display: flex;
    touch-action: none;
    overflow: hidden;
  }
  .quantite {
    color: var(--citron);
  }
  .saisie {
    position: absolute;
    left: 6px;
    right: 6px;
    top: 21px;
    height: 23px;
  }
</style>

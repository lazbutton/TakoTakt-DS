<script lang="ts">
  // L'écran Pas : le rouleau et les scènes à gauche ; le pas choisi et le motif à droite (page_pas des
  // maquettes). Les raccourcis qui valent où que soit le focus sont ici ; ceux du rouleau, dans le sien.
  import { untrack } from 'svelte';

  import { BATTERIE } from '../../../modele';
  import { Bouton, Module } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { nomDePiste } from '../../etat/vues';
  import { PAS } from '../../textes/pas';
  import Derriere from './Derriere.svelte';
  import { edition } from './edition.svelte';
  import MotifDePiste from './MotifDePiste.svelte';
  import Rouleau from './Rouleau.svelte';
  import Scenes from './Scenes.svelte';
  import UnPas from './UnPas.svelte';

  // Les hauteurs de la maquette, pour les 642 points qu'elle donne à l'écran. Une fenêtre plus basse prend
  // d'abord au motif, puis au pas ; une plus haute rend tout au rouleau et au motif.
  const HAUT = 642;
  const ROULEAU = 514;
  /** Le dessin du rouleau déborde d'un point sous son écran, comme sur la maquette. */
  const DEBORD = 1;
  const UN_PAS = 112;
  const MOTIF = 184;
  const UN_PAS_CEDE = 32;
  /** La façade de la batterie n'a qu'une rangée, et aucun pas choisi au-dessus. */
  const SANS_PAS = 385;

  let hauteur = $state(0);
  const manque = $derived(Math.max(0, HAUT - hauteur));
  const cede = $derived(Math.min(UN_PAS_CEDE, manque / 4));
  const batterie = $derived(atelier.piste === BATTERIE);

  $effect(() => {
    const t = edition.tete;
    untrack(() => edition.suivreLaLecture(t));
  });

  $effect.pre(() => {
    void [edition.periode, edition.partition.d];
    untrack(() => edition.revenir());
  });

  function touche(e: KeyboardEvent): void {
    if (e.defaultPrevented || batterie || e.ctrlKey || e.altKey) return;
    if (e.target instanceof HTMLElement && e.target.matches('input, textarea')) return;
    if (!e.metaKey) {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      e.preventDefault();
      if (!e.repeat) edition.effacer();
      return;
    }
    if (e.shiftKey) return;
    const faire = {
      c: () => edition.copier(),
      x: () => edition.couper(),
      v: () => edition.coller(),
      d: () => edition.dupliquer(),
      a: () => edition.toutChoisir(),
    }[e.key.toLowerCase()];
    if (faire === undefined) return;
    e.preventDefault();
    if (!e.repeat) faire();
  }
</script>

<svelte:window onkeydown={touche} />

<div class="ecran" bind:clientHeight={hauteur}>
  {#if hauteur > 0}
    <div class="gauche">
      {#if batterie}
        <Module
          titre={nomDePiste(atelier.piste)}
          allume={atelier.entendues[atelier.piste] ?? true}
          hauteur={ROULEAU + hauteur - HAUT}
        >
          {#snippet ecran()}
            <div class="batterie">
              <span>{PAS.batterie}</span>
              <Bouton onclick={() => (atelier.onglet = 'son')}>{PAS.allerALaBatterie}</Bouton>
            </div>
          {/snippet}
          <Scenes />
        </Module>
      {:else}
        <Module
          titre={nomDePiste(atelier.piste)}
          allume={atelier.entendues[atelier.piste] ?? true}
          hauteur={ROULEAU + hauteur - HAUT}
        >
          {#snippet ecran()}<Rouleau hauteur={ROULEAU + DEBORD + hauteur - HAUT} />{/snippet}
          {#snippet outils()}<Derriere />{/snippet}
          <Scenes />
        </Module>
      {/if}
    </div>
    <div class="droite">
      {#if !batterie}<UnPas hauteur={UN_PAS - cede} />{/if}
      <MotifDePiste
        hauteur={batterie ? MOTIF + SANS_PAS + hauteur - HAUT : MOTIF + Math.max(0, hauteur - HAUT) - (manque - cede)}
      />
    </div>
  {/if}
</div>

<style>
  .ecran {
    flex: 1;
    min-height: 0;
    display: flex;
    gap: 10px;
  }
  .gauche {
    flex: 1;
    min-width: 0;
    display: flex;
  }
  .droite {
    width: 292.5px;
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .batterie {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    font-size: 13px;
    color: var(--legende);
  }
</style>

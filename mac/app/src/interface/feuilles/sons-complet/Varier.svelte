<script lang="ts">
  // Varier : huit variations du son, « Encore » et l'écart. Tout vient de la Sonothèque (ce dont elles partent, la
  // graine, l'écart, ce qu'elles gardent, les faire 150 ms après un changement) ; les pads et leur dessin en barres
  // sont ceux de la feuille des sons (recopiés de feuilles/sons/Fiche.svelte).
  import { NB_VARIATIONS } from '../../../modele';
  import { Bouton, Cap } from '../../composants/grille';
  import { ECART, sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
  import { SONS_COMPLET as T } from '../../textes/sons-complet';
  import type { ChoixDeSon } from '../sons/choix.svelte';
  import Forme from '../sons/Forme.svelte';
  import { barresDeVariation, BARRES_VARIATION } from '../sons/formes';
  import Curseur from './Curseur.svelte';

  interface Props {
    choix: ChoixDeSon;
    /** La feuille a été ouverte pour varier : la carte est entourée. */
    arrivee: boolean;
  }
  let { choix, arrivee }: Props = $props();

  /** Le temps qu'une flèche tenue ne fasse rien calculer, et que l'écran se peigne (comme dans la Sonothèque). */
  const APRES_MS = 150;

  const son = $derived(sonotheque.depart.son);
  const pads = $derived(Array.from({ length: NB_VARIATIONS }, (_, i) => sonotheque.variations[i] ?? null));
  const enAttente = $derived(!sonotheque.variationsAJour);

  $effect(() => {
    if (sonotheque.variationsAJour) return;
    void sonotheque.recette;
    const apres = setTimeout(() => sonotheque.faireVariations(), APRES_MS);
    return () => clearTimeout(apres);
  });
</script>

<div class={['varier', { arrivee: arrivee && choix.cible === 'variations' }]}>
  <div class="tete">
    <Cap>{T.varier}</Cap>
    <span class="legende">{T.huit}</span>
    <span class="ressort"></span>
    <Bouton icone="de" hauteur={24} corps={11} onclick={() => sonotheque.encore()}>{T.encore}</Bouton>
  </div>
  <div class={['pads', { enAttente }]} role="group" aria-label={T.variations} aria-busy={enAttente}>
    {#each pads as v, i (i)}
      {const tenu = $derived(v !== null && sonotheque.ecoute?.son === v)}
      <button
        type="button"
        class={{ tenu }}
        data-variation={i + 1}
        aria-label={T.variation(i + 1)}
        aria-pressed={tenu}
        disabled={enAttente || v === null}
        onclick={(e) => {
          choix.essayerVariation(i);
          if (e.detail >= 2) void choix.choisir();
        }}
      >
        <Forme
          valeurs={v === null ? Array.from({ length: BARRES_VARIATION }, () => 0) : barresDeVariation(v, son)}
          largeur={46}
          hauteur={20}
        />
      </button>
    {/each}
  </div>
  <div class="ecart">
    <span class="nom">{T.ecart}</span>
    <Curseur
      nom="ecart"
      etiquette={T.ecart}
      texte={T.pourcent(sonotheque.ecart)}
      valeur={sonotheque.ecart}
      min={ECART.min}
      max={ECART.max}
      largeur={110}
      changer={(v) => (sonotheque.ecart = v)}
    />
    <span class="ressort"></span>
    <span class="valeur">{T.pourcent(sonotheque.ecart)}</span>
  </div>
</div>

<style>
  .varier {
    flex: 1;
    min-width: 0;
    box-sizing: border-box;
    padding: 12px 14px;
    border-radius: 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    background: var(--panneau);
  }
  .arrivee {
    box-shadow: inset 0 0 0 1.5px var(--piste);
  }
  .tete {
    display: flex;
    align-items: center;
    gap: 8px;
    white-space: nowrap;
  }
  .legende {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .ressort {
    flex: 1;
  }
  .pads {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  .pads button {
    height: 40px;
    min-width: 0;
    padding: 0;
    overflow: hidden;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--piste);
    background: color-mix(in srgb, var(--piste) 16%, var(--panneau));
  }
  .pads button:hover:enabled {
    background: color-mix(in srgb, var(--piste) 30%, var(--panneau));
  }
  .pads button.tenu {
    color: var(--blanc);
    background: color-mix(in srgb, var(--piste) 50%, var(--panneau));
    outline: 2px solid var(--blanc);
    outline-offset: 1px;
  }
  .enAttente {
    opacity: 0.4;
  }
  .ecart {
    height: 34px;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .nom {
    width: 64px;
    flex: none;
    font-size: 12px;
    font-weight: 560;
    color: var(--legende);
  }
  .valeur {
    font-size: 12px;
    font-weight: 620;
    color: var(--texte);
    white-space: nowrap;
  }
</style>

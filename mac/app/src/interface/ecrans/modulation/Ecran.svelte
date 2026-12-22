<script lang="ts">
  // L'écran Modulation d'une piste : un LFO, le suiveur et le fil choisi en haut ; la grille des modulations
  // dessous. La batterie n'a ni LFO ni grille (ses fûts se règlent dans Son) : il lui reste le suiveur.
  import { BATTERIE } from '../../../modele';
  import { atelier } from '../../etat/atelier.svelte';
  import { Garde, parmi } from '../../etat/garder';
  import { regarder } from '../../etat/regarder.svelte';
  import { MODULATION as T } from '../../textes/modulation';
  import Grille from './Grille.svelte';
  import Lfo from './Lfo.svelte';
  import Lien from './Lien.svelte';
  import { colonnesDe, filsAilleurs, lfoDe, lignesDe, MACROS_SOURCES, nomDeSource, premierFil } from './lois';
  import Suiveur from './Suiveur.svelte';

  const tranche = $derived(atelier.piste);
  const son = $derived(atelier.projet.pistes[tranche]?.son);
  const fils = $derived(son?.fils ?? []);
  const macros = $derived(son?.macros ?? []);
  const colonnes = $derived(colonnesDe(tranche));

  regarder(() => ({ sondes: tranche }));

  /** Le croisement choisi sur la grille, d'une piste ; sans choix, son premier fil. */
  let choix = $state.raw<{ tranche: number; source: string; cible: string } | null>(null);
  const selection = $derived.by(() => {
    if (choix?.tranche === tranche) return choix;
    const f = premierFil(fils, colonnes);
    return { tranche, source: f?.source ?? 'lfo1', cible: f?.cible ?? 'filtre1.coupure' };
  });

  /** Le LFO montré, par piste : celui qu'on a choisi, sinon celui du croisement. */
  let lfos = $state.raw<Readonly<Record<number, number>>>({});
  const lfo = $derived(lfos[tranche] ?? lfoDe(selection.source) ?? 1);

  function choisir(source: string, cible: string): void {
    lfos = { ...lfos, [tranche]: lfoDe(source) ?? lfo };
    choix = { tranche, source, cible };
  }

  /** Les sources, ou les macros : gardé avec le projet. */
  const vue = new Garde('modulation.vue', 0, parmi(2));
  const lignes = $derived(vue.v === 0 ? lignesDe(fils, `lfo${lfo}`) : MACROS_SOURCES);
  const ailleurs = $derived(filsAilleurs(fils, colonnes));

  const nomSource = $derived.by(() => {
    const macro = /^macro([1-8])$/.exec(selection.source);
    if (macro === null) return nomDeSource(selection.source);
    const n = Number(macro[1]);
    return macros[n - 1]?.nom || T.grille.macro(n);
  });

  // Une fenêtre basse : les écrans des modules se tassent, la grille garde ses lignes.
  let fenetre = $state(900);
  const basse = $derived(fenetre < 860);
  const hauteur = $derived(basse ? 92 : 122);
</script>

<svelte:window bind:innerHeight={fenetre} />

<div class="modulation" aria-label={T.ecran} role="region">
  <div class={['haut', { basse }]}>
    {#if tranche === BATTERIE}
      <div class="case"><Suiveur {tranche} {hauteur} {choisir} {selection} /></div>
      <div class="batterie">
        <p class="titre">{T.batterie.titre}</p>
        <p>{T.batterie.detail}</p>
      </div>
    {:else}
      <div class="case double">
        <Lfo {tranche} numero={lfo} choisirLfo={(n) => (lfos = { ...lfos, [tranche]: n })} {hauteur} />
      </div>
      <div class="case"><Suiveur {tranche} {hauteur} {choisir} {selection} /></div>
      <div class="case">
        <Lien
          {tranche}
          source={selection.source}
          cible={selection.cible}
          {nomSource}
          {hauteur}
          garder={() => choisir(selection.source, selection.cible)}
        />
      </div>
    {/if}
  </div>
  {#if tranche !== BATTERIE}
    <Grille
      {tranche}
      {fils}
      {macros}
      {lignes}
      {ailleurs}
      vue={vue.v}
      changerVue={(v) => (vue.v = v)}
      {selection}
      {choisir}
    />
  {/if}
</div>

<style>
  .modulation {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .haut {
    flex: none;
    height: 264px;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    grid-template-rows: minmax(0, 1fr);
    gap: 10px;
  }
  .haut.basse {
    height: 234px;
  }
  .case {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    container: module / inline-size;
  }
  .double {
    grid-column: span 2;
  }
  .batterie {
    grid-column: span 3;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border-radius: 11px;
    background: var(--panneau);
    box-shadow: inset 0 1px 0 var(--filet);
    text-align: center;
    color: var(--legende);
    font-size: 13px;
  }
  .batterie p {
    margin: 0;
  }
  .titre {
    font-size: 15px;
    font-weight: 620;
    color: var(--texte);
  }
  /* Des modules étroits (la plus petite fenêtre) : les cellules se serrent au lieu de se chevaucher. */
  @container module (max-width: 260px) {
    .case:not(.double) :global(.plaque) {
      padding-inline: 4px;
    }
    .case:not(.double) :global(.valeur) {
      font-size: 13px;
    }
  }
  @container module (max-width: 500px) {
    .double :global(.plaque) {
      padding-inline: 4px;
    }
    .double :global(.valeur) {
      font-size: 13px;
    }
    /* « 1 mesure » demande plus de place que « Oui ». */
    .double :global(.cellule[data-reglage$='.division']) {
      flex-grow: 1.5 !important;
    }
  }
</style>

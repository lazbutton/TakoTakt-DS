<script lang="ts">
  // La fiche à droite : le son qu'on regarde (celui qu'on écoute, sinon celui de la piste), ses huit macros, DS ou
  // Poussé, puis Annuler et Choisir. Les variations sont à « Vary », dans le panneau du son.
  import { NOMBRES } from '../../../gen/registre';
  import { entreeDe } from '../../ecrans/sonotheque/catalogue';
  import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
  import { Bouton, Cap, Icone, Puce, Segments } from '../../composants/grille';
  import { SONOTHEQUE } from '../../textes/sonotheque';
  import { SONS_FEUILLE as T } from '../../textes/sons-feuille';
  import type { ChoixDeSon } from './choix.svelte';
  import Forme from './Forme.svelte';
  import { colonnes } from './formes';

  let { choix }: { choix: ChoixDeSon } = $props();

  const depart = $derived(sonotheque.depart);
  const son = $derived(depart.son);
  const entree = $derived(depart.id === '' ? null : entreeDe(sonotheque.entrees, depart.id));
  const forme = $derived(colonnes(sonotheque.index.find((s) => s.id === depart.id)?.forme ?? entree?.son.forme ?? []));
  const FAMILLES_DITES: Readonly<Record<string, string>> = SONOTHEQUE.familles.noms;
  const famille = $derived(FAMILLES_DITES[son.famille] ?? '');
  const mots = $derived(entree?.son.description || son.description);
  const macros = $derived(Array.from({ length: NOMBRES.macros }, (_, i) => son.son.macros[i]?.nom || T.macro(i + 1)));
  const pousse = $derived(entree !== null && entree.pousse !== null && depart.id === entree.pousse.id);
</script>

<aside aria-label={son.nom}>
  <div class="grande"><Forme valeurs={forme} largeur={190} hauteur={54} /></div>
  <div class="titre">
    <span class="nom">{son.nom}</span>
    {#if famille !== ''}<Puce teintee>{famille}</Puce>{/if}
  </div>
  <span class="mots">{mots}</span>

  <span class="cap"><Cap>{T.macros}</Cap></span>
  <ol>
    {#each macros as m, i (i)}
      <li><span class="rang">{i + 1}</span><span class="macro">{m}</span></li>
    {/each}
  </ol>

  {#if entree !== null && entree.pousse !== null}
    <div class="version">
      <span class="dit">{T.version}</span>
      <Segments
        etiquette={T.versions}
        noms={[T.ds, T.pousse]}
        choisi={pousse ? 1 : 0}
        hauteur={26}
        choisir={(rang) => choix.choisirVersion(entree, rang === 1)}
      />
    </div>
  {/if}

  <span class="ressort"></span>
  <div class="boucle">
    <span class="signe"><Icone nom="boucle" taille={14} /></span>
    <span class="phrase">{T.dansLaBoucle}</span>
  </div>
  <div class="gestes">
    <Bouton hauteur={40} onclick={() => choix.annuler()}>{T.annuler}</Bouton>
    <Bouton icone="coche" hauteur={40} corps={14} plein onclick={() => void choix.choisir()}>{T.choisir}</Bouton>
  </div>
</aside>

<style>
  aside {
    width: 264px;
    flex: none;
    min-height: 0;
    overflow-y: auto;
    box-sizing: border-box;
    padding: 16px;
    border-radius: 14px;
    display: flex;
    flex-direction: column;
    background: var(--panneau);
  }
  .grande {
    height: 84px;
    flex: none;
    margin-bottom: 12px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--piste);
    background: color-mix(in srgb, var(--piste) 22%, var(--panneau));
  }
  .titre {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .nom {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 22px;
    font-weight: 740;
    letter-spacing: -0.01em;
    color: var(--blanc);
  }
  .mots {
    margin-top: 2px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
    font-weight: 500;
    color: var(--legende);
  }
  .cap {
    margin: 14px 0 8px;
    display: flex;
  }
  ol {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 5px 10px;
  }
  li {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
  }
  .rang {
    width: 8px;
    flex: none;
    font-size: 10px;
    font-weight: 650;
    color: var(--discret);
  }
  .macro {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
    font-weight: 560;
    color: var(--second);
  }
  .ressort {
    flex: 1;
    min-height: 0;
  }
  .version {
    margin-top: 10px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .dit {
    font-size: 12px;
    font-weight: 560;
    color: var(--legende);
  }
  .boucle {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
  }
  .signe {
    display: flex;
    color: var(--vert);
  }
  .phrase {
    font-size: 11px;
    line-height: 14px;
    font-weight: 500;
    color: var(--legende);
  }
  .gestes {
    display: flex;
    gap: 8px;
  }
  /* Comme sur la planche : ce qui reste après leurs marges, partagé 1 et 1,4. */
  .gestes :global(button) {
    flex: 1 1 0;
    min-width: 0;
  }
  .gestes :global(button:last-child) {
    flex-grow: 1.4;
  }
</style>

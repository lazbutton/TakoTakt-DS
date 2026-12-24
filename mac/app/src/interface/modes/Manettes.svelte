<script lang="ts">
  // Dans la barre : les deux contrôleurs, allumés quand ils sont branchés ; un contrôleur absent n'a que son dessin
  // (manettes2() d'outils/maquettes_compo.py). Ce qu'il montre vient de lieux.manettes, que les contrôleurs
  // écrivent ; un clic ouvre la feuille des contrôleurs.
  import { Icone, Voyant, type NomIcone } from '../composants/grille';
  import { lieux } from '../etat/lieux.svelte';
  import { FENETRE } from '../textes/fenetre';

  /** Sans leurs noms : une fenêtre étroite. */
  let { court = false }: { court?: boolean } = $props();

  const T = FENETRE.barre;
  const m = $derived(lieux.manettes);
  const deux = $derived<readonly (readonly [NomIcone, string, boolean])[]>([
    ['grille', T.apc, m.apc],
    ['clavier', T.minilab, m.minilab],
  ]);
  const ensemble = $derived(m.apc && m.minilab);
  // Ici une seule piste est choisie pour tous : « liés » ou « libres » n'a plus de sens à dire.
  const dit = $derived(deux.map(([, nom, la]) => (la ? T.branche(nom) : T.absent(nom))).join('. '));
</script>

<button type="button" class="manettes" aria-label={T.manettes} title={dit} onclick={() => lieux.ouvrir('manettes')}>
  {#each deux as [icone, nom, la] (icone)}
    {#if la}
      <span class="une la">
        <Icone nom={icone} taille={14} />
        {#if !court}<span class="nom">{nom}</span>{/if}
        <Voyant teinte="vert" taille={6} />
      </span>
    {:else}
      <span class="une"><Icone nom={icone} taille={14} /></span>
    {/if}
  {/each}
  {#if ensemble}<span class={['lien', { lies: m.lies }]}><Icone nom="lien" taille={13} /></span>{/if}
</button>

<style>
  .manettes {
    display: flex;
    align-items: center;
    gap: 4px;
    flex: none;
    border-radius: 8px;
  }
  .une {
    width: 26px;
    height: 26px;
    box-sizing: border-box;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: inset 0 0 0 1px var(--filet);
    color: var(--eteint);
  }
  .une.la {
    width: auto;
    padding: 0 8px 0 7px;
    gap: 6px;
    background: var(--releve);
    box-shadow: none;
    color: var(--blanc);
  }
  .nom {
    font-size: 11px;
    font-weight: 650;
    color: var(--texte);
    white-space: nowrap;
  }
  .lien {
    color: var(--eteint);
  }
  .lien.lies {
    color: var(--vert);
  }
</style>

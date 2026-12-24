<script lang="ts">
  // Les scènes du Live, à la place de la grille : la matrice de Jouer (lieux/jouer/Matrice.svelte, importée) avec les
  // huit places du projet pour colonnes, et à droite de chaque scène « Garder ici ». Venir ici fait lire le morceau et
  // non la boucle. Ce qu'on y fait est dans gestes.ts, que les contrôleurs appellent aussi. Le mode d'emploi :
  // LISEZMOI.md.
  import { Bouton, Carte } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { dureeDuMorceau } from '../../../etat/live.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { nombreDeScenes, nomDeScene } from '../../../lieux/jouer/gestes';
  import Matrice from '../../../lieux/jouer/Matrice.svelte';
  import { COMPO_LIVE } from '../../../textes/compo-live';
  import { JOUER } from '../../../textes/jouer';
  import { colonnesDesPlaces, garder, peutGarder } from './gestes';
  import { ENTRE, MARGE, placer, TETE } from './place';

  const T = COMPO_LIVE;

  // « Lire » lit les scènes à la suite tant qu'on est ici. Une scène lancée qui attend sa mesure part même si l'on
  // repasse en Compo, comme dans la fenêtre d'aujourd'hui : changer de vue ne défait pas ce qu'on a lancé.
  $effect(() => atelier.menerLeMorceau());

  const colonnes = $derived(colonnesDesPlaces());
  const p = $derived(placer(modes.taille.zones.scenes));
  const n = $derived(nombreDeScenes());
  const prete = $derived(peutGarder());
</script>

<Carte souple marge="{MARGE}px">
  <div class={['scenes', { etroite: p.etroite }]} style:--places="{p.places}px">
    <span class="duree-du-morceau" style:left="{p.places + ENTRE}px" style:width="{p.scenes}px">
      {T.duree(JOUER.morceau.duree(dureeDuMorceau(atelier.projet)))}
    </span>
    <!-- La matrice a deux racines, sa tête et ses rangées : une boîte les tient l'une sous l'autre. -->
    <div>
      <Matrice {colonnes} largeur={p.colonne} scenes={p.scenes} hauteur={p.rangee} />
    </div>
    <div class="gardes" style:margin-top="{TETE}px">
      {#each { length: n }, k (k)}
        <span class="garde" style:height="{p.rangee}px" title={prete ? T.garder.titre : T.garder.arret}>
          <Bouton
            icone="entrer"
            hauteur={p.rangee}
            etiquette={T.garder.ici(k + 1, nomDeScene(k))}
            disabled={!prete}
            onclick={() => garder(k)}
          />
        </span>
      {/each}
    </div>
    {#if colonnes.length === 0}
      <p class="rien" style:width="{p.places}px" style:top="{TETE}px">{T.aucunePiste}</p>
    {/if}
  </div>
</Carte>

<style>
  .scenes {
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: 8px;
  }
  /* Une place libre n'a pas de case, mais elle reste : les scènes ne bougent pas quand une piste vient ou s'en va. */
  .scenes :global(.tetes),
  .scenes :global(.pads) {
    width: var(--places);
    flex: none;
  }
  /* Le repère de l'APC entoure ses huit colonnes : les huit places, prises ou libres. Seule la boîte de la matrice
     s'élargit : le cadre qu'elle porte la déborde de lui-même. */
  .scenes :global(.matrice > .repere) {
    width: var(--places) !important;
  }
  /* Son étiquette est en capitales, comme les autres repères de cette fenêtre. */
  .scenes :global(.repere .etiquette) {
    text-transform: uppercase;
  }
  /* Un nom est au projet, long ou court : il se coupe dans sa colonne, et l'aria-label de la tête le dit en entier. */
  .scenes :global(.nom) {
    max-width: 100%;
  }
  .scenes :global(.nom > span:last-child) {
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .etroite :global(.tete) {
    padding: 0 2px;
    align-items: center;
  }
  .etroite :global(.nom) {
    flex-direction: column;
    gap: 3px;
    font-size: 11.5px;
  }
  .etroite :global(.son) {
    display: none;
  }
  .gardes {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 28px;
    flex: none;
  }
  .garde {
    display: grid;
  }
  /* Une colonne étroite : le bouton n'a pas la marge qu'il prend d'après sa hauteur. */
  .garde :global(button) {
    min-width: 0;
    padding: 0 !important;
  }
  /* Sous le titre des scènes et leur compte, dans la tête de la matrice, qui est à Jouer. */
  .duree-du-morceau {
    position: absolute;
    top: 33px;
    text-align: right;
    font-size: 11px;
    font-weight: 560;
    white-space: nowrap;
    color: var(--discret);
    pointer-events: none;
  }
  .rien {
    position: absolute;
    left: 0;
    margin: 0;
    padding-top: 16px;
    text-align: center;
    font-size: 13px;
    font-weight: 560;
    color: var(--discret);
    pointer-events: none;
  }
</style>

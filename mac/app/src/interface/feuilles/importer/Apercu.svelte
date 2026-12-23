<script lang="ts">
  // Les deux écrans de la DS pour le projet regardé (S89), côte à côte : celui du haut à gauche, celui du bas à
  // droite. Ce sont les vrais, tels que les rend atelier-apercu (principal/apercu.ts) : une image de 512 × 780, deux
  // écrans de 256 × 192 au double, l'un sur l'autre, douze lignes noires entre eux (moteur/src/outils/apercu.c). Rien
  // n'est redessiné : chaque cadre montre sa part de l'image, à sa taille exacte (256 × 192) quand la carte en a la
  // place, à la moitié exacte (128 × 96) sinon. Pas de console autour : un cadre, ses coins et son filet.
  import { untrack } from 'svelte';

  import { Cap } from '../../composants/grille';
  import { imports } from '../../etat/import.svelte';
  import { APERCU as T } from '../../textes/importer-apercu';

  // Rien ne se dessine tant que la feuille ne montre pas le projet ; un seul dessin à la fois, et c'est celui qu'on
  // regarde qui suit (etat/import.svelte.ts).
  $effect(() => {
    if (imports.lecture.etat === 'lu') untrack(() => void imports.dessinerApercu());
  });

  /** L'image du projet regardé ; undefined : elle se calcule ; null : le programme n'en a pas rendu. */
  const image = $derived(imports.apercu);
  const etat = $derived(image === undefined ? 'calcul' : image === null ? 'manque' : 'pret');
</script>

<!-- La place qui reste entre les sons et le pied de la carte : sa hauteur dit la taille des écrans. -->
<div class="place">
  <div class="apercu" role="group" aria-label={T.titre} aria-busy={etat === 'calcul'} data-etat={etat}>
    <div class="textes">
      <Cap>{T.titre}</Cap>
      <p>{etat === 'manque' ? T.manque : T.quoi}</p>
    </div>
    <!-- Les cadres sont toujours là, à leur taille : rien ne saute quand l'image arrive, ni quand elle manque. -->
    {#each [T.haut, T.bas] as nom, rang (rang)}
      <span class="ecran">
        {#if typeof image === 'string'}
          <!-- Une image neuve à chaque projet, décodée dans le dessin même : jamais les écrans de l'ancien sous le
               nom du nouveau, le temps que les siens arrivent. -->
          {#key image}
            <img class={{ bas: rang === 1 }} src={image} alt={nom} decoding="sync" draggable="false" />
          {/key}
        {/if}
      </span>
    {/each}
  </div>
</div>

<style>
  .place {
    flex: 1;
    /* Les écrans à la moitié, leur filet, et de quoi respirer. */
    min-height: 110px;
    container: place / size;
    display: flex;
    align-items: flex-start;
  }
  .apercu {
    --largeur: 128px;
    --hauteur: 96px;
    flex: 1;
    min-width: 0;
    display: flex;
    gap: 12px;
    /* Au milieu de la place, mais sur un pixel entier : un écran posé à cheval sur deux lignes serait flou. */
    margin-top: round(down, calc((100cqh - var(--hauteur) - 2px) / 2), 1px);
  }
  /* La place d'un écran à sa taille, de son filet, et de six pixels de part et d'autre. */
  @container place (min-height: 206px) {
    .apercu {
      --largeur: 256px;
      --hauteur: 192px;
    }
  }
  .textes {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-top: 2px;
  }
  p {
    margin: 0;
    max-width: 260px;
    white-space: normal;
    font-size: 12.5px;
    line-height: 17px;
    font-weight: 500;
    color: var(--legende);
  }
  .ecran {
    position: relative;
    flex: none;
    width: var(--largeur);
    height: var(--hauteur);
    border: 1px solid var(--filet);
    border-radius: 9px;
    overflow: hidden;
    background: var(--ecran);
  }
  /* Pas d'image : les cadres gardent leur place, vides, sans le fond d'un écran. */
  [data-etat='manque'] .ecran {
    background: none;
  }
  /* L'image entière, à la largeur d'un écran : celui du haut en tête, celui du bas 384 + 12 lignes plus loin, soit
     une fois la hauteur d'un écran et 3/96 de plus. */
  img {
    position: absolute;
    left: 0;
    top: 0;
    display: block;
    width: var(--largeur);
    height: calc(var(--hauteur) * 780 / 384);
    /* Deux pixels de l'image pour un de l'écran, puis un pour un, ou un pour deux : jamais de lissage. */
    image-rendering: pixelated;
  }
  img.bas {
    top: calc(var(--hauteur) * -396 / 384);
  }
  /* À la moitié sur un écran qui n'a qu'un pixel par point : quatre pixels de l'image pour un de l'écran. Là seulement
     on les fond, au lieu d'en garder un sur quatre. */
  @media not (min-resolution: 2dppx) {
    @container place not (min-height: 206px) {
      img {
        image-rendering: auto;
      }
    }
  }
</style>

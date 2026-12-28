<!-- Un onglet du fil : l'écran de son étape en petit, avec ses vraies valeurs, et son nom ; un point : on y a touché. Il ne
     se redessine que si ce qu'il montre change : pendant la lecture, les six ne coûtent rien. -->
<script lang="ts">
  import { onMount } from 'svelte';

  import type { Projet } from '../../../../modele';
  import { ECRANS } from '../../../pupitre/ecrans/tous.js';
  import type { Page } from '../../../pupitre/pages';
  import { battement, type Dessinable } from '../../battement.svelte';
  import Mot from '../../Mot.svelte';
  import { icone, zoneDe } from '../../toile';

  interface Props {
    nom: string;
    dire: string;
    /** Ce qu'il montre ; null : rien que son nom. */
    page: Page | null;
    projet: Projet;
    /** C'est l'étape où l'on est. */
    ici: boolean;
    /** On a touché à ce qu'elle porte. */
    touche: boolean;
    largeur: number;
    hauteur: number;
    /** Le nom : ses pixels par point ; et de combien tout grossit. */
    k: number;
    z: number;
    /** Le nom de son étape, pour les essais. */
    etape: string;
    choisir: () => void;
  }
  const { nom, dire, page, projet, ici, touche, largeur, hauteur, k, z, etape, choisir }: Props = $props();

  const mince = $derived(hauteur < 60);
  /** La place du dessin, son nom ôté. */
  const image = $derived({ l: largeur - (mince ? 8 : 22), h: hauteur - 7 * k - (mince ? 9 : 20) });

  let canvas = $state<HTMLCanvasElement>();
  let aRefaire = true;
  const dessin: Dessinable = {
    sale: true,
    lacher() {
      if (canvas !== undefined) canvas.width = canvas.height = 0;
      aRefaire = true;
    },
    dessiner() {
      const d = battement.direct;
      if (!aRefaire || canvas === undefined || d === null) return;
      aRefaire = false;
      const ecran = page === null ? undefined : ECRANS[page.ecran];
      if (page === null || ecran === undefined) return;
      icone(canvas, ecran, page.etat(projet, d), image.l, image.h, {
        zone: zoneDe(page.ecran),
        lueur: ici ? 1 : 0.55,
        epais: largeur < 90 ? 1.15 : 1.6 * z,
      });
    },
  };
  onMount(() => battement.inscrire(dessin));
  $effect(() => {
    void [page, projet, ici, image, canvas, z];
    aRefaire = true;
    dessin.sale = true;
    battement.reveiller();
  });
</script>

<button
  type="button"
  role="tab"
  class={['onglet', { mince, touche }]}
  aria-selected={ici}
  aria-label={dire}
  data-etape={etape}
  data-touche={touche}
  style:width="{largeur}px"
  style:height="{hauteur}px"
  onclick={choisir}
>
  <canvas bind:this={canvas} aria-hidden="true"></canvas>
  <Mot texte={nom} {k} gris={ici ? 15 : 9} />
</button>

<style>
  .onglet {
    position: relative;
    display: grid;
    justify-items: center;
    justify-content: center;
    align-content: space-between;
    flex: none;
    box-sizing: border-box;
    padding: 9px 0 8px;
    border-radius: var(--etabli-coin);
  }
  .onglet:hover {
    filter: brightness(1.35);
  }
  .onglet[aria-selected='true'] {
    box-shadow: 0 0 0 2px var(--etabli-vif);
    filter: none;
  }
  .mince {
    padding: 5px 0;
  }
  /* Le câble que suit le son, d'une étape à l'autre : un trait fin entre deux dessins. */
  .onglet:not(:first-child)::before {
    content: '';
    position: absolute;
    right: calc(100% + 3px);
    top: 50%;
    width: 8px;
    height: 1px;
    background: var(--etabli-fil);
  }
  .touche::after {
    content: '';
    position: absolute;
    top: 9px;
    right: 9px;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--etabli-vif);
  }
  @media (max-height: 519px) and (orientation: landscape) {
    /* En dedans : l'onglet touche le haut de la zone, qui rognerait son cadre. */
    .onglet[aria-selected='true'] {
      box-shadow: inset 0 0 0 1.5px var(--etabli-vif);
    }
    .onglet:not(:first-child)::before {
      width: 4px;
      right: calc(100% + 1px);
    }
    .touche::after {
      top: 5px;
      right: 5px;
      width: 5px;
      height: 5px;
    }
  }
</style>

<!--
  La feuille des effets : tous, chacun par son dessin en petit, et de quoi vider la place. On en touche un, il se pose à
  la place choisie et la feuille se referme. Elle tient sans défiler, sur un téléphone à la place de la bande.
-->
<script lang="ts">
  import { atelier } from '../../../etat/atelier.svelte';
  import { etabli } from '../../../etat/etabli.svelte';
  import { EFFETS_DESSINES } from '../../../pupitre/effets';
  import { ECRANS } from '../../../pupitre/ecrans/tous.js';
  import { CHAINE as T } from '../../../textes/etabli-effects';
  import { mesure } from '../../mesure.svelte';
  import { icone, mot, toileLibre } from '../../toile';
  import { placeDe, prendre, type Chaine } from './gestes';
  import { EFFETS, effetDe, nomDe } from './loi';

  interface Props {
    chaine: Chaine;
    largeur: number;
    hauteur: number;
  }
  const { chaine, largeur, hauteur }: Props = $props();

  const COLONNES = 9;
  const RANGS = Math.ceil((EFFETS.length + 1) / COLONNES);
  const t = $derived(mesure.pour());
  const court = $derived(t.facon === 'court');

  // Sur un téléphone, tout ce qui reste jusqu'en bas de la page : la bande lui laisse sa place.
  let feuille = $state<HTMLElement>();
  let reste = $state(0);
  $effect(() => {
    const lieu = feuille?.closest<HTMLElement>('.lieu');
    if (!court || feuille === undefined || lieu === null || lieu === undefined) return;
    void [mesure.largeur, mesure.hauteur];
    const bas = lieu.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(lieu).paddingBottom) || 0);
    reste = Math.floor(bas - feuille.getBoundingClientRect().top);
  });
  const haut = $derived(court ? Math.max(reste, hauteur) : hauteur);

  const ici = $derived(effetDe(atelier.projet, chaine.tranche, placeDe(chaine))?.sorte ?? null);
  const case_ = $derived({ l: Math.floor(largeur / COLONNES), h: Math.floor(haut / RANGS) });
  const k = $derived(Math.min(court ? 1.5 : 2.2 * t.z, (case_.l - 4) / 48));
  const image = $derived({ l: case_.l - 14, h: case_.h - Math.ceil(7 * k) - 14 });

  /** La place vide : la boucle nue où pendrait un lampion. */
  function boucle(c: HTMLCanvasElement, la: boolean): void {
    const [x, y] = [image.l / 6, image.h / 6];
    const T = toileLibre(c).regler(image.l, image.h, 3);
    T.rond(x - 0.5, y - 0.5, Math.max(Math.min(6, y - 2), 1), la ? 15 : 8);
    T.finir();
  }
  function choisir(sorte: string | null): void {
    prendre(chaine, sorte);
    etabli.fermer();
  }
</script>

<div
  bind:this={feuille}
  class="effets"
  role="listbox"
  aria-label={T.feuille}
  style:height="{haut}px"
  style:grid-template-columns="repeat({COLONNES}, {case_.l}px)"
  style:grid-auto-rows="{case_.h}px"
>
  {#each [...EFFETS, null] as sorte (sorte)}
    {const la = $derived(sorte === ici)}
    {const nom = $derived(nomDe(sorte === null ? null : { sorte, reglages: {} }))}
    <button
      type="button"
      role="option"
      aria-selected={la}
      aria-label={nom}
      data-pose-effet={sorte ?? ''}
      onclick={() => choisir(sorte)}
    >
      <canvas
        aria-hidden="true"
        style:width="{image.l}px"
        style:height="{image.h}px"
        {@attach (c) => {
          const dessin = ECRANS[EFFETS_DESSINES[sorte ?? '']?.ecran ?? ''];
          if (dessin !== undefined) icone(c, dessin, {}, image.l, image.h, { epais: 1.4, lueur: la ? 1 : 0.8 });
          else boucle(c, la);
        }}
      ></canvas>
      <canvas aria-hidden="true" {@attach (c) => mot(c, nom, { k, gris: la ? 15 : 9 })}></canvas>
    </button>
  {/each}
</div>

<style>
  .effets {
    display: grid;
    justify-content: center;
    align-content: center;
    overflow: hidden;
  }
  button {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 5px;
    min-width: 0;
    border-radius: var(--etabli-coin);
  }
  button[aria-selected='true'] {
    box-shadow: inset 0 0 0 1.5px var(--etabli-vif);
  }
  button:hover {
    filter: brightness(1.35);
  }
</style>

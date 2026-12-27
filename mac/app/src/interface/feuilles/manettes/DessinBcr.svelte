<script lang="ts">
  // La BCR32, vue de dessus (bcr_dessin() des maquettes). Elle n'a aucun profil : ses commandes ne disent rien de ce
  // qui est branché ; les huit premières molettes montrent les macros de la piste choisie, le reste est le schéma.
  import type { Snippet } from 'svelte';

  import { Couronne } from '../../composants/grille';
  import { MANETTES_PAGES } from '../../textes/manettes-pages';
  import { mesuresBcr } from './mesures';

  interface Props {
    e: number;
    teinte: string;
    /** La colonne de la piste choisie (le bouton du haut allumé). */
    choisie: number;
    /** Les huit macros de cette piste : leur nom, leur place de 0 à 1. */
    macros: readonly { readonly nom: string; readonly place: number }[];
    etiquette: string;
    children?: Snippet;
  }
  let { e, teinte, choisie, macros, etiquette, children }: Props = $props();

  const T = MANETTES_PAGES.bcr;
  const m = $derived(mesuresBcr(e));
  const s = (v: number): number => v * e;
  const pas = $derived(s(54));
  const d = $derived(s(38));
  const xd = $derived(s(20) + 8 * pas + s(14));
  const huit = [0, 1, 2, 3, 4, 5, 6, 7];
  /** Les rangées de la source, du filtre et de l'enveloppe, telles que la maquette les dessine. */
  const RESTE = [
    [0.42, 0.6, 0.75, 0.3, 0.6, 0.2, 0.05, 0.35],
    [0.1, 0.58, 0.32, 0.62, 0.5, 0.12, 0.5, 0.4],
    [0.2, 0.45, 0.87, 0.4, 0.67, 0.5, 0.18, 0.24],
  ];
  const noms = $derived([macros.map((x) => x.nom), T.source, T.filtre, T.enveloppe]);
  const places = $derived([macros.map((x) => x.place), ...RESTE]);
</script>

<div
  class="bcr"
  role="img"
  aria-label={etiquette}
  data-dessin="bcr"
  style:width="{m.w}px"
  style:height="{m.h}px"
  style:border-radius="{s(14)}px"
  style:--piste="var(--{teinte})"
>
  {#each [0, 1] as r (r)}
    {#each huit as k (k)}
      <span
        class={['touche', { allume: r === 0 && k === choisie }]}
        style:left="{s(20) + k * pas + s(4)}px"
        style:top="{s(22) + r * s(26)}px"
        style:width="{s(40)}px"
        style:height="{s(17)}px"
        style:border-radius="{s(4)}px"
      ></span>
    {/each}
  {/each}
  {#each T.pages as nom, k (nom)}
    <span
      class={['touche', 'page', { allume: k === 0 }]}
      style:left="{xd + (k % 2) * s(46)}px"
      style:top="{s(22) + Math.floor(k / 2) * s(26)}px"
      style:width="{s(40)}px"
      style:height="{s(17)}px"
      style:border-radius="{s(4)}px"
      style:font-size="{s(8)}px"
    >
      {nom}
    </span>
  {/each}
  {#each places as rangee, r (r)}
    {#each rangee as place, k (k)}
      <span class="molette" style:left="{s(20) + k * pas + (pas - d) / 2}px" style:top="{m.y0 + r * m.rang}px">
        <Couronne {place} taille={d} />
      </span>
      <span
        class="nom"
        style:left="{s(20) + k * pas - s(2)}px"
        style:top="{m.y0 + r * m.rang + d + s(2)}px"
        style:width="{pas + s(4)}px"
        style:height="{s(12)}px"
        style:font-size="{s(8.6)}px"
      >
        {noms[r]?.[k] ?? ''}
      </span>
    {/each}
  {/each}
  <span
    class="ecran"
    style:left="{xd}px"
    style:top="{m.y0}px"
    style:width="{s(50)}px"
    style:height="{s(30)}px"
    style:border-radius="{s(4)}px"
    style:font-size="{s(9)}px"
  >
    {T.ecran}
  </span>
  <span class="choix" style:left="{xd + s(58)}px" style:top="{m.y0}px" style:width="{s(30)}px" style:height="{s(30)}px"
  ></span>
  {#each T.boutons as nom, k (nom)}
    <span
      class={['touche', 'bloc', { allume: nom === 'Inst', vert: nom === 'Play' }]}
      style:left="{xd + (k % 2) * s(46)}px"
      style:top="{m.y0 + s(46) + Math.floor(k / 2) * s(48)}px"
      style:width="{s(40)}px"
      style:height="{s(17)}px"
      style:border-radius="{s(4)}px"
      style:font-size="{s(7.6)}px"
    >
      {nom}
    </span>
  {/each}
  {@render children?.()}
</div>

<style>
  .bcr {
    --corps: color-mix(in srgb, var(--nuit) 66%, var(--bord));
    --bordcorps: color-mix(in srgb, var(--facade) 83%, var(--legende));
    --eteinte: color-mix(in srgb, var(--nuit) 75%, var(--discret));
    position: relative;
    flex: none;
    background: var(--corps);
    box-shadow:
      inset 0 0 0 1.5px var(--bordcorps),
      0 18px 50px color-mix(in srgb, var(--nuit) 45%, transparent);
  }
  .bcr > span {
    position: absolute;
    box-sizing: border-box;
  }
  .touche {
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--eteinte);
    box-shadow: inset 0 0 0 1px var(--bordcorps);
    font-weight: 700;
    color: var(--discret);
    white-space: nowrap;
  }
  .page {
    font-weight: 750;
  }
  .touche.allume {
    background: var(--piste);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--blanc) 25%, var(--piste));
  }
  .page.allume,
  .bloc.allume {
    background: var(--citron);
    box-shadow: inset 0 0 0 1px var(--citron);
    color: var(--nuit);
  }
  .bloc.vert {
    background: var(--vert);
    box-shadow: inset 0 0 0 1px var(--vert);
    color: var(--nuit);
  }
  .nom {
    display: flex;
    justify-content: center;
    font-weight: 600;
    color: var(--legende);
    white-space: nowrap;
  }
  .ecran {
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--nuit);
    box-shadow: inset 0 0 0 1px var(--bordcorps);
    font-weight: 700;
    color: var(--citron);
  }
  .choix {
    border-radius: 50%;
    background: color-mix(in srgb, var(--nuit) 27%, var(--creux));
  }
</style>

<script lang="ts">
  // Un fût à rouler : tenu, il roule en mesure, plus fort si on le prend en haut ; glisser à droite serre les coups, de 1/16
  // à 1/64. Il roule même coupé. Lâché, perdu ou caché, il s'arrête (zones/futs/tenue.svelte.ts).
  import { BATTERIE } from '../../../../modele';
  import { enTeinte } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { futs } from '../../../etat/futs.svelte';
  import { live, PAS_DE_ROULEAU } from '../../../etat/live.svelte';
  import { FUTS } from '../../../textes/futs';
  import { FUTS_LIVE as T } from '../../../textes/futs-live';
  import { Tenue } from '../futs/tenue.svelte';

  let { fut, hauteur }: { fut: number; hauteur: number } = $props();

  /** Ce qu'il faut glisser pour serrer les coups d'un cran, comme sur la ligne d'un fût (futs/lignes/Tuile.svelte). */
  const CRAN = 36;

  const pas = $derived(live.rouleDe(BATTERIE, fut));
  const muet = $derived(atelier.valeur({ tranche: BATTERIE, rang: fut, id: 'fut_jeu.muet' }) !== 0);
  let force = 100;

  const tenue = new Tenue({
    prendre: (haut) => {
      force = haut === null ? 100 : Math.round(52 + 75 * haut);
      // Un fût qu'on joue à la main est celui qu'on règle.
      if (atelier.piste === BATTERIE) futs.choisir(fut);
      live.rouler(BATTERIE, fut, 1, force);
    },
    glisser: (dx) =>
      live.rouler(BATTERIE, fut, Math.min(1 + Math.max(Math.floor(dx / CRAN), 0), PAS_DE_ROULEAU.length), force),
    lacher: () => live.rouler(BATTERIE, fut, 0),
  });
</script>

<button
  type="button"
  class={{ tenu: pas > 0, muet }}
  style={enTeinte(futs.teinte(fut))}
  style:height="{hauteur}px"
  aria-label={T.roulerUn(FUTS.nom(fut))}
  aria-pressed={pas > 0}
  data-rouler={fut}
  {...tenue.evenements}
>
  <span class="nom">{FUTS.nom(fut)}</span>
  {#if pas > 0}<span class="pas">{PAS_DE_ROULEAU[pas - 1]}</span>{/if}
</button>

<style>
  button {
    --fond: color-mix(in srgb, var(--piste) 40%, var(--panneau));
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    line-height: 1.2;
    border-radius: 10px;
    background: var(--fond);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--piste) 60%, var(--panneau));
    color: color-mix(in srgb, var(--blanc) 60%, var(--piste));
    touch-action: none;
    user-select: none;
  }
  button:hover {
    --fond: color-mix(in srgb, var(--piste) 50%, var(--panneau));
  }
  .muet {
    --fond: color-mix(in srgb, var(--piste) 14%, var(--panneau));
    color: var(--legende);
  }
  .tenu,
  .tenu:hover {
    --fond: var(--piste);
    color: var(--encre);
  }
  .nom {
    font-size: 12.5px;
    font-weight: 700;
  }
  .pas {
    font-size: 10.5px;
    font-weight: 680;
  }
</style>

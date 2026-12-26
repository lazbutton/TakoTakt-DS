<script lang="ts">
  // Un fût de la batterie à rouler : tenu, il roule à 1/16 ; glisser à droite serre les coups, jusqu'à 1/64. Il s'entend
  // même coupé. À l'arrêt, une seule frappe. Un contrôleur qui le roule le montre aussi.
  import { BATTERIE } from '../../../../modele';
  import { enTeinte } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { futs } from '../../../etat/futs.svelte';
  import { live, PAS_DE_ROULEAU } from '../../../etat/live.svelte';
  import { FUTS } from '../../../textes/futs';
  import { FUTS_LIVE as T } from '../../../textes/futs-live';
  import { Tenue } from '../futs/tenue.svelte';

  let { fut, hauteur }: { fut: number; hauteur: number } = $props();

  /** Ce qu'il faut glisser pour serrer les coups d'un cran : comme sur le pad d'une ligne (futs/lignes/Tuile.svelte). */
  const CRAN = 36;
  /** La force : plus haut dans le pad, plus fort. */
  const [DOUX, COURSE] = [52, 75];
  let force = DOUX + COURSE;

  const pas = $derived(live.rouleDe(BATTERIE, fut));
  const seTait = $derived(atelier.futsEntendus[fut] === false);
  const eclat = $derived(atelier.jeu.futs.includes(fut));

  const tenue = new Tenue({
    prendre: (haut) => {
      force = Math.round(DOUX + COURSE * (haut ?? 0.65));
      // Ce qu'on joue à la main est ce qu'on voit et ce qu'on règle, ici comme sur les lignes.
      if (atelier.piste === BATTERIE) futs.choisir(fut);
      live.rouler(BATTERIE, fut, 1, force);
    },
    glisser: (dx) => {
      const cran = Math.min(Math.max(Math.floor(dx / CRAN), 0), PAS_DE_ROULEAU.length - 1);
      live.rouler(BATTERIE, fut, 1 + cran, force);
    },
    lacher: () => live.rouler(BATTERIE, fut, 0),
  });
</script>

<button
  type="button"
  class={{ roule: pas > 0, seTait, eclat }}
  style={enTeinte(futs.teinte(fut))}
  style:height="{hauteur}px"
  aria-label={T.rouler(FUTS.nom(fut))}
  aria-pressed={pas > 0}
  data-rouler={fut}
  data-aide="futs-live-rouler"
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
    border-radius: 10px;
    background: var(--fond);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--piste) 60%, var(--panneau));
    color: color-mix(in srgb, var(--blanc) 60%, var(--piste));
    line-height: 1.2;
    touch-action: none;
  }
  .seTait {
    --fond: color-mix(in srgb, var(--piste) 14%, var(--panneau));
    color: var(--discret);
  }
  .eclat {
    --fond: color-mix(in srgb, var(--piste) 70%, var(--panneau));
  }
  .roule {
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

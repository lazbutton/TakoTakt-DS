<script lang="ts">
  // Sous les envois d'une piste : pris avant son pano (comme sur la DS) ou après. La maquette ne l'a pas : la bascule
  // tient dans l'écart entre les envois et le pano, et les cellules restent en face de celles des autres tranches.
  import { reglage } from '../../../gen/registre';
  import { Voyant } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { MIXAGE } from '../../textes/mixage';

  interface Props {
    /** 0 à 4 : une piste. */
    tranche: number;
    /** Du côté DS, la console fait ses envois elle-même : le réglage ne s'entend pas. */
    ds: boolean;
  }
  let { tranche, ds }: Props = $props();

  const R = reglage('tranche.envois_avant');
  const allume = $derived(atelier.valeur({ tranche, rang: 0, id: R.id }) !== 0);
</script>

<div class="avant">
  <button
    type="button"
    role="switch"
    aria-checked={allume}
    aria-label={R.nomLong}
    class={{ eteint: !allume, ds }}
    title={ds ? MIXAGE.ds : R.note}
    data-reglage={R.id}
    onclick={() => atelier.basculer(tranche, R.id)}
  >
    <span><Voyant {allume} taille={5} />{R.nom}</span>
  </button>
</div>

<style>
  .avant {
    position: relative;
    height: 0;
  }
  /* Elle se touche du bas des jauges au nom du pano : ni l'une ni l'autre n'y perd sa place. */
  button {
    position: absolute;
    z-index: 1;
    left: 0;
    right: 0;
    top: -3px;
    height: 14px;
    display: flex;
    align-items: flex-start;
    padding: 0 9px;
    border-radius: 4px;
    font-size: 10px;
    line-height: 10px;
    font-weight: 550;
    color: var(--second);
  }
  button > span {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-top: -1.5px;
    white-space: nowrap;
  }
  button:hover {
    color: var(--blanc);
  }
  button:focus-visible {
    outline-offset: 0;
  }
  .eteint {
    color: var(--discret);
  }
  .ds {
    opacity: 0.45;
  }
  @media (max-width: 1320px) {
    button {
      padding: 0 4px;
    }
  }
</style>

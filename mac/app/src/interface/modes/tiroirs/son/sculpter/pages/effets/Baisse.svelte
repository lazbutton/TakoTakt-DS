<script lang="ts">
  // Le rail d'une baisse, qui se remplit de haut en bas. Sans place donnée, il emplit ce qui le contient.
  import { enDb } from '../../../../../../etat/vues';
  import { partDuRail, RAIL_DB } from './baisse';

  interface Props {
    /** De combien le son est retenu, en dB. */
    db: number;
    nom: string;
  }
  let { db, nom }: Props = $props();

  const dite = $derived(enDb(Math.max(-db, -89.9)));
</script>

<span
  class="rail"
  role="meter"
  aria-label={nom}
  aria-valuemin="0"
  aria-valuemax={RAIL_DB}
  aria-valuenow={Math.min(Math.round(db * 10) / 10, RAIL_DB)}
  aria-valuetext={dite}
  title="{nom} : {dite}"
>
  <span class="part" style:transform="scaleY({partDuRail(db)})"></span>
</span>

<style>
  .rail {
    display: block;
    width: var(--epaisseur, 6px);
    height: 100%;
    border-radius: 3px;
    background: var(--rail, var(--creux));
    overflow: hidden;
  }
  .part {
    display: block;
    width: 100%;
    height: 100%;
    transform-origin: top;
    background: var(--citron);
  }
</style>

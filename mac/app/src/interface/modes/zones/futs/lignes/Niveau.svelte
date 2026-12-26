<script lang="ts">
  // Le niveau d'un fût, au bout droit de sa ligne : sa réglette, et sous elle ce qu'il joue.
  import { Glissiere } from '../../../../composants/grille';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { placeDuNiveau, SILENCE } from '../../../../etat/niveaux.svelte';
  import { FUTS } from '../../../../textes/futs';
  import { FUTS_LIGNES as T } from '../../../../textes/futs-lignes';
  import { enDb, reglerLeVolume } from './niveau';

  interface Props {
    fut: number;
    largeur: number;
    hauteur: number;
  }
  let { fut, largeur, hauteur }: Props = $props();

  const tranche = $derived(atelier.piste);
  const volume = $derived(atelier.valeur({ tranche, rang: fut, id: 'fut_couleur.volume' }));
  const niveau = $derived(placeDuNiveau(atelier.niveaux.futs[tranche]?.[fut] ?? SILENCE));

  function changer(v: number, geste?: number): void {
    const reglages = atelier.projet.pistes[tranche]?.futs[fut]?.reglages ?? {};
    atelier.faire(reglerLeVolume(tranche, fut, reglages, v), geste);
  }
</script>

<div class="niveau" data-niveau={fut} data-aide="futs-niveau" style:width="{largeur}px" style:height="{hauteur}px">
  <Glissiere
    id="fut_couleur.volume"
    valeur={volume}
    {changer}
    {largeur}
    hauteur={Math.min(hauteur - 5, 24)}
    etiquette={T.niveau(FUTS.nom(fut))}
    detail={T.db(enDb(volume))}
  />
  <span class="joue"><span style:transform="scaleX({niveau})"></span></span>
</div>

<style>
  .niveau {
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .joue {
    height: 3px;
    flex: none;
    border-radius: 2px;
    background: var(--releve);
    overflow: hidden;
  }
  .joue span {
    display: block;
    height: 100%;
    background: var(--vert);
    transform-origin: left;
    will-change: transform;
  }
</style>

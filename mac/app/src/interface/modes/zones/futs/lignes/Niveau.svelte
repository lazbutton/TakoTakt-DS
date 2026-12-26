<script lang="ts">
  // Le niveau d'un fût, au bout droit de sa ligne : sa réglette, et sous elle ce qu'il joue.
  import { aUnKit, niveauDuFut, NIVEAU_MIN, reglageDuNiveau, valeurParmi, VIDE } from '../../../../../modele';
  import { reglage } from '../../../../../gen/registre';
  import { Glissiere } from '../../../../composants/grille';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { placeDuNiveau, SILENCE } from '../../../../etat/niveaux.svelte';
  import { ecriture } from '../../grille/ecriture.svelte';
  import { pose } from '../../grille/pose.svelte';
  import { FUTS } from '../../../../textes/futs';
  import { FUTS_LIGNES as T } from '../../../../textes/futs-lignes';

  interface Props {
    fut: number;
    largeur: number;
    hauteur: number;
  }
  let { fut, largeur, hauteur }: Props = $props();

  const tranche = $derived(atelier.piste);
  const lesReglages = pose(() =>
    aUnKit(atelier.projet, tranche) ? (atelier.projet.pistes[tranche]?.futs[fut]?.reglages ?? VIDE) : VIDE,
  );
  const reglages = $derived(lesReglages.v);
  /** Un son de la DS joué tel quel a son volume à lui. */
  const id = $derived(reglageDuNiveau(reglages));
  const volume = $derived(valeurParmi(reglages, reglage(id)));
  const db = $derived(niveauDuFut(reglages));
  const tait = pose(() => ecriture.eteintes[fut] === true);
  const niveau = $derived(placeDuNiveau(atelier.niveaux.futs[tranche]?.[fut] ?? SILENCE));

  const changer = (v: number, geste?: number): void => atelier.regler({ tranche, rang: fut, id }, v, geste);
</script>

<div
  class={['niveau', { tait: tait.v }]}
  data-niveau={fut}
  data-aide="futs-niveau"
  style:width="{largeur}px"
  style:height="{hauteur}px"
>
  <Glissiere
    {id}
    valeur={volume}
    {changer}
    {largeur}
    hauteur={Math.min(hauteur - 5, 24)}
    etiquette={T.niveau(FUTS.nom(fut))}
    detail={T.db(db > NIVEAU_MIN ? db : -Infinity)}
  />
  <span class="joue"><span style:transform="scaleX({niveau})"></span></span>
</div>

<style>
  .niveau {
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  /* Coupé : sa réglette s'éteint, elle se règle toujours. */
  .tait {
    --piste: var(--eteint);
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

<script lang="ts">
  // Le pano d'une piste, et sa largeur au même endroit : les planches ne donnent que trois molettes à une tranche, et la
  // quatrième de Mixer n'a pas la place d'une couronne. Une lettre au coin, montrée au survol, échange les deux ; elle
  // reste visible tant que la largeur n'est pas à 100 % : ce qui change le son ne se cache pas.
  import { reglage } from '../../../../gen/registre';
  import { atelier } from '../../../etat/atelier.svelte';
  import Rond from './pieces/Rond.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { COMPO_SORTIES } from '../../../textes/compo-sorties';
  import { MIXER } from '../../../textes/mixer';
  import { pose } from '../../zones/grille/pose.svelte';

  interface Props {
    tranche: number;
    /** Le nom de la piste. */
    nom: string;
    pano: number;
    eteinte: boolean;
  }
  let { tranche, nom, pano, eteinte }: Props = $props();

  const R = MIXER.ronds;
  const T = COMPO_SORTIES;
  /** La largeur et sa lettre ne sont qu'à Expert (S214) : sans lui, le pano seul. */
  const largeur = pose(() =>
    modes.expert ? atelier.valeur({ tranche, rang: 0, id: 'tranche.largeur' }) : reglage('tranche.largeur').defaut,
  );
  let choisie = $state(false);
  const enLargeur = $derived(modes.expert && choisie);
  const changee = $derived(largeur.v !== reglage('tranche.largeur').defaut);
  const regler =
    (id: 'tranche.pano' | 'tranche.largeur') =>
    (v: number, geste: number): void =>
      atelier.regler({ tranche, rang: 0, id }, v, geste);
</script>

<span class="place">
  {#if enLargeur}
    <Rond
      id="tranche.largeur"
      nom={R.largeur}
      etiquette={R.avecNom(R.largeur, nom)}
      valeur={largeur.v}
      {eteinte}
      changer={regler('tranche.largeur')}
    />
  {:else}
    <Rond
      id="tranche.pano"
      nom={R.pano}
      etiquette={R.avecNom(R.pano, nom)}
      valeur={pano}
      centre
      texte={pano === 0 ? R.centre : undefined}
      {eteinte}
      changer={regler('tranche.pano')}
    />
  {/if}
  {#if modes.expert}
    <button
      type="button"
      class={{ montre: enLargeur || changee }}
      aria-label={T.montrer(enLargeur ? R.pano : R.largeur, nom)}
      title={enLargeur ? R.pano : R.largeur}
      onclick={() => (choisie = !choisie)}
    >
      {enLargeur ? T.autre.pano : T.autre.largeur}
    </button>
  {/if}
</span>

<style>
  .place {
    position: relative;
    display: block;
  }
  button {
    position: absolute;
    top: -2px;
    right: -2px;
    width: 15px;
    height: 15px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 5px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--bord);
    font-size: 9px;
    font-weight: 780;
    color: var(--legende);
  }
  button:hover {
    color: var(--texte);
  }
  button:not(.montre) {
    opacity: 0;
  }
  .place:hover button,
  .place:focus-within button {
    opacity: 1;
  }
</style>

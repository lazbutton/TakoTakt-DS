<script lang="ts">
  // Le général sous les scènes (general_bas() des maquettes) : son fader, ses deux voies et la plus haute place
  // qu'elles ont atteinte, et la vraie crête depuis que la lecture est partie, telle que le moteur la mesure.
  import { ecrire, FINE, reglage } from '../../../gen/registre';
  import { enTeinte } from '../../composants/grille';
  import { atelier } from '../../etat/atelier.svelte';
  import { SILENCE } from '../../etat/niveaux.svelte';
  import { enDb } from '../../etat/vues';
  import { JOUER } from '../../textes/jouer';
  import Diodes from './Diodes.svelte';
  import LongFader from './LongFader.svelte';

  interface Props {
    voies: readonly { niveau: number; crete: number }[];
    largeur?: number;
    hauteur?: number;
  }
  let { voies, largeur = 228, hauteur = 168 }: Props = $props();

  const T = JOUER.faders;
  const ADRESSE = { tranche: 7, rang: 0, id: 'tranche.volume' } as const;
  const r = reglage(ADRESSE.id);
  const valeur = $derived(atelier.valeur(ADRESSE));
  const ecrit = $derived(ecrire(r, valeur));
  const crete = $derived(enDb(atelier.magasin.niveaux?.vraie_crete ?? SILENCE).split(FINE)[0] ?? '');
</script>

<div class="general" style={enTeinte('ivoire')} style:width="{largeur}px">
  <div class="nom">{T.general}</div>
  <div class="fader" style:height="{hauteur + 4}px">
    <LongFader
      id={ADRESSE.id}
      {valeur}
      {hauteur}
      etiquette={`${r.nomLong}, ${T.general}`}
      changer={(v, geste) => atelier.regler(ADRESSE, v, geste)}
    />
    {#each voies as v, i (i)}<Diodes niveau={v.niveau} crete={v.crete} hauteur={hauteur - 18} />{/each}
  </div>
  <div class="valeur">
    <span class="nombre">{ecrit.texte}{ecrit.unite === '' ? '' : FINE + ecrit.unite}</span>
    {#if crete !== ''}<span class="crete">{T.crete(crete)}</span>{/if}
  </div>
</div>

<style>
  .general {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 8px;
    white-space: nowrap;
  }
  .nom {
    height: 28px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    font-weight: 680;
    color: var(--blanc);
  }
  .fader {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }
  .valeur {
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: 8px;
  }
  .nombre {
    font-size: 13px;
    font-weight: 650;
  }
  .crete {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
</style>

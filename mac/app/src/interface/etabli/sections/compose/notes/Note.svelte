<!-- THIS NOTE : le nid. La note qu'on tient dans la grille, sinon la première du motif : sa chance, combien de fois elle se
     répète, son avance ou son retard, son glissé. Un coup d'un kit n'a pas cet écran : il le dit. -->
<script lang="ts">
  import { atelier } from '../../../../etat/atelier.svelte';
  import { surLaSection } from '../../../../etat/suite.svelte';
  import { pageDUnPas } from '../../../../pupitre/pages';
  import { ETABLI_NOTES as T } from '../../../../textes/etabli-notes';
  import Brique from '../../../Brique.svelte';
  import Mot from '../../../Mot.svelte';
  import type { Pose } from '../../../places';
  import { laGrille } from './gestes.svelte';

  const { pose }: { pose: Pose } = $props();
  const rang = $derived(laGrille.place);
  const tranche = $derived(atelier.piste);
  const IDS = ['pas.chance', 'pas.roulement', 'pas.decalage', 'pas.glisse'] as const;
</script>

{#if rang === null}
  <div class="rien"><Mot texte={T.aucune} r={3} k={2.4} gris={6} /></div>
{:else}
  <Brique
    id="nid"
    page={surLaSection(pageDUnPas(tranche, rang, -1, 'nid'))}
    molettes={IDS.map((id) => ({ tranche, rang, id }))}
    largeur={pose.largeur}
    ou={pose.ou}
    dire={T.cetteNote}
  />
{/if}

<style>
  .rien {
    display: grid;
    place-items: center;
  }
</style>

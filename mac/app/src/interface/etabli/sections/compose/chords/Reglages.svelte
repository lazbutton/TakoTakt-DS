<!-- CHORD (la flûte de Pan : l'accord exact), LENGTH (l'escargot : le motif de la piste) et ARP (la grenouille). Trois
     dessins du Pupitre ; l'accord est celui que règle l'arc, le motif et l'arpège sont ceux de la piste choisie. -->
<script lang="ts">
  import type { IdReglage } from '../../../../../gen/registre';
  import type { Adresse } from '../../../../../modele';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { surLaSection } from '../../../../etat/suite.svelte';
  import { pageDe, pageDUnAccord } from '../../../../pupitre/pages';
  import { ETABLI_ACCORDS as T } from '../../../../textes/etabli-chords';
  import Brique from '../../../Brique.svelte';
  import Mot from '../../../Mot.svelte';
  import type { Pose } from '../../../places';
  import { molettesDeLaFlute, rangChoisi } from './accords';
  import { molette as longueur } from './longueur';

  const { quoi, pose }: { quoi: 'flute' | 'escargot' | 'grenouille'; pose: Pose } = $props();

  const p = $derived(atelier.projet);
  const a = (id: IdReglage): Adresse => ({ tranche: atelier.piste, rang: 0, id });
  const DE_LA_FLUTE = molettesDeLaFlute();
  const LONGUEUR = longueur();
  const arpege = $derived(pageDe(p, a('motif.sens')));
</script>

{#if quoi === 'flute'}
  <Brique
    id="flute"
    page={pageDUnAccord(rangChoisi(), -1)}
    molettes={DE_LA_FLUTE}
    largeur={pose.largeur}
    ou={pose.ou}
    dire={T.accord}
  />
{:else if quoi === 'escargot'}
  <Brique
    id="escargot"
    page={pageDe(p, a('motif.longueur'))}
    molettes={[LONGUEUR, a('motif.division'), a('motif.swing'), a('motif.octave')]}
    largeur={pose.largeur}
    ou={pose.ou}
    dire={T.longueur}
  />
{:else if atelier.kit}
  <div class="rien"><Mot texte={T.sansArpege} r={3} k={2.4} gris={6} /></div>
{:else}
  <Brique
    id="grenouille"
    page={arpege && surLaSection(arpege)}
    molettes={[a('motif.sens'), a('motif.octaves'), a('motif.division'), a('motif.humain')]}
    largeur={pose.largeur}
    ou={pose.ou}
    dire={T.arpege}
  />
{/if}

<style>
  .rien {
    display: grid;
    place-items: center;
  }
</style>

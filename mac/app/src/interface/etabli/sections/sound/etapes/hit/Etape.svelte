<!-- HIT (S425) : le fût choisi, de près. La goutte pour la frappe (TUNE, TONE, DRIVE, NOISE), les ronds dans l'eau pour ce
     qu'elle laisse (SNAP, DECAY, WIDTH, SPACE) : ses huit molettes. -->
<script lang="ts" module>
  import { atelier } from '../../../../../etat/atelier.svelte';
  import { etabli } from '../../../../../etat/etabli.svelte';
  import { futs } from '../../../../../etat/futs.svelte';
  import { pageDUnFut } from '../../../../../pupitre/pages';
  import { ETABLI_KIT as T } from '../../../../../textes/etabli-kit';
  import type { PageDeSection } from '../../../../plan/pages';

  /** Le premier des quatre que règle chaque dessin. */
  const DE = { goutte: 0, ronds: 4 } as const;
  const dite = (nom: string, rang: number, de: number): PageDeSection => ({
    nom,
    pour: 'kit',
    rang,
    aller: () => etabli.passerA('hit'),
    brique: () => pageDUnFut(atelier.piste, futs.choisi, de),
  });
  export const auPlan: readonly PageDeSection[] = [dite(T.frappe, 10, DE.goutte), dite(T.queue, 11, DE.ronds)];
</script>

<script lang="ts">
  import Brique from '../../../../Brique.svelte';
  import Lieu from '../../../../Lieu.svelte';
  import type { Place } from '../../../../places';
  import type { Fil } from '../../etapes';
  import { tinter, uneDesHuit } from '../kit/gestes.svelte';

  const fil: Fil = $props();

  const PLACES: readonly Place[] = [
    { ecrans: [{ id: 'goutte', noms: [T.frappe] }] },
    { ecrans: [{ id: 'ronds', noms: [T.queue] }] },
  ];
  const FRAPPE = [uneDesHuit(0), uneDesHuit(1), uneDesHuit(2), uneDesHuit(3)];
  const QUEUE = [uneDesHuit(4), uneDesHuit(5), uneDesHuit(6), uneDesHuit(7)];
  tinter();

  const goutte = $derived(pageDUnFut(atelier.piste, futs.choisi, DE.goutte));
  const ronds = $derived(pageDUnFut(atelier.piste, futs.choisi, DE.ronds));
</script>

<Lieu page="kit:hit" places={PLACES} {...fil}>
  {#snippet ecran(e, pose)}
    {#if e.id === 'goutte'}
      <Brique id="goutte" page={goutte} molettes={FRAPPE} largeur={pose.largeur} ou={pose.ou} />
    {:else}
      <Brique id="ronds" page={ronds} molettes={QUEUE} largeur={pose.largeur} ou={pose.ou} />
    {/if}
  {/snippet}
</Lieu>

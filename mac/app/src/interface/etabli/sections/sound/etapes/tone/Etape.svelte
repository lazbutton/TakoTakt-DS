<!-- TONE (S420, puis S422) : l'iris de FILTER 1 et 2, le diapason de BODY. -->
<script lang="ts" module>
  import type { PageDeSection } from '../../../../plan/pages';
  import { atelier } from '../../../../../etat/atelier.svelte';
  import { etabli } from '../../../../../etat/etabli.svelte';
  import { pageDe } from '../../../../../pupitre/pages';
  import { ETABLI_TONE as T, ETAPES_DU_SON } from '../../../../../textes/etabli-sound';

  export const auPlan: readonly PageDeSection[] = [
    {
      nom: ETAPES_DU_SON.tone,
      pour: 'inst',
      rang: 2,
      aller: () => etabli.passerA('tone'),
      brique: (p) => pageDe(p, { tranche: atelier.piste, rang: 0, id: 'filtre1.coupure' }),
    },
  ];
</script>

<script lang="ts">
  import type { IdReglage } from '../../../../../../gen/registre';
  import type { Adresse } from '../../../../../../modele';
  import Brique from '../../../../Brique.svelte';
  import Lieu from '../../../../Lieu.svelte';
  import type { Place } from '../../../../places';
  import type { Fil } from '../../etapes';

  const fil: Fil = $props();

  const PLACES: readonly Place[] = [
    { ecrans: [{ id: 'iris', noms: T.filtres }] },
    { ecrans: [{ id: 'diapason', noms: [T.corps] }] },
  ];
  const p = $derived(atelier.projet);
  const a = (id: IdReglage, rang = 0): Adresse => ({ tranche: atelier.piste, rang, id });
  const filtre = (quel: number) => {
    const f = quel === 0 ? 'filtre1' : 'filtre2';
    return [a(`${f}.coupure`), a(`${f}.reso`), a(`${f}.saturation`), a('melange.bruit')] as const;
  };
  const corps = $derived([
    a('macro.valeur', 4),
    a('macro.valeur', 5),
    a('macro.valeur', 6),
    a('macro.valeur', 7),
  ] as const);
</script>

<Lieu page="inst:tone" places={PLACES} {...fil}>
  {#snippet ecran(e, pose)}
    {#if e.id === 'iris'}
      {const m = $derived(filtre(pose.quel))}
      <Brique id="iris" page={pageDe(p, m[0])} molettes={m} largeur={pose.largeur} ou={pose.ou} plus={{ piste: '' }} />
    {:else}
      <Brique
        id="diapason"
        page={pageDe(p, corps[0])}
        molettes={corps}
        largeur={pose.largeur}
        ou={pose.ou}
        plus={{ piste: '' }}
      />
    {/if}
  {/snippet}
</Lieu>

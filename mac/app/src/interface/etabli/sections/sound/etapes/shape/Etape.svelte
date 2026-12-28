<!-- SHAPE (S422) : les montagnes russes des trois enveloppes, AMP, FILTER et MOD, et le patineur de VOICE. -->
<script lang="ts" module>
  import { atelier } from '../../../../../etat/atelier.svelte';
  import { etabli } from '../../../../../etat/etabli.svelte';
  import { pageDe } from '../../../../../pupitre/pages';
  import { ETABLI_SHAPE as T, ETAPES_DU_SON } from '../../../../../textes/etabli-sound';
  import type { PageDeSection } from '../../../../plan/pages';

  const ENVELOPPES = ['env_ampli', 'env_filtre', 'env_mod'] as const;
  const aller = (): void => etabli.passerA('shape');
  export const auPlan: readonly PageDeSection[] = [
    {
      nom: ETAPES_DU_SON.shape,
      pour: 'inst',
      rang: 3,
      aller,
      brique: (p) => pageDe(p, { tranche: atelier.piste, rang: 0, id: 'env_ampli.attaque' }),
    },
    {
      nom: T.voix,
      pour: 'inst',
      rang: 3.1,
      aller,
      brique: (p) => pageDe(p, { tranche: atelier.piste, rang: 0, id: 'melange.jeu' }),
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
    { ecrans: [{ id: 'montagnes', noms: T.enveloppes }] },
    { ecrans: [{ id: 'patineur', noms: [T.voix] }] },
  ];
  const p = $derived(atelier.projet);
  const a = (id: IdReglage): Adresse => ({ tranche: atelier.piste, rang: 0, id });
  const env = $derived(ENVELOPPES[etabli.quelDe('montagnes')] ?? 'env_ampli');
</script>

<Lieu page="inst:shape" places={PLACES} {...fil}>
  {#snippet ecran(e, pose)}
    {#if e.id === 'montagnes'}
      <Brique
        id="montagnes"
        page={pageDe(p, a(`${env}.attaque`))}
        molettes={[a(`${env}.attaque`), a(`${env}.declin`), a(`${env}.maintien`), a(`${env}.relache`)]}
        largeur={pose.largeur}
        ou={pose.ou}
        dire={T.enveloppes[pose.quel] ?? ''}
      />
    {:else}
      <Brique
        id="patineur"
        page={pageDe(p, a('melange.jeu'))}
        molettes={[a('melange.jeu'), a('melange.glisse'), a('ampli.velocite'), a('ampli.molette')]}
        largeur={pose.largeur}
        ou={pose.ou}
        dire={T.voix}
      />
    {/if}
  {/snippet}
</Lieu>

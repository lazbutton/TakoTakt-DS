<!-- HIT, en attendant S425 qui la refait : la goutte et les ronds du fût choisi, venus de la section d'essai du socle. -->
<script lang="ts">
  import type { Adresse } from '../../../../../../modele';
  import { atelier } from '../../../../../etat/atelier.svelte';
  import { futs } from '../../../../../etat/futs.svelte';
  import { pageDUnFut } from '../../../../../pupitre/pages';
  import { ETABLI_ESSAI as T } from '../../../../../textes/etabli';
  import Brique from '../../../../Brique.svelte';
  import Lieu from '../../../../Lieu.svelte';
  import type { Place } from '../../../../places';
  import type { Fil } from '../../etapes';

  const fil: Fil = $props();

  const PLACES: readonly Place[] = [
    { ecrans: [{ id: 'goutte', noms: [T.frappe] }] },
    { ecrans: [{ id: 'ronds', noms: [T.queue] }] },
  ];
  /** Les huit molettes d'un fût, dans l'ordre des deux dessins. */
  const HUIT = ['accord', 'couleur', 'saturation', 'bruit', 'claque', 'declin', 'largeur', 'espace'] as const;
  const fut = (de: number): readonly Adresse[] =>
    HUIT.slice(de, de + 4).map((n) => ({ tranche: atelier.piste, rang: futs.choisi, id: `fut_huit.${n}` }));
</script>

<Lieu page="kit:hit" places={PLACES} {...fil}>
  {#snippet ecran(e, pose)}
    {const de = $derived(e.id === 'goutte' ? 0 : 4)}
    <Brique
      id={e.id}
      page={pageDUnFut(atelier.piste, futs.choisi, de)}
      molettes={fut(de)}
      largeur={pose.largeur}
      ou={pose.ou}
    />
  {/snippet}
</Lieu>

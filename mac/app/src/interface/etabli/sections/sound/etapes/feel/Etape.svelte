<!-- FEEL (S425) : tout le kit sous un parapluie. ENERGY rend le jeu plus dense ou plus rare et FILL relance, sans écrire
     une frappe ; TUNE et DECAY mènent les huit fûts. À côté, PATTERN : la grille du kit (S432) ; en attendant, la mesure
     du fût choisi, qui se lit et ne s'écrit pas. -->
<script lang="ts" module>
  import { atelier } from '../../../../../etat/atelier.svelte';
  import { etabli } from '../../../../../etat/etabli.svelte';
  import { futs } from '../../../../../etat/futs.svelte';
  import { NOMBRES } from '../../../../../../gen/registre';
  import { pageDuJeu, pageDUneFrappe, type Page } from '../../../../../pupitre/pages';
  import { ETABLI_KIT as T } from '../../../../../textes/etabli-kit';
  import type { PageDeSection } from '../../../../plan/pages';

  const leJeu = (): Page => pageDuJeu(atelier.piste, -1);
  const leMotif = (): Page => pageDUneFrappe(atelier.piste, futs.choisi * NOMBRES.pas, -1);
  const dite = (nom: string, rang: number, brique: () => Page): PageDeSection => ({
    nom,
    pour: 'kit',
    rang,
    aller: () => etabli.passerA('feel'),
    brique,
  });
  export const auPlan: readonly PageDeSection[] = [dite(T.jeu, 30, leJeu), dite(T.motif, 31, leMotif)];
</script>

<script lang="ts">
  import type { Adresse } from '../../../../../../modele';
  import Brique from '../../../../Brique.svelte';
  import Lieu from '../../../../Lieu.svelte';
  import type { Place } from '../../../../places';
  import type { Fil } from '../../etapes';

  const fil: Fil = $props();

  const PLACES: readonly Place[] = [
    { ecrans: [{ id: 'parapluie', noms: [T.tout] }] },
    { ecrans: [{ id: 'motif', noms: [T.motif] }] },
  ];
  const molettes = $derived.by((): readonly Adresse[] => {
    const tranche = atelier.piste;
    return [
      { tranche, rang: 0, id: 'motif.energie' },
      { tranche, rang: 0, id: 'motif.relance' },
      { tranche, rang: 0, id: 'macro.valeur' },
      { tranche, rang: 5, id: 'macro.valeur' },
    ];
  });
  const jeu = $derived(leJeu());
  const motif = $derived(leMotif());
</script>

<Lieu page="kit:feel" places={PLACES} {...fil}>
  {#snippet ecran(e, pose)}
    {#if e.id === 'parapluie'}
      <Brique id="parapluie" page={jeu} {molettes} largeur={pose.largeur} ou={pose.ou} />
    {:else}
      <Brique id="motif" page={motif} largeur={pose.largeur} ou={pose.ou} />
    {/if}
  {/snippet}
</Lieu>

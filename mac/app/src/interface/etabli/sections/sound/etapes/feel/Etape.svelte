<!-- FEEL (S425) : tout le kit sous un parapluie. ENERGY rend le jeu plus dense ou plus rare et FILL relance, sans écrire
     une frappe ; TUNE et DECAY mènent les huit fûts. À côté, PATTERN : la grille du kit, celle de COMPOSE (S432). -->
<script lang="ts" module>
  import { atelier } from '../../../../../etat/atelier.svelte';
  import { etabli } from '../../../../../etat/etabli.svelte';
  import { pageDuJeu, type Page } from '../../../../../pupitre/pages';
  import { ETABLI_KIT as T } from '../../../../../textes/etabli-kit';
  import { ETABLI_NOTES as N } from '../../../../../textes/etabli-notes';
  import type { PageDeSection } from '../../../../plan/pages';
  import { vignette } from '../../../compose/notes/vignette';

  const leJeu = (): Page => pageDuJeu(atelier.piste, -1);
  const aller = (): void => etabli.passerA('feel');
  export const auPlan: readonly PageDeSection[] = [
    { nom: T.jeu, pour: 'kit', rang: 30, aller, brique: leJeu },
    { nom: N.rythme, pour: 'kit', rang: 31, aller, libre: (p) => vignette(p, atelier.piste) },
  ];
</script>

<script lang="ts">
  import type { Adresse } from '../../../../../../modele';
  import { nomDuSon } from '../../../../../etat/vues';
  import { annoncer } from '../../../../annonces/annoncer';
  import Brique from '../../../../Brique.svelte';
  import Lieu from '../../../../Lieu.svelte';
  import type { Place } from '../../../../places';
  import { laGrille } from '../../../compose/notes/gestes.svelte';
  import Grille from '../../../compose/notes/Grille.svelte';
  import type { Fil } from '../../etapes';

  const fil: Fil = $props();

  function vider(): void {
    if (laGrille.vider()) void annoncer('annonce-balai', { quoi: nomDuSon(atelier.projet, atelier.piste) });
  }
  const PLACES: readonly Place[] = [
    { ecrans: [{ id: 'parapluie', noms: [T.tout] }] },
    { ecrans: [{ id: 'grille', noms: [N.rythme], actes: [{ mot: N.vider, faire: vider }] }] },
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
</script>

<Lieu page="kit:feel" places={PLACES} {...fil}>
  {#snippet ecran(e, pose)}
    {#if e.id === 'parapluie'}
      <Brique id="parapluie" page={jeu} {molettes} largeur={pose.largeur} ou={pose.ou} />
    {:else}
      <Grille largeur={pose.largeur} hauteur={pose.hauteur} />
    {/if}
  {/snippet}
</Lieu>

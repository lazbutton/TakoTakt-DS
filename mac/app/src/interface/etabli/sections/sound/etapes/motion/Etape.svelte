<!--
  SOUND › MOTION (S423) : ce qui bouge tout seul dans le son. À gauche, le bateau, un des quatre LFO ; à droite, la
  marionnette, un des quatre liens : d'où il part, ce qu'il mène, de combien, par quelle courbe. Ce que le moteur en dit
  en jouant fait bouger les deux.
-->
<script lang="ts" module>
  import { atelier } from '../../../../../etat/atelier.svelte';
  import { etabli } from '../../../../../etat/etabli.svelte';
  import { MOTION as T } from '../../../../../textes/etabli-motion';
  import { ETAPES_DU_SON } from '../../../../../textes/etabli-sound';
  import type { PageDeSection } from '../../../../plan/pages';
  import { ECRAN_LFO, ECRAN_LIEN } from './gestes';
  import { pageDuLfo, pageDuLien } from './pages';

  export const auPlan: readonly PageDeSection[] = [
    {
      nom: ETAPES_DU_SON.motion,
      pour: 'inst',
      rang: 4,
      aller: () => etabli.passerA('motion'),
      brique: (p) => pageDuLfo(p, atelier.piste, etabli.quelDe(ECRAN_LFO)),
    },
    {
      nom: T.plan,
      pour: 'inst',
      rang: 4.5,
      aller: () => etabli.passerA('motion'),
      brique: () => pageDuLien(atelier.piste, etabli.quelDe(ECRAN_LIEN)),
    },
  ];
</script>

<script lang="ts">
  import { regarder } from '../../../../../etat/regarder.svelte';
  import { battement } from '../../../../battement.svelte';
  import Brique from '../../../../Brique.svelte';
  import Lieu from '../../../../Lieu.svelte';
  import type { Place } from '../../../../places';
  import type { Fil } from '../../etapes';
  import { molettesDuLfo, molettesDuLien, retirerLeLien } from './gestes';
  import { LFOS, liensDe } from './liens';
  import { tempsDe } from './lfo';
  import { Mouvement } from './pages';

  const fil: Fil = $props();

  /** Un LFO qui tourne sans que le morceau joue (une note qu'on tient) se redessine ce temps-là, en secondes. */
  const RESTE = 0.3;

  const projet = $derived(atelier.essai ?? atelier.projet);
  const tranche = $derived(atelier.piste);
  const liens = $derived(liensDe(projet, tranche));
  const lien = $derived(etabli.quelDe(ECRAN_LIEN));
  const nomDuLien = $derived(T.liens[lien] ?? '');

  regarder(() => ({ sondes: atelier.piste }));
  const mouvement = new Mouvement(() => atelier.regards.modulations(atelier.piste));
  $effect(() => {
    if (atelier.regards.modulations(tranche)?.phases.some((x) => x !== null) === true) battement.tenir(RESTE);
  });

  const places = $derived<readonly Place[]>([
    { ecrans: [{ id: ECRAN_LFO, noms: T.lfos }] },
    {
      ecrans: [
        {
          id: ECRAN_LIEN,
          noms: T.liens,
          actes:
            liens[lien] === undefined
              ? []
              : [{ mot: T.retirer, dire: T.retirerDit(nomDuLien), faire: () => retirerLeLien(lien) }],
        },
      ],
    },
  ]);
</script>

<Lieu page="inst:motion" {places} {...fil}>
  {#snippet ecran(e, pose)}
    {#if e.id === ECRAN_LFO}
      {const calee = $derived(tempsDe(projet, tranche, LFOS[pose.quel] ?? 'lfo1').synchro)}
      <Brique
        id={ECRAN_LFO}
        page={pageDuLfo(projet, tranche, pose.quel, mouvement)}
        molettes={molettesDuLfo(pose.quel, calee)}
        largeur={pose.largeur}
        ou={pose.ou}
        dire={T.lfos[pose.quel] ?? ''}
      />
    {:else}
      <Brique
        id={ECRAN_LIEN}
        page={pageDuLien(tranche, pose.quel, mouvement)}
        molettes={molettesDuLien(pose.quel)}
        largeur={pose.largeur}
        ou={pose.ou}
        dire={T.liens[pose.quel] ?? ''}
      />
    {/if}
  {/snippet}
</Lieu>

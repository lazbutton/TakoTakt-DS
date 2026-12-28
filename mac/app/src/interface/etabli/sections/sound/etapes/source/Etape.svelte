<!-- SOURCE (S421) : le spirographe d'un oscillateur, OSC 1 2 3 ; à sa droite, sa table d'ondes (le kaléidoscope) ou son
     accord (le boulier, où l'on voit les trois). Ce sont les réglages de la page « source » de la fenêtre du Mac. -->
<script lang="ts" module>
  import { atelier } from '../../../../../etat/atelier.svelte';
  import { etabli } from '../../../../../etat/etabli.svelte';
  import type { Ecran } from '../../../../../pupitre/ecrans/tous.js';
  import { pageDe, pageDuBoulier } from '../../../../../pupitre/pages';
  import { ETABLI_SOURCE as T, ETAPES_DU_SON } from '../../../../../textes/etabli-sound';
  import { dessiner as leBoulier, FICHE, type Etat as DuBoulier } from '../../../../ecrans/boulier';
  import { cleDeLaPlace } from '../../../../places';
  import type { PageDeSection } from '../../../../plan/pages';

  const PAGE = 'inst:source';
  /** Lequel des trois on règle : le même pour les trois écrans. */
  const lequel = (): 1 | 2 | 3 => ([1, 2, 3] as const)[etabli.quelDe('spirographe')] ?? 1;
  const vers = (volet: number): void => {
    etabli.passerA('source');
    etabli.amenerLeVolet(cleDeLaPlace(PAGE, 1), volet);
  };
  /** Le boulier, comme un dessin du Pupitre : sa page (pageDuBoulier) lui donne tout ce qu'il lit. */
  const BOULIER: Ecran = { FICHE, dessiner: (toile, etat) => leBoulier(toile, etat as unknown as DuBoulier) };
  export const auPlan: readonly PageDeSection[] = [
    {
      nom: ETAPES_DU_SON.source,
      pour: 'inst',
      rang: 1,
      aller: () => etabli.passerA('source'),
      brique: (p) => pageDe(p, { tranche: atelier.piste, rang: 0, id: `osc${lequel()}.onde` }),
    },
    {
      nom: T.table,
      pour: 'inst',
      rang: 1.1,
      aller: () => vers(0),
      brique: (p) => pageDe(p, { tranche: atelier.piste, rang: 0, id: `osc${lequel()}.table` }),
    },
    {
      nom: T.accord,
      pour: 'inst',
      rang: 1.2,
      aller: () => vers(1),
      brique: () => pageDuBoulier(atelier.piste, lequel() - 1),
      dessin: BOULIER,
    },
  ];
</script>

<script lang="ts">
  import type { IdReglage } from '../../../../../../gen/registre';
  import { valeurDe, type Adresse } from '../../../../../../modele';
  import Brique from '../../../../Brique.svelte';
  import Lieu from '../../../../Lieu.svelte';
  import type { Place } from '../../../../places';
  import type { Fil } from '../../etapes';
  import { moletteAvec } from '../../molettes';

  const fil: Fil = $props();

  const PLACES: readonly Place[] = [
    { ecrans: [{ id: 'spirographe', noms: T.oscs }] },
    {
      ecrans: [
        { id: 'kaleidoscope', noms: [T.table] },
        { id: 'boulier', noms: [T.accord] },
      ],
    },
  ];
  /** L'onde « Table ». */
  const TABLE = 5;
  const ETEINT = 0.55;

  const p = $derived(atelier.projet);
  const montre = $derived(atelier.essai ?? p);
  const tranche = $derived(atelier.piste);
  const n = $derived(lequel());
  const a = (id: IdReglage): Adresse => ({ tranche, rang: 0, id });
  const lu = (id: IdReglage): number => valeurDe(montre, a(id));

  /** Il ne s'entend pas : éteint, ou à zéro dans le mélange. */
  const muet = $derived(lu(`osc${n}.actif`) === 0 || lu(`melange.osc${n}`) === 0);
  const laTable = $derived({ id: `osc${n}.onde`, vaut: TABLE } as const);
  const allume = $derived({ id: `osc${n}.actif`, vaut: 1, quand: (x: number) => x > 0 } as const);
</script>

<Lieu page={PAGE} places={PLACES} {...fil}>
  {#snippet ecran(e, pose)}
    {#if e.id === 'spirographe'}
      <Brique
        id="spirographe"
        page={pageDe(p, a(`osc${n}.onde`))}
        molettes={[a(`osc${n}.onde`), a(`osc${n}.unisson`), a(`osc${n}.ecart`), a('melange.sub')]}
        largeur={pose.largeur}
        ou={pose.ou}
        lueur={muet ? ETEINT : 1}
        dire={T.oscs[n - 1] ?? ''}
      />
    {:else if e.id === 'kaleidoscope'}
      <Brique
        id="kaleidoscope"
        page={pageDe(p, a(`osc${n}.table`))}
        molettes={[
          moletteAvec(tranche, `osc${n}.table`, laTable),
          moletteAvec(tranche, `osc${n}.position`, laTable),
          a(`osc${n}.torsion`),
          a(`osc${n}.quantite`),
        ]}
        largeur={pose.largeur}
        ou={pose.ou}
        dire={T.table}
      />
    {:else}
      <Brique
        id="boulier"
        page={pageDuBoulier(tranche, n - 1)}
        dessin={BOULIER}
        molettes={[
          a(`osc${n}.demi_tons`),
          a(`osc${n}.fin`),
          moletteAvec(tranche, `melange.osc${n}`, allume),
          a('melange.mode'),
        ]}
        largeur={pose.largeur}
        ou={pose.ou}
        dire={T.accord}
      />
    {/if}
  {/snippet}
</Lieu>

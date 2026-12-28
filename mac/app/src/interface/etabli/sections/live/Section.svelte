<!--
  LIVE (S441), planches Live, LiveTracks, LiveIphone. Quatre places, dont trois se partagent : le mobile des effets et
  elle, un bras par piste ; la grande roue des scènes et la relance ; les deux rubans de ce qu'on tient ; les vues du
  morceau. Le mode d'emploi : LISEZMOI.md.
-->
<script lang="ts" module>
  import type { IdReglage } from '../../../../gen/registre';
  import { auMorceau } from '../../../../modele';
  import { atelier } from '../../../etat/atelier.svelte';
  import { etabli } from '../../../etat/etabli.svelte';
  import { live } from '../../../etat/live.svelte';
  import { estSeule } from '../../../modes/zones/pistes/gestes';
  import {
    pageDeLaRelance,
    pageDesBras,
    pageDesScenes,
    pageDuLive,
    pageDUneVue,
    type Page,
  } from '../../../pupitre/pages';
  import { ETABLI_LIVE as T } from '../../../textes/etabli-live';
  import { cleDeLaPlace, type Place } from '../../places';
  import type { PageDeSection } from '../../plan/pages';
  import { bras, brasTendus, doser, doseTenue, ecouterSeule, RUBANS, Suivante } from './gestes.svelte';
  import { vueAu } from './vues';

  const PAGE = 'live';
  const PLACES: readonly Place[] = [
    {
      ecrans: [
        { id: 'mobile', noms: [T.effets] },
        { id: 'bras-pistes', noms: [T.pistes] },
      ],
    },
    {
      ecrans: [
        { id: 'roue', noms: [T.scenes] },
        { id: 'bras-relance', noms: [T.relance] },
      ],
    },
    {
      ecrans: [
        { id: 'ruban', noms: [T.tenir] },
        { id: 'ruban2', noms: [T.tenir2] },
      ],
    },
    { ecrans: [{ id: 'vue', noms: [T.vue] }] },
  ];

  /** Ce que montre un écran, sans ce qu'on est en train d'y choisir. */
  function pageDeLEcran(id: string): Page {
    // Ces dessins lisent les doses au battement : à l'arrêt, c'est d'ici qu'ils apprennent qu'elles ont changé.
    void live.doses;
    switch (id) {
      case 'mobile':
        return pageDuLive('filtre');
      case 'bras-pistes':
        return pageDesBras(atelier.piste, -1, estSeule(atelier.piste), brasTendus());
      case 'roue':
        return pageDesScenes(live.moment.scene, -1);
      case 'bras-relance':
        return pageDeLaRelance(live.fillVenu, live.fill !== null);
      case 'ruban':
        return pageDuLive('roulement');
      case 'ruban2':
        return pageDuLive('break');
      default:
        return pageDUneVue(vueAu(etabli.quelDe(id)));
    }
  }
  export const auPlan: readonly PageDeSection[] = PLACES.flatMap((place, i) =>
    place.ecrans.map((e, j): PageDeSection => ({
      nom: e.noms[0] ?? e.id,
      aller: () => {
        etabli.amener(PAGE, Math.floor(i / 2));
        etabli.amenerLeVolet(cleDeLaPlace(PAGE, i), j);
      },
      brique: () => pageDeLEcran(e.id),
    })),
  );
</script>

<script lang="ts">
  import { untrack } from 'svelte';

  import { nomsDesScenes } from '../../../pupitre/morceau';
  import { cartonDe } from '../../../pupitre/regie.svelte';
  import Brique, { type Molette } from '../../Brique.svelte';
  import { briques } from '../../briques.svelte';
  import Lieu from '../../Lieu.svelte';
  import { aCote, choisirUnePiste } from '../../pieces/pistes';
  import Tenu from '../../pieces/Tenu.svelte';
  import Vue from './Vue.svelte';

  // Venir ici fait lire le morceau, scène après scène, comme le Live du Mac.
  $effect(() => atelier.menerLeMorceau());

  const suivante = new Suivante();
  // Le moteur a répondu, la lecture part ou s'arrête : la roue montre ce qu'il dit.
  $effect(() => {
    void [live.moment.suivante, live.moment.scene, atelier.joue];
    untrack(() => suivante.oublier());
  });

  /** Ce que dure un carton, en secondes (la régie). */
  const CARTON = 2.4;
  let cartons = 0;
  let ici = live.moment.scene;
  // Une scène part : son carton passe, puis l'écran revient.
  $effect(() => {
    const { scene } = live.moment;
    untrack(() => {
      const change = scene !== ici;
      ici = scene;
      if (!change || !atelier.joue) return;
      const ecran = cartonDe(atelier.projet, scene, cartons++);
      const nom = nomsDesScenes(atelier.projet)[scene] ?? '';
      if (ecran !== null) briques.passer(ecran, { nom: nom.slice(0, 9) }, CARTON, aCote());
    });
  });

  const EFFETS = (['filtre', 'echo', 'reverbe', 'distorsion'] as const).map(doser);
  const scene = (id: IdReglage): Molette => auMorceau(id, live.moment.scene);
  function molettes(id: string): readonly Molette[] {
    switch (id) {
      case 'mobile':
        return EFFETS;
      case 'bras-pistes':
        return [choisirUnePiste, { tranche: atelier.piste, rang: 0, id: 'tranche.volume' }, ecouterSeule, bras];
      case 'roue':
        return [suivante, auMorceau('morceau.depart'), scene('scene.cycle'), scene('scene.energie')];
      default:
        return [];
    }
  }
</script>

<Lieu page={PAGE} places={PLACES}>
  {#snippet ecran(e, pose)}
    {#if e.id === 'vue'}
      <Vue id={e.id} {pose} />
    {:else if e.id === 'ruban' || e.id === 'ruban2'}
      <div class="tenus">
        <Brique id={e.id} page={pageDeLEcran(e.id)} largeur={pose.largeur} ou={pose.ou} />
        {#each RUBANS[e.id] as effet, i (effet)}
          <Tenu
            dire={T.dire.tenus[effet]}
            de={i / 4}
            large={1 / 4}
            tenu={live.doses[effet] > 0}
            prendre={() => live.tenir(effet)}
            glisser={(points) => live.tenir(effet, doseTenue(points))}
            lacher={() => live.lacher(effet)}
          />
        {/each}
      </div>
    {:else if e.id === 'bras-relance'}
      <div class="tenus">
        <Brique
          id={e.id}
          page={pageDeLEcran(e.id)}
          largeur={pose.largeur}
          ou={pose.ou}
          lueur={live.fill === null ? 0.6 : 1}
        />
        <Tenu
          dire={T.dire.relance}
          tenu={live.fill !== null}
          prendre={() => live.relancer(true)}
          lacher={() => live.relancer(false)}
        />
      </div>
    {:else}
      <Brique
        id={e.id}
        page={e.id === 'roue' ? pageDesScenes(live.moment.scene, -1, suivante.visee) : pageDeLEcran(e.id)}
        molettes={molettes(e.id)}
        largeur={pose.largeur}
        ou={pose.ou}
      />
    {/if}
  {/snippet}
</Lieu>

<style>
  .tenus {
    position: relative;
  }
</style>

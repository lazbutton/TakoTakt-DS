<!--
  MIX (S440), planches Mix, MixIphone, MixIpad. Quatre places : les bougies (un volume par piste, quatre par page ; on en
  touche une, elle est soufflée : la piste est coupée), le phare (l'espace de la piste choisie), elle en chandelier
  (toutes les pistes), et le ballon sous le plafond, qui partage sa place avec les deux retours. CHAIN ouvre la chaîne
  d'effets de cette sortie à la place de la seconde rangée (pieces/chaine/) ; BACK en revient. Le mode d'emploi :
  LISEZMOI.md.
-->
<script lang="ts" module>
  import type { IdReglage } from '../../../../gen/registre';
  import type { Adresse } from '../../../../modele';
  import { atelier } from '../../../etat/atelier.svelte';
  import { etabli } from '../../../etat/etabli.svelte';
  import { pageDe, pageDesBougies, pageDuMixage, pageDuVolume, type Page } from '../../../pupitre/pages';
  import { CHAINE } from '../../../textes/etabli-effects';
  import { ETABLI_MIX as T } from '../../../textes/etabli-mix';
  import { cleDeLaPlace } from '../../places';
  import type { PageDeSection } from '../../plan/pages';
  import { pageDuRetour, TRANCHE_DU_RETOUR, type Retour } from './retours';

  const PAGE = 'mix';
  const ECHO = 5;
  const REVERBE = 6;
  const GENERAL = 7;
  /** Le rang de la place que se partagent le général et les deux retours. */
  const SORTIES = 3;

  const a = (tranche: number, id: IdReglage): Adresse => ({ tranche, rang: 0, id });
  const RETOURS = Object.keys(TRANCHE_DU_RETOUR) as readonly Retour[];
  /** Le nom de son écran, celui de la maquette. */
  const ECRAN_DU_RETOUR: Readonly<Record<Retour, string>> = { echo: 'echo-retour', reverbe: 'reverbe-retour' };

  const versLaSortie = (volet: number) => (): void => {
    etabli.amener(PAGE, 1);
    etabli.amenerLeVolet(cleDeLaPlace(PAGE, SORTIES), volet);
  };
  export const auPlan: readonly PageDeSection[] = [
    {
      nom: T.pistes[0],
      aller: () => {
        etabli.amener(PAGE, 0);
        etabli.regler('bougies', 0);
      },
      brique: () => pageDesBougies(0, -1),
    },
    { nom: T.espace, aller: () => etabli.amener(PAGE, 0), brique: (p) => pageDe(p, a(atelier.piste, 'tranche.pano')) },
    { nom: T.toutes, aller: () => etabli.amener(PAGE, 1), brique: () => pageDuMixage(atelier.piste, -1) },
    { nom: T.general, aller: versLaSortie(0), brique: (p) => pageDuVolume(p, GENERAL) },
    ...RETOURS.map((r, i): PageDeSection => ({
      nom: T.retours[r],
      aller: versLaSortie(i + 1),
      brique: (p) => pageDuRetour(p, r),
    })),
  ];
</script>

<script lang="ts">
  import Brique, { type Molette } from '../../Brique.svelte';
  import Lieu from '../../Lieu.svelte';
  import EffetChoisi from '../../pieces/chaine/EffetChoisi.svelte';
  import { actesDeLEffet, feuilleDe, type Chaine } from '../../pieces/chaine/gestes';
  import Lampions from '../../pieces/chaine/Lampions.svelte';
  import ListeDesEffets from '../../pieces/chaine/ListeDesEffets.svelte';
  import { choisirUnePiste, couper, reglerEtToucher } from '../../pieces/pistes';
  import type { Acte, Place } from '../../places';
  import { Ensemble } from './ensemble.svelte';
  import { molettesDuRetour, poserLeRetour, rangDuRetour, sePose } from './retours';

  const p = $derived(atelier.projet);
  const tranche = $derived(atelier.piste);
  const ensemble = new Ensemble();

  /** Ce qui sort du mixage : le général et les deux retours. Chacun a sa chaîne d'effets, et sa place choisie. */
  type Sortie = 'general' | Retour;
  const CHAINES: Readonly<Record<Sortie, Chaine>> = {
    general: { tranche: GENERAL, id: 'lampions.general' },
    echo: { tranche: ECHO, id: 'lampions.echo' },
    reverbe: { tranche: REVERBE, id: 'lampions.reverbe' },
  };
  const EFFET = 'effet.sortie';
  /** Celle dont on règle la chaîne, à la place de la seconde rangée ; null : aucune. Quitter MIX la referme. */
  let ouverte = $state<Sortie | null>(null);
  const chaine = $derived(ouverte === null ? null : CHAINES[ouverte]);

  const chainer = (s: Sortie): Acte => ({ mot: T.chaine, dire: T.chaineDit[s], faire: () => (ouverte = s) });
  const poser = (r: Retour): readonly Acte[] =>
    sePose(p, r) ? [{ mot: T.poser, dire: T.poserDit[r], faire: () => poserLeRetour(r), propose: true }] : [];
  /** La seconde rangée : toutes les pistes et les sorties, ou la chaîne de l'une d'elles. */
  const seconde = $derived<readonly Place[]>(
    ouverte === null || chaine === null
      ? [
          { ecrans: [{ id: 'bras-mixage', noms: [T.toutes] }] },
          {
            ecrans: [
              { id: 'plafond', noms: [T.general], actes: [chainer('general')] },
              ...RETOURS.map((r) => ({
                id: ECRAN_DU_RETOUR[r],
                noms: [T.retours[r]],
                actes: [...poser(r), chainer(r)],
              })),
            ],
          },
        ]
      : [
          {
            ecrans: [
              {
                id: chaine.id,
                noms: [T.chaineDit[ouverte]],
                actes: [{ mot: T.retour, faire: () => (ouverte = null) }],
              },
            ],
          },
          { ecrans: [{ id: EFFET, noms: [CHAINE.effet], actes: actesDeLEffet(chaine) }] },
        ],
  );
  const places = $derived<readonly Place[]>([
    { ecrans: [{ id: 'bougies', noms: T.pistes }] },
    { ecrans: [{ id: 'phare', noms: [T.espace] }] },
    ...seconde,
  ]);

  /** Les volumes des quatre pistes d'une page ; touchée, une bougie est soufflée, ou rallumée. */
  const quatre = (premiere: number): readonly Molette[] =>
    [0, 1, 2, 3].map((i) => {
      const t = atelier.places[premiere + i];
      return t === undefined ? null : reglerEtToucher(a(t, 'tranche.volume'), () => couper(t));
    });
  const ESPACE = ['tranche.pano', 'tranche.largeur', 'tranche.envoi_echo', 'tranche.envoi_reverbe'] as const;

  interface Contenu {
    readonly page: Page | null;
    readonly molettes: readonly Molette[];
    readonly lueur?: number;
  }
  function contenu(id: string, quel: number): Contenu {
    switch (id) {
      case 'bougies': {
        const premiere = quel === 1 ? 4 : 0;
        return { page: pageDesBougies(premiere, -1), molettes: quatre(premiere) };
      }
      case 'phare':
        return { page: pageDe(p, a(tranche, 'tranche.pano')), molettes: ESPACE.map((x) => a(tranche, x)) };
      case 'bras-mixage':
        return {
          page: pageDuMixage(tranche, -1, ensemble.decalage),
          molettes: [choisirUnePiste, a(tranche, 'tranche.volume'), a(tranche, 'tranche.pano'), ensemble],
        };
      case 'plafond':
        return {
          page: pageDuVolume(p, GENERAL),
          molettes: [
            a(GENERAL, 'tranche.volume'),
            a(GENERAL, 'general.plafond'),
            a(ECHO, 'tranche.volume'),
            a(REVERBE, 'tranche.volume'),
          ],
        };
      default: {
        const r: Retour = id === ECRAN_DU_RETOUR.echo ? 'echo' : 'reverbe';
        // Sans son effet, il ne montre que ce que l'app propose de poser.
        return {
          page: pageDuRetour(p, r),
          molettes: molettesDuRetour(p, r),
          lueur: rangDuRetour(p, r) === null ? 0.35 : 1,
        };
      }
    }
  }
</script>

{#snippet liste({ largeur, hauteur }: { largeur: number; hauteur: number })}
  {#if chaine !== null}<ListeDesEffets {chaine} {largeur} {hauteur} />{/if}
{/snippet}

<Lieu
  page={PAGE}
  {places}
  feuille={chaine !== null && etabli.choix === feuilleDe(chaine)
    ? { titre: CHAINE.feuille, contenu: liste, sansBande: true }
    : null}
>
  {#snippet ecran(e, pose)}
    {#if chaine !== null && e.id === chaine.id}
      <Lampions {chaine} {pose} />
    {:else if chaine !== null && e.id === EFFET}
      <EffetChoisi {chaine} {pose} id={EFFET} />
    {:else}
      <Brique id={e.id} {...contenu(e.id, pose.quel)} largeur={pose.largeur} ou={pose.ou} />
    {/if}
  {/snippet}
</Lieu>

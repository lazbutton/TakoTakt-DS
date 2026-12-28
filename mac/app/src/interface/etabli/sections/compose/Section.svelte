<!--
  COMPOSE : le morceau de gauche à droite (PARTS), l'accord et la note qu'on règle (une place à cinq écrans), la grille
  des notes ou des coups, et, à sa droite, ce qu'on demande à l'app (ASK TAKO). Le mode d'emploi : LISEZMOI.md.

  ASK TAKO se pose seul : tako/Tako.svelte, qui reçoit la pose de sa colonne ({ pose }). Tant qu'il manque, sa place est
  noire.
-->
<script lang="ts" module>
  import { atelier } from '../../../etat/atelier.svelte';
  import { etabli } from '../../../etat/etabli.svelte';
  import { pageDe, pageDUnAccord, pageDUnPas } from '../../../pupitre/pages';
  import { ETABLI_ACCORDS as A } from '../../../textes/etabli-chords';
  import { ETABLI_NOTES as N } from '../../../textes/etabli-notes';
  import { ETABLI_PARTS as P } from '../../../textes/etabli-parts';
  import { cleDeLaPlace } from '../../places';
  import type { PageDeSection } from '../../plan/pages';
  import { rangChoisi } from './chords/accords';
  import { vignetteDeLArc } from './chords/vignette';
  import { laGrille } from './notes/gestes.svelte';
  import { vignette } from './notes/vignette';
  import { vignetteDuGue } from './parts/vignette';
  import { pageDesIdees } from './tako/pages';

  /** La clé de la page, ses places, et les écrans de celle qu'on partage. */
  const PAGE = 'compose';
  const REGLER = 1;
  const VOLETS = ['arc', 'flute', 'escargot', 'grenouille', 'nid'] as const;
  type Volet = (typeof VOLETS)[number];
  const NOMS: Readonly<Record<Volet, string>> = {
    arc: A.accords,
    flute: A.accord,
    escargot: A.longueur,
    grenouille: A.arpege,
    nid: N.cetteNote,
  };
  const CLE = cleDeLaPlace(PAGE, REGLER);

  /** Sur un téléphone : la rangée du morceau et des accords, celle de la grille. */
  const RANGEES = { morceau: 0, grille: 1 } as const;
  const versLeVolet = (v: Volet): void => {
    etabli.amener(PAGE, RANGEES.morceau);
    etabli.amenerLeVolet(CLE, VOLETS.indexOf(v));
  };
  const versLaGrille = (): void => etabli.amener(PAGE, RANGEES.grille);

  export const auPlan: readonly PageDeSection[] = [
    { nom: P.nom, aller: () => etabli.amener(PAGE, RANGEES.morceau), libre: vignetteDuGue, unites: 128 },
    { nom: A.accords, aller: () => versLeVolet('arc'), libre: vignetteDeLArc, unites: 128 },
    { nom: A.accord, aller: () => versLeVolet('flute'), brique: () => pageDUnAccord(rangChoisi(), -1) },
    {
      nom: A.longueur,
      aller: () => versLeVolet('escargot'),
      brique: (p) => pageDe(p, { tranche: atelier.piste, rang: 0, id: 'motif.longueur' }),
    },
    {
      nom: A.arpege,
      pour: 'inst',
      aller: () => versLeVolet('grenouille'),
      brique: (p) => pageDe(p, { tranche: atelier.piste, rang: 0, id: 'motif.sens' }),
    },
    {
      nom: N.cetteNote,
      pour: 'inst',
      aller: () => versLeVolet('nid'),
      brique: () => {
        const rang = laGrille.reglee;
        return rang === null ? null : pageDUnPas(atelier.piste, rang, -1, 'nid');
      },
    },
    { nom: N.notes, pour: 'inst', aller: versLaGrille, libre: (p) => vignette(p, atelier.piste) },
    { nom: N.rythme, pour: 'kit', aller: versLaGrille, libre: (p) => vignette(p, atelier.piste) },
    { nom: N.tako, aller: versLaGrille, brique: (p) => pageDesIdees(p, atelier.piste) },
  ];
</script>

<script lang="ts">
  import { onDestroy, type Component } from 'svelte';

  import { auMorceau } from '../../../../modele';
  import { nomDuSon } from '../../../etat/vues';
  import { live } from '../../../etat/live.svelte';
  import { annoncer } from '../../annonces/annoncer';
  import { partieQuiTourne } from '../../boucle.svelte';
  import Lieu from '../../Lieu.svelte';
  import type { Acte, Place, Pose } from '../../places';
  import { enAttente } from './attente.svelte';
  import Arc from './chords/Arc.svelte';
  import Reglages from './chords/Reglages.svelte';
  import Grille from './notes/Grille.svelte';
  import Note from './notes/Note.svelte';
  import { copier, plein, retirer } from './parts/gestes';
  import Parts from './parts/Parts.svelte';

  const Tako = Object.values(
    import.meta.glob<{ default: Component<{ pose: Pose }> }>('./tako/Tako.svelte', { eager: true }),
  )[0]?.default;

  function vider(): void {
    if (laGrille.vider()) void annoncer('annonce-balai', { quoi: nomDuSon(atelier.projet, atelier.piste) });
  }

  function boucler(): void {
    partieQuiTourne.basculer();
    if (partieQuiTourne.oui) void annoncer('annonce-cerceau', { mesures: live.moment.mesures }, 1.4);
  }
  function copierLaPartie(): void {
    if (plein()) void annoncer('annonce-plateau', { quoi: P.parties }, 1.6);
    else copier();
  }
  const seule = $derived(atelier.valeur(auMorceau('morceau.nb_scenes')) < 2);
  const desParties = $derived<readonly Acte[]>([
    { mot: P.boucler, dire: P.boucleDit, faire: boucler, allume: partieQuiTourne.tourne },
    { mot: P.copier, dire: P.copierDit, faire: copierLaPartie },
    ...(seule ? [] : [{ mot: P.retirer, dire: P.retirerDit, faire: retirer }]),
  ]);

  const places = $derived<readonly Place[]>([
    { ecrans: [{ id: 'gue', noms: [P.nom], actes: desParties }] },
    { ecrans: VOLETS.map((id) => ({ id, noms: [NOMS[id]] })) },
    {
      large: true,
      ecrans: [{ id: 'grille', noms: [atelier.kit ? N.rythme : N.notes], actes: [{ mot: N.vider, faire: vider }] }],
    },
    { ecrans: [{ id: 'tako', noms: [N.tako], sansNom: true }] },
  ]);
  /** Voit-on THIS NOTE en ce moment ? La grille montre alors la note qu'il règle. */
  const regle = $derived(etabli.voletDe(CLE) === VOLETS.indexOf('nid'));

  // Ce que l'app propose ne vaut que pour la piste qu'on regarde : en changer, ou s'en aller, rend le morceau d'avant.
  $effect(() => {
    if (enAttente.ici !== null && !enAttente.la) enAttente.revenir();
  });
  onDestroy(() => enAttente.revenir());
</script>

<Lieu page={PAGE} {places} depart={RANGEES.grille}>
  {#snippet ecran(e, pose)}
    {#if e.id === 'grille'}
      <Grille
        largeur={pose.largeur}
        hauteur={pose.hauteur}
        choisir={() => etabli.amenerLeVolet(CLE, VOLETS.indexOf('nid'))}
        montrer={regle ? laGrille.reglee : null}
      />
    {:else if e.id === 'gue'}
      <Parts {pose} />
    {:else if e.id === 'arc'}
      <Arc {pose} />
    {:else if e.id === 'flute' || e.id === 'escargot' || e.id === 'grenouille'}
      <Reglages quoi={e.id} {pose} />
    {:else if e.id === 'nid'}
      <Note {pose} />
    {:else if e.id === 'tako' && Tako !== undefined}
      <Tako {pose} />
    {/if}
  {/snippet}
</Lieu>

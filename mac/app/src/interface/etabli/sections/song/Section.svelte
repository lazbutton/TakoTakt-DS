<!--
  SONG (S442), planches Song, SongNew, SongIphone : l'étagère des morceaux (NEW, OPEN, EXPORT), le métronome (TAP), la
  plume, et, à la même place, l'horloge et la lumière. Pas de CLICK : le moteur n'a pas de clic.
-->
<script lang="ts" module>
  import type { IdReglage } from '../../../../gen/registre';
  import { auMorceau, type Adresse, type Projet } from '../../../../modele';
  import { atelier } from '../../../etat/atelier.svelte';
  import { etabli } from '../../../etat/etabli.svelte';
  import { pageDe, pageDeLaLumiere, pageDeLaPlume, pageDesDisques, type Page } from '../../../pupitre/pages';
  import { ETABLI_SONG as T } from '../../../textes/etabli-song';
  import { lumiere } from '../../lumiere.svelte';
  import type { PageDeSection } from '../../plan/pages';
  import { etagere } from './etagere.svelte';
  import { debutDeLEtagere, TIENT } from './lois';
  import { plume } from './plume.svelte';

  /** Quinze disques à la fois, autour de celui qu'on a devant soi. */
  function lEtagere(): Page {
    const { liste, rang, tri, nomOuvert } = etagere;
    const de = debutDeLEtagere(rang, liste.length);
    return pageDesDisques(rang - de, tri, liste.slice(de, de + TIENT), nomOuvert);
  }
  const leTemps = (p: Projet): Page | null => pageDe(p, auMorceau('morceau.tempo'));
  const laPlume = (): Page => pageDeLaPlume(plume.montre, plume.place, plume.petites, plume.quoi);
  const lHorloge = (p: Projet): Page | null => pageDe(p, auMorceau('morceau.horloge'));
  const laLumiere = (): Page => pageDeLaLumiere(lumiere.clair, lumiere.repos, lumiere.veille);

  /** La place que se partagent CLOCK et SCREEN. */
  const PARTAGEE = 'song.3';
  const amener = (rangee: number, volet?: number) => (): void => {
    etabli.amener('song', rangee);
    if (volet !== undefined) etabli.amenerLeVolet(PARTAGEE, volet);
  };
  export const auPlan: readonly PageDeSection[] = [
    { nom: T.morceaux, aller: amener(0), brique: lEtagere },
    { nom: T.temps, aller: amener(0), brique: leTemps },
    { nom: T.nom, aller: amener(1), brique: laPlume },
    { nom: T.horloge, aller: amener(1, 0), brique: lHorloge },
    { nom: T.ecran, aller: amener(1, 1), brique: laLumiere },
  ];
</script>

<script lang="ts">
  import { flushSync } from 'svelte';

  import type { Nommable } from '../../../../modele';
  import { nouveauGeste } from '../../../composants/gestes';
  import { ETABLI_IPHONE as I } from '../../../textes/etabli-iphone';
  import { annoncer } from '../../annonces/annoncer';
  import { vibration } from '../../bande/vibration.svelte';
  import Brique from '../../Brique.svelte';
  import type { Molette, MoletteLibre } from '../../brique';
  import Lieu from '../../Lieu.svelte';
  import { mesure } from '../../mesure.svelte';
  import type { Acte, Place } from '../../places';
  import Departs from './Departs.svelte';
  import Saisie from './Saisie.svelte';
  import { disqueSous, placeSous, taper } from './lois';
  import { LUMIERE_D_ORIGINE, type QuelleLumiere } from '../../lumiere.svelte';

  /** Le nom de la feuille de NEW dans l'état (etabli.choix). */
  const DEPARTS = 'departs';

  // Le dossier se relit en arrivant, et quand le morceau ouvert change de fichier (un neuf qui s'enregistre).
  $effect(() => {
    void atelier.fichier;
    void etagere.relire();
  });
  // Ce qu'on a écrit d'un nom se garde en partant.
  $effect(() => () => void plume.garder());

  // --- TAP ------------------------------------------------------------------------------------------------------

  let coups: readonly number[] = [];
  let geste = 0;
  /** Tous les coups d'une même suite ne font qu'une annulation. */
  function battre(): void {
    const r = taper(coups, performance.now() / 1000);
    if (r.coups.length === 1) geste = nouveauGeste();
    coups = r.coups;
    if (r.tempo !== null) atelier.reglerTempo(r.tempo, geste);
    void annoncer('pieuvre-tape', { bpm: Math.round(atelier.valeur(auMorceau('morceau.tempo'))) }, 1.2, 'metronome');
  }

  // --- Ce qui ne se voit que dans la main (S450) ------------------------------------------------------------------

  /** Le nom qu'on tape : ce qu'on nomme et son nom d'avant ; null : pas de clavier. */
  let saisie = $state.raw<{ titre: string; nom: string; cible: Nommable } | null>(null);
  /** Ouvre le clavier du téléphone sur le nom que tient la plume. */
  function auClavier(): void {
    saisie = { titre: I.noms[plume.quoi] ?? '', nom: plume.nom, cible: plume.cible() };
    // Monté d'un trait : le champ prend la main dans le toucher même, sinon iOS ne sort pas son clavier.
    flushSync();
  }
  function ecrireLeNom(nom: string | null): void {
    const s = saisie;
    saisie = null;
    if (s !== null && nom !== null) plume.taper(s.cible, nom);
  }
  /** Sous un doigt seulement : ailleurs, la plume suffit (et la planche reste celle de la maquette). */
  const actesDuNom = $derived<readonly Acte[]>(
    mesure.doigt && plume.ecrit ? [{ mot: I.taper, dire: I.dire.taper, faire: auClavier }] : [],
  );
  /** La vibration se coupe là où il y en a une : un téléphone (un iPad n'en fait pas). */
  const actesDeLEcran = $derived.by((): readonly Acte[] => {
    if (window.atelier.vibrer === undefined || mesure.pour().facon !== 'court') return [];
    const oui = vibration.oui;
    return [
      {
        mot: oui ? I.vibreOui : I.vibreNon,
        dire: I.dire.vibrer,
        allume: oui,
        faire: () => {
          vibration.oui = !oui;
          // On la sent revenir.
          vibration.coup();
        },
      },
    ];
  });

  // --- Les places -----------------------------------------------------------------------------------------------

  const desMorceaux = $derived.by((): readonly Acte[] => [
    { mot: T.neuf, dire: T.dire.neuf, faire: () => etabli.ouvrir(DEPARTS) },
    ...(etagere.estOuvert
      ? []
      : [{ mot: T.ouvrir, dire: T.dire.ouvrir, allume: true, faire: () => void etagere.ouvrir() }]),
    { mot: T.exporter, dire: T.dire.exporter, allume: atelier.exporte, faire: () => void etagere.exporter() },
  ]);
  const places = $derived.by((): readonly Place[] => [
    { ecrans: [{ id: 'disques', noms: [T.morceaux], actes: desMorceaux }] },
    { ecrans: [{ id: 'metronome', noms: [T.temps], actes: [{ mot: T.taper, dire: T.dire.taper, faire: battre }] }] },
    { ecrans: [{ id: 'plume', noms: [T.nom], actes: actesDuNom }] },
    {
      ecrans: [
        { id: 'coucou', noms: [T.horloge] },
        { id: 'reverbere', noms: [T.ecran], actes: actesDeLEcran },
      ],
    },
  ]);

  // --- Les molettes ----------------------------------------------------------------------------------------------

  const DISQUES: readonly Molette[] = [
    {
      choix: true,
      tourner: (n) => etagere.choisir(etagere.rang + n),
      // Deux touchers : celui qu'on a devant soi s'ouvre.
      toucher: (deux) => {
        if (deux) void etagere.ouvrir();
      },
    },
    {
      choix: true,
      tourner: (n) => (etagere.tri = Math.min(Math.max(etagere.tri + n, 0), 2)),
      toucher: () => (etagere.tri = (etagere.tri + 1) % 3),
    },
    null,
    null,
  ];
  /** Le tempo et le swing tournent d'une unité par cran : ce que l'écran écrit. */
  const parUn = (id: IdReglage, defaut: number): MoletteLibre => ({
    tourner: (n, g) => atelier.regler(auMorceau(id), Math.round(atelier.valeur(auMorceau(id))) + n, g),
    toucher: (deux, g) => {
      if (deux) atelier.regler(auMorceau(id), defaut, g);
    },
  });
  const TEMPS: readonly Molette[] = [
    parUn('morceau.tempo', 120),
    parUn('morceau.swing', 50),
    auMorceau('morceau.tonique'),
    auMorceau('morceau.mode'),
  ];
  /** OFFSET n'a pas de réglage dans l'app, et OUT est la même chose que SEND. */
  const envoi: Adresse = auMorceau('morceau.envoi_horloge');
  const HORLOGE: readonly Molette[] = [auMorceau('morceau.horloge'), envoi, null, envoi];
  const clarte = (quoi: QuelleLumiere): MoletteLibre => ({
    tourner: (n) => lumiere.regler(quoi, lumiere[quoi] + n),
    toucher: (deux) => {
      if (deux) lumiere.regler(quoi, LUMIERE_D_ORIGINE[quoi]);
    },
  });
  const LUMIERE: readonly Molette[] = [clarte('clair'), clarte('repos'), clarte('veille'), null];

  const disques = $derived(lEtagere());
  const temps = $derived(leTemps(atelier.projet));
  const ecrite = $derived(laPlume());
  const horloge = $derived(lHorloge(atelier.projet));
  const eclairee = $derived(laLumiere());
  /** À l'heure d'un autre : des perles n'arrivent par le fil que s'il bat vraiment. */
  const recue = $derived({ recue: (atelier.claviers.horloge?.etat ?? 0) > 0 });

  /** Toucher une tranche l'amène devant. */
  function unDisque(x: number, y: number): boolean {
    const de = debutDeLEtagere(etagere.rang, etagere.liste.length);
    const i = disqueSous(etagere.liste.slice(de, de + TIENT), etagere.rang - de, x, y);
    if (i !== null) etagere.choisir(de + i);
    return i !== null;
  }
  /** Poser le doigt sur une lettre du nom y mène la plume ; le glisser la tourne. */
  function uneLettre(x: number, y: number): boolean {
    plume.viser(placeSous(x, y));
    return false;
  }
</script>

{#snippet departs(taille: { largeur: number; hauteur: number })}
  <Departs largeur={taille.largeur} hauteur={taille.hauteur} />
{/snippet}

{#if saisie !== null}
  <Saisie titre={saisie.titre} nom={saisie.nom} finir={ecrireLeNom} />
{/if}

<Lieu page="song" {places} feuille={etabli.choix === DEPARTS ? { titre: T.feuille, contenu: departs } : null}>
  {#snippet ecran(e, pose)}
    {const commun = $derived({ id: e.id, largeur: pose.largeur, ou: pose.ou })}
    {#if e.id === 'disques'}
      <Brique {...commun} page={disques} molettes={DISQUES} toucher={unDisque} />
    {:else if e.id === 'metronome'}
      <Brique {...commun} page={temps} molettes={TEMPS} />
    {:else if e.id === 'plume'}
      <Brique {...commun} page={ecrite} molettes={plume.molettes} toucher={uneLettre} />
    {:else if e.id === 'coucou'}
      <Brique {...commun} page={horloge} molettes={HORLOGE} plus={recue} />
    {:else}
      <Brique {...commun} page={eclairee} molettes={LUMIERE} />
    {/if}
  {/snippet}
</Lieu>

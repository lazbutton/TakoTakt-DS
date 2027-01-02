<!--
  La nouvelle fenêtre du Mac : une toile, d'un bord à l'autre (S601). Ce fichier ne fait que la poser, la mesurer, et lui
  donner la souris et le clavier ; ce qu'elle montre est dans ecran.svelte.ts, un lieu dans lieux/<nom>/lieu.ts. Le mode
  d'emploi : LISEZMOI.md.
-->
<script lang="ts">
  import { onMount, untrack } from 'svelte';

  import { atelier } from '../etat/atelier.svelte';
  import { brasEntree } from '../etat/bras-entree.svelte';
  import { direLeSilence } from '../bras/sound/entree';
  import { entree } from '../etat/entree.svelte';
  import { futs } from '../etat/futs.svelte';
  import { lieux } from '../etat/lieux.svelte';
  import { live } from '../etat/live.svelte';
  import { manettes } from '../etat/manettes.svelte';
  import { ecranDuBureau } from './manettes/ecran.svelte';
  import { magasin } from '../etat/magasin.svelte';
  import { seul } from '../etat/seul.svelte';
  import { battement } from '../etabli/battement.svelte';
  import { briques } from '../etabli/briques.svelte';
  import { annulation } from '../etabli/defaire';
  import { AnnoncesDeLApp } from '../etabli/vie.svelte';
  import { BUREAU } from '../textes/bureau-socle';
  import { touches as lesTouches } from './bandes/jouer/touches.svelte';
  import { enregistreur } from './banque/enregistrer.svelte';
  import { clavier } from './clavier';
  import { carte } from './compose/carte/etat.svelte';
  import { compose } from './compose/etat.svelte';
  import { lecture } from './compose/lecture.svelte';
  import { prise } from './rec/prise.svelte';
  import { metronome } from '../etat/metronome.svelte';
  import { avantLaScene, avantLeBras } from './live/attente.svelte';
  import { change } from './live/change.svelte';
  import { dit } from './compose/accords/dit.svelte';
  import { mix } from './mix/etat.svelte';
  import * as mouvement from './mouvement';
  import { mouvements } from './mouvement/registre';
  import { placeDuVolume } from './mix/reglages';
  import { sortie } from './feuilles/export/etat.svelte';
  import { commander } from './commandes';
  import { cote } from './harmonie/cote.svelte';
  import { idee } from './harmonie/idee.svelte';
  import { ecriture } from './compo/etat.svelte';
  import { jeu } from './compo/jeu.svelte';
  import { ecran } from './ecran.svelte';
  import { bureau } from './etat.svelte';
  import { versLaDs } from './feuilles/ds/etat.svelte';
  import { midi } from './feuilles/reglages/midi.svelte';
  import { reglages } from './feuilles/reglages/etat.svelte';
  import { reprise } from './feuilles/importer/etat.svelte';
  import { imports } from '../etat/import.svelte';
  import { chansons, montrerLesMorceaux } from './feuilles/songs/etat.svelte';
  import { son } from './sound/etat.svelte';
  import type { Touches } from './souris';
  import { court } from './traits';
  import {
    poserUnDessus,
    poserUneBande,
    poserUneFeuille,
    poserUnePiece,
    poserUnLieu,
    poserUnPanneau,
  } from './trouver.svelte';

  let racine: HTMLElement;
  let canvas: HTMLCanvasElement;
  let dessus: HTMLCanvasElement;
  let voile: HTMLCanvasElement;
  /** Svelte y remet null quand il s'en va. */
  let champ: HTMLInputElement | null | undefined = $state();
  const annonces = new AnnoncesDeLApp();

  const touches = (e: MouseEvent): Touches => ({ maj: e.shiftKey, alt: e.altKey, cmd: e.metaKey });
  const point = (e: MouseEvent): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return ecran.enUnites(e.clientX - r.left, e.clientY - r.top);
  };
  const former = (): void => {
    canvas.style.cursor = ecran.curseur;
  };
  function survoler(e: PointerEvent): void {
    const [x, y] = point(e);
    ecran.survoler({ x, y });
    if (ecran.souris.tient === null) former();
  }
  function appuyer(e: PointerEvent): void {
    if (e.button !== 0 && e.button !== 2) return;
    e.preventDefault();
    // Un clic ailleurs pose le nom qu'on écrivait.
    bureau.poserLaSaisie();
    canvas.focus();
    survoler(e);
    // ⌃ clic est le bouton droit du Mac.
    const droit = e.button === 2 || e.ctrlKey;
    if (!droit) canvas.setPointerCapture(e.pointerId);
    ecran.souris.appuyer(...point(e), e.timeStamp, touches(e), droit);
    ecran.montrer();
  }
  function lever(e: PointerEvent, annule = false): void {
    ecran.souris.lacher(annule);
    survoler(e);
  }
  function rouler(e: WheelEvent): void {
    e.preventDefault();
    // Deux doigts qui s'écartent arrivent ici avec ⌃ : ce n'est pas la molette.
    if (!e.ctrlKey) ecran.souris.rouler(...point(e), e.deltaX, e.deltaY, e.timeStamp, touches(e));
  }

  const porteDesFichiers = (e: DragEvent): boolean => e.dataTransfer?.types.includes('Files') === true;
  function survolerDesFichiers(e: DragEvent): void {
    if (!porteDesFichiers(e) || e.dataTransfer === null) return;
    // Sans cela, la page refuserait ce qu'on lâche ; hors d'une cible qui en veut, elle le refuse.
    e.preventDefault();
    const [x, y] = point(e);
    const combien = [...e.dataTransfer.items].filter((i) => i.kind === 'file').length;
    e.dataTransfer.dropEffect = ecran.viser({ x, y }, Math.max(combien, 1)) ? 'copy' : 'none';
  }
  function lacherDesFichiers(e: DragEvent): void {
    if (!porteDesFichiers(e)) return;
    e.preventDefault();
    const [x, y] = point(e);
    ecran.deposer({ x, y }, [...(e.dataTransfer?.files ?? [])]);
  }

  const ecrit = (e: Event): boolean => e.target instanceof HTMLElement && e.target.matches('input, textarea');
  function enfoncer(e: KeyboardEvent): void {
    if (e.defaultPrevented) return;
    if (e.target === champ) {
      if (e.key === 'Enter') bureau.poserLaSaisie();
      else if (e.key === 'Escape') bureau.saisie = null;
      else return;
      e.preventDefault();
      return;
    }
    if (ecrit(e) || !clavier.enfoncer(e)) return;
    e.preventDefault();
    // Comme un clic : ce qu'elle change se voit, et se touche, sans attendre l'image d'après.
    ecran.montrer();
  }
  function noter(): void {
    if (!champ || document.activeElement !== champ) return;
    bureau.ecrire(champ.value, champ.selectionStart ?? 0, champ.selectionEnd ?? 0);
  }

  onMount(() => {
    const mesurer = (): void => {
      ecran.mesure = { l: racine.clientWidth, h: racine.clientHeight };
    };
    mesurer();
    const yeux = new ResizeObserver(mesurer);
    yeux.observe(racine);
    // Quoi qu'il arrive, rien ne reste tenu : l'app passée derrière, la fenêtre cachée.
    const toutLacher = (): void => {
      ecran.souris.toutLacher();
      clavier.toutLacher();
    };
    const cachee = (): void => {
      if (document.visibilityState === 'hidden') toutLacher();
    };
    window.addEventListener('blur', toutLacher);
    document.addEventListener('visibilitychange', cachee);
    document.addEventListener('selectionchange', noter);
    lieux.commande = commander;
    // Ici, le morceau s'enregistre seul (../etat/seul.svelte.ts). Changé sur un autre appareil : la colonne le dit d'un dessin.
    const finirDEcrire = seul.commencer((quoi, nom) => {
      if (quoi === 'separe') briques.passer('annonce-copie', { quoi: court(nom) }, 2.2);
      else briques.passer('pieuvre-noeud', { charge: 100 }, 1.6);
    });
    const finirDeSuivre = chansons.suivre();
    // Sans dernier morceau, l'app s'ouvre sur le départ d'avant : ici, c'est la feuille des morceaux qui le montre.
    const depart = lieux.feuille?.nom === 'depart';
    // Aucune feuille de la fenêtre d'avant ne se montre ici.
    while (lieux.feuille !== null) lieux.fermer();
    atelier.reprendreLaPlace();
    if (depart) montrerLesMorceaux(true);
    const debrancher = ecran.brancher(canvas, dessus, voile);
    canvas.focus();
    // Le menu montre laquelle est là, et ce qu'elle sait ouvrir.
    window.atelier.menu?.montrer?.({ neuve: true, lieux: bureau.lieux.filter((l) => bureau.estFait(l)) });
    brasEntree.auSilence = direLeSilence;
    // Pour les essais, et pour qui regarde la page de près.
    Object.assign(window, {
      bureauOuvert: {
        atelier,
        brasEntree,
        bureau,
        chansons,
        versLaDs,
        midi,
        reglages,
        reprise,
        imports,
        ecran,
        clavier,
        touches: lesTouches,
        prise,
        entree,
        enregistreur,
        metronome,
        mix,
        sortie,
        enPlace: placeDuVolume,
        ecriture,
        idee,
        cote,
        futs,
        son,
        jeu,
        live,
        enLive: { avantLaScene, avantLeBras, change },
        harmony: dit,
        magasin,
        lieux,
        battement,
        briques,
        annulation,
        poserUnLieu,
        poserUneFeuille,
        poserUnPanneau,
        poserUneBande,
        poserUnePiece,
        poserUnDessus,
        mouvement,
        mouvements,
        compose,
        carte,
        lecture,
      },
    });
    return () => {
      toutLacher();
      yeux.disconnect();
      window.removeEventListener('blur', toutLacher);
      document.removeEventListener('visibilitychange', cachee);
      document.removeEventListener('selectionchange', noter);
      if (lieux.commande === commander) lieux.commande = null;
      finirDEcrire();
      finirDeSuivre();
      debrancher();
      bureau.fermer();
      Object.assign(window, { bureauOuvert: undefined });
    };
  });

  // Ce que l'app annonce passe sur la pieuvre, d'un dessin, comme sur l'iPhone.
  $effect(() => annonces.releverLesErreurs());
  $effect(() => annonces.releverLeMoteur());
  $effect(() => annonces.passer());
  // SOUND regarde le moteur, et garde un réglage choisi.
  $effect(() => son.regarder());
  $effect(() => son.garderUnReglage());
  // L'écran d'avant l'envoi cherche où envoyer.
  $effect(() => versLaDs.suivre());
  // Les contrôleurs mènent cette fenêtre-ci.
  $effect(() => untrack(() => manettes.suivreCetEcran(ecranDuBureau)));
  // Les réglages demandent au moteur ce qu'ils montrent.
  $effect(() => reglages.suivre());
  // Un morceau que la DS envoie, ou qu'on ouvre du Finder, se montre ici ; et ses deux écrans.
  $effect(() => {
    imports.ecran = { ouvert: () => reprise.ouverte, montrer: () => reprise.montrer(), ranger: () => bureau.fermer() };
    return () => (imports.ecran = null);
  });
  $effect(() => reprise.suivre());
  // COMPOSE mène la lecture, et la mène encore dans MIX.
  $effect(() => lecture.suivre());
  // REC suit la lecture.
  $effect(() => prise.suivre());
  // Le vrai champ du nom qu'on écrit : caché, il a le clavier ; la toile montre ce qu'il contient.
  $effect(() => {
    if (!champ) return canvas.focus();
    champ.focus();
    champ.select();
  });
</script>

<svelte:window
  onkeydown={enfoncer}
  onkeyup={(e) => clavier.lever(e)}
  ondragover={survolerDesFichiers}
  ondrop={lacherDesFichiers}
  ondragleave={(e) => {
    if (e.relatedTarget === null) ecran.viser(null, 0);
  }}
/>

<div
  bind:this={racine}
  class="bureau"
  data-fenetre="bureau"
  data-lieu={bureau.lieu}
  data-feuille={bureau.feuille ?? ''}
>
  <canvas
    bind:this={canvas}
    tabindex="-1"
    aria-label="{BUREAU.dit}, {atelier.titre}"
    onpointerdown={appuyer}
    onpointermove={(e) => {
      ecran.souris.bouger(...point(e), touches(e));
      survoler(e);
    }}
    onpointerup={(e) => {
      if (e.button === 0) lever(e);
    }}
    onpointercancel={(e) => lever(e, true)}
    onlostpointercapture={() => ecran.souris.lacher(true)}
    onpointerleave={() => ecran.survoler(null)}
    onwheel={rouler}
    oncontextmenu={(e) => e.preventDefault()}
  ></canvas>
  <!-- Ce qui passe devant sans refaire ce qu'il couvre ; puis le fondu. La souris, elle, est à la première. -->
  <canvas bind:this={dessus} class="dessus"></canvas>
  <canvas bind:this={voile} class="voile"></canvas>
  <!-- Les vides de la barre déplacent la fenêtre : macOS les prend, la page ne les voit pas. -->
  {#each ecran.prises as p, i (i)}
    <div class="prise" style:left="{p.x}px" style:top="{p.y}px" style:width="{p.l}px" style:height="{p.h}px"></div>
  {/each}
  {#if bureau.saisie !== null}
    <input
      bind:this={champ}
      type="text"
      aria-label={BUREAU.nom}
      value={bureau.saisie.avant}
      maxlength={bureau.saisie.max}
      spellcheck="false"
      autocomplete="off"
      oninput={noter}
    />
  {/if}
</div>

<style>
  .bureau {
    position: relative;
    height: 100%;
    background: #000;
    overflow: hidden;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    outline: none;
    touch-action: none;
  }
  .dessus,
  .voile {
    pointer-events: none;
  }
  .voile {
    opacity: 0;
  }
  .prise {
    position: absolute;
    -webkit-app-region: drag;
  }
  input {
    position: absolute;
    left: 0;
    bottom: 0;
    width: 1px;
    height: 1px;
    padding: 0;
    border: 0;
    opacity: 0;
    pointer-events: none;
  }
</style>

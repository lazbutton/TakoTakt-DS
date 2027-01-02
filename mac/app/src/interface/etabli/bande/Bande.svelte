<script lang="ts">
  // La bande : ce qu'on joue en bas (S412). Les touches d'un instrument, les huit fûts d'un kit, les scènes, ou les
  // pistes qu'on coupe. Autant de doigts qu'on veut ; glisser d'une touche à l'autre joue la suivante ; plus bas sur la
  // touche, plus fort. Elle remplit la place qu'on lui donne et n'en demande pas : c'est l'établi qui la mesure.
  //
  // Le socle la pose et dit ce qu'elle porte (enBas() de ../places.ts).
  import { onDestroy, untrack } from 'svelte';

  import { estUnKit, lesPistes, nomDeLaPiste, sorteDe } from '../../../modele';
  import { nomDeNote } from '../../composants/touches';
  import { gammeDe } from '../../ecrans/morceau/gamme';
  import { NOIRE as TEMPS, Partition } from '../../ecrans/pas/partition';
  import { atelier } from '../../etat/atelier.svelte';
  import { ouSuite } from '../../etat/suite.svelte';
  import { futs } from '../../etat/futs.svelte';
  import { lieux } from '../../etat/lieux.svelte';
  import { live } from '../../etat/live.svelte';
  import { estCoupee, estSeule } from '../../modes/zones/pistes/gestes';
  import { FUTS } from '../../pupitre/lecture';
  import { nomsDesScenes } from '../../pupitre/morceau';
  import { ETABLI_BANDE } from '../../textes/etabli-bande';
  import type { EnBas } from '../places';
  import { ToileLibre } from '../toile';
  import { forceDe, premiereTouche, sousLeDoigt, touchesDeLaBande } from './clavier';
  import { dessinerRonds, dessinerTouches, echelleDesRonds, type Rond } from './dessin';
  import { Doigts, type Sous } from './doigts';
  import { PistesTenues } from './pistes';
  import { prise } from './prise.svelte';
  import { vibration } from './vibration.svelte';

  interface Props {
    quoi: EnBas;
    /** La place qu'on lui donne, en points. */
    largeur: number;
    hauteur: number;
    /** Combien de touches blanches y tiennent à 44 points. */
    touches: number;
  }
  let { quoi, largeur, hauteur, touches }: Props = $props();

  /** La force d'un rond pris au clavier. */
  const FORCE = 100;
  let [fenetreL, fenetreH] = $state([globalThis.innerWidth, globalThis.innerHeight]);
  /** Un point de dessin en vaut autant à l'écran ; un grand moniteur agrandit un peu les traits et les noms (Z() de la
   * maquette). */
  const k = $derived(2.5 * Math.min(Math.max(Math.min(fenetreL / 1440, fenetreH / 860), 1), 1.4));

  // --- Les touches ---------------------------------------------------------------------------------------------
  const chemin = $derived(atelier.fichier?.chemin);
  const sorte = $derived(sorteDe(atelier.projet, atelier.piste));
  /** Choisi en arrivant sur la piste : écrire une note ne déplace pas les touches sous les doigts. */
  const premiere = $derived.by(() => {
    void [chemin, sorte];
    const [tranche, n] = [atelier.piste, touches];
    return untrack(() => premiereTouche(atelier.projet, tranche, notesDuMotif(tranche), n));
  });
  const clavier = $derived(touchesDeLaBande(premiere, touches, largeur, hauteur));
  const gamme = $derived(gammeDe(atelier.projet));
  const dansLaGamme = $derived(new Set(gamme.demiTons.map((d) => (gamme.tonique + d) % 12)));

  function notesDuMotif(tranche: number): number[] {
    const piste = atelier.projet.pistes[tranche];
    if (piste === undefined || estUnKit(tranche, piste)) return [];
    const p = new Partition(atelier.projet.morceau, piste, tranche, { suite: ouSuite().suite });
    return p.joues(0, 16 * TEMPS).flatMap((x) => [...x.notes]);
  }

  // --- Les ronds -----------------------------------------------------------------------------------------------
  const places = $derived(lesPistes(atelier.projet).map((x) => x.tranche));
  const ronds = $derived.by((): readonly Rond[] => {
    if (quoi === 'futs')
      return FUTS.map((nom, i) => ({ nom, la: futs.choisi === i, plein: atelier.jeu.futs.includes(i) }));
    if (quoi === 'scenes') {
      const { scene, suivante } = live.moment;
      return nomsDesScenes(atelier.projet).map((nom, i) => ({
        nom,
        la: i === scene,
        plein: i === scene,
        suite: i === suivante && i !== scene,
      }));
    }
    if (quoi === 'pistes') {
      // L'écoute seule l'emporte sur le muet : tant qu'une piste est seule, les autres s'éteignent, sans être coupées.
      const seules = places.some(estSeule);
      return places.map((t) => {
        const coupe = estCoupee(t);
        const la = seules ? estSeule(t) : !coupe;
        return { nom: nomDeLaPiste(atelier.projet, t), la, plein: la, coupe };
      });
    }
    return [];
  });

  /** Ce qu'on peut toucher : de quoi le dire à VoiceOver, et le mesurer. */
  const cibles = $derived(
    quoi === 'touches'
      ? clavier.map((t) => ({
          cible: t.note,
          nom: nomDeNote(t.note),
          marche: atelier.jeu.notes.includes(t.note),
          x: t.x,
          l: t.l,
          h: t.h,
        }))
      : ronds.map((r, i) => ({
          cible: i,
          nom: r.nom,
          marche: quoi === 'futs' ? r.plein : r.la,
          x: (i * largeur) / ronds.length,
          l: largeur / ronds.length,
          h: hauteur,
        })),
  );

  // --- Les doigts ----------------------------------------------------------------------------------------------
  function jouer(cible: number, force: number): (() => void) | null {
    vibration.coup();
    const tranche = atelier.piste;
    switch (quoi) {
      case 'touches': {
        atelier.jeu.jouer(tranche, cible, force);
        const finir = prise.noter(tranche, cible, force);
        return () => {
          atelier.jeu.relacher(cible);
          finir();
        };
      }
      case 'futs':
        // Un fût joué se choisit de lui-même (etat/futs.svelte.ts).
        atelier.jeu.frapper(tranche, cible, force);
        return () => atelier.jeu.lever(cible);
      case 'scenes':
        atelier.lancerScene(cible);
        return null;
      case 'pistes': {
        const t = places[cible];
        return t === undefined ? null : pistes.prendre(t);
      }
    }
  }
  const doigts = new Doigts(jouer);
  /** Tenir une piste l'écoute seule ; la toucher la coupe, ou la rend. */
  const pistes = new PistesTenues(() => vibration.coup());
  /** Un doigt que le système reprend, une page quittée : ce qui était tenu se lâche, et rien d'autre ne se fait. */
  const abandonner = (faire: () => void) => (): void => pistes.abandonner(faire);
  const toutLever = abandonner(() => doigts.toutLever());

  let lieu: HTMLElement;
  function sous(e: PointerEvent): Sous | null {
    const r = lieu.getBoundingClientRect();
    const x = ((e.clientX - r.left) * largeur) / Math.max(r.width, 1);
    const y = ((e.clientY - r.top) * hauteur) / Math.max(r.height, 1);
    if (quoi === 'touches') return sousLeDoigt(clavier, largeur, hauteur, x, y, doigts.cibleDe(e.pointerId));
    const n = ronds.length;
    if (n === 0) return null;
    const cible = Math.min(Math.max(Math.floor((x * n) / largeur), 0), n - 1);
    return { cible, force: forceDe(Math.min(Math.max(y, 0), hauteur), hauteur) };
  }
  function poser(e: PointerEvent): void {
    if (e.button !== 0 || e.ctrlKey) return;
    e.preventDefault();
    lieu.setPointerCapture(e.pointerId);
    doigts.poser(e.pointerId, sous(e), quoi === 'touches' || quoi === 'futs');
  }
  const glisser = (e: PointerEvent): void => doigts.glisser(e.pointerId, sous(e));
  const lever = (e: PointerEvent): void => doigts.lever(e.pointerId);
  const perdre = (e: PointerEvent): void => abandonner(() => doigts.lever(e.pointerId))();

  /** Au clavier, un rond choisi se joue avec Entrée ou la barre d'espace : un doigt d'un autre numéro. */
  const doigtDuClavier = (cible: number): number => -1 - cible;
  const deTenue = (e: KeyboardEvent): boolean => e.key === 'Enter' || e.key === ' ';

  // Quoi qu'il arrive, rien ne reste tenu : la page quittée, l'app passée derrière, une feuille par-dessus, une bande qui
  // porte autre chose. (Un moteur tombé ne tient plus rien, et une page tombée emporte son moteur.)
  $effect(() => {
    const cachee = (): void => {
      if (document.visibilityState === 'hidden') toutLever();
    };
    window.addEventListener('blur', toutLever);
    window.addEventListener('pagehide', toutLever);
    document.addEventListener('visibilitychange', cachee);
    return () => {
      window.removeEventListener('blur', toutLever);
      window.removeEventListener('pagehide', toutLever);
      document.removeEventListener('visibilitychange', cachee);
    };
  });
  $effect(() => {
    void [quoi, lieux.feuille];
    untrack(toutLever);
  });
  onDestroy(toutLever);

  // --- Le dessin -----------------------------------------------------------------------------------------------
  let canvas: HTMLCanvasElement;
  let toile: ToileLibre | null = null;
  let demande = 0;
  // À l'image suivante : la note est déjà partie, et trois doigts posés ensemble ne font qu'un dessin.
  $effect(() => {
    const [q, l, h, e] = [quoi, largeur, hauteur, k];
    const etat = { touches: clavier, gamme: dansLaGamme, tonique: gamme.tonique, tenues: atelier.jeu.notes };
    const r = ronds;
    cancelAnimationFrame(demande);
    demande = requestAnimationFrame(() => {
      toile ??= new ToileLibre(canvas);
      if (q === 'touches') dessinerTouches(toile.regler(l, h, e), etat, h, e);
      else {
        const x = echelleDesRonds(r, l, e);
        dessinerRonds(toile.regler(l, h, x), r, l, h, x);
      }
    });
  });
  onDestroy(() => cancelAnimationFrame(demande));
</script>

<svelte:window bind:innerWidth={fenetreL} bind:innerHeight={fenetreH} />

<div
  bind:this={lieu}
  class="jeu"
  role="group"
  aria-label={ETABLI_BANDE.noms[quoi]}
  data-quoi={quoi}
  style:width="{largeur}px"
  style:height="{hauteur}px"
  onpointerdown={poser}
  onpointermove={glisser}
  onpointerup={lever}
  onpointercancel={perdre}
  onlostpointercapture={perdre}
>
  <canvas bind:this={canvas} aria-hidden="true"></canvas>
  {#each cibles as c (c.cible)}
    {#if quoi === 'touches'}
      <span
        role="button"
        tabindex="-1"
        aria-label={c.nom}
        aria-pressed={c.marche}
        data-cible={c.cible}
        style:left="{c.x}px"
        style:width="{c.l}px"
        style:height="{c.h}px"
      ></span>
    {:else}
      <button
        type="button"
        aria-label={c.nom}
        aria-pressed={c.marche}
        data-cible={c.cible}
        style:left="{c.x}px"
        style:width="{c.l}px"
        style:height="{c.h}px"
        onkeydown={(e) => {
          if (!deTenue(e) || e.metaKey || e.ctrlKey || e.altKey) return;
          e.preventDefault();
          e.stopPropagation();
          if (!e.repeat) doigts.poser(doigtDuClavier(c.cible), { cible: c.cible, force: FORCE });
        }}
        onkeyup={(e) => {
          if (deTenue(e)) doigts.lever(doigtDuClavier(c.cible));
        }}
        onblur={abandonner(() => doigts.lever(doigtDuClavier(c.cible)))}
      ></button>
    {/if}
  {/each}
</div>

<style>
  .jeu {
    position: relative;
    flex: none;
    cursor: pointer;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  /* Ils ne prennent pas les doigts : c'est la bande qui les suit, d'une touche à l'autre. */
  span,
  button {
    position: absolute;
    top: 0;
    padding: 0;
    border: 0;
    background: none;
    pointer-events: none;
  }
</style>

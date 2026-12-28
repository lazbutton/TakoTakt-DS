<!--
  Une brique : un dessin du Pupitre sur un écran noir de deux sur un, et ses quatre molettes à l'aplomb de leurs
  valeurs. Ce qu'elle montre vient d'une page de ../pupitre/pages.ts (pageDe, pageDUnFil, pageDeLaChaine…), donc du
  vrai morceau ; ce qu'on y règle s'écrit par atelier.regler, le même numéro de geste tout le long d'un glissé : une
  seule annulation.

    <Brique id="iris" page={pageDe(atelier.projet, coupure)} molettes={[coupure, reso, mordant, bruit]} largeur={l} />

  Glisser une valeur de bas en haut ou de gauche à droite la règle ; la roulette aussi. Un choix avance d'un par toucher.
  Deux touchers sur un nombre le rendent à sa valeur d'origine. Elle ne se redessine que si son état change, si la
  lecture tourne, ou si quelque chose passe dessus (briques.svelte.ts). Le mode d'emploi : LISEZMOI.md.
-->
<script lang="ts" module>
  export type { Molette, MoletteLibre, Suite } from './brique';
</script>

<script lang="ts">
  import { onMount, untrack } from 'svelte';

  import { reglage } from '../../gen/registre';
  import { nouveauGeste } from '../composants/gestes';
  import { atelier } from '../etat/atelier.svelte';
  import { dessiner as poserLeDessin, type Sujet } from '../pupitre/dessin';
  import { ECRANS, type Ecran } from '../pupitre/ecrans/tous.js';
  import { secondes } from '../pupitre/morceau';
  import type { Page } from '../pupitre/pages';
  import { battement, type Dessinable } from './battement.svelte';
  import {
    estLibre,
    margeDe,
    moletteSous,
    motSous,
    parChoix,
    PAS_DE_LA_ROULETTE,
    PAS_DU_GLISSE,
    suivant,
    surLaDalle,
    tourner,
    type Molette,
    type Suite,
  } from './brique';
  import { briques } from './briques.svelte';
  import { eclairer, finesse, motsDe, ToileEcran, type MotEcrit } from './toile';

  interface Props {
    /** Son nom sur la page : celui que l'état, les annonces et les essais lui connaissent (data-ecran). */
    id: string;
    /** Ce qu'elle montre ; null : rien (elle reste noire). */
    page: Page | null;
    /** Ce qu'écrit chacune de ses quatre molettes ; sans rien : elle montre, et ne se règle pas. */
    molettes?: readonly Molette[];
    /** Sa largeur, en points de la page ; elle est deux fois moins haute. */
    largeur: number;
    /** Où elle est posée : une annonce préfère l'étagère, et ne passe pas sur une petite. */
    ou?: 'etabli' | 'etagere' | 'petite';
    /** Ce que le dessin lit par-dessus ce que dit sa page : un nom à la place d'un autre, un cartouche laissé vide. */
    plus?: Readonly<Record<string, unknown>>;
    /** Le dessin, s'il n'est pas au Pupitre (un de ./ecrans/ qui a sa FICHE : le boulier) ; sans rien : celui de sa page. */
    dessin?: Ecran;
    /** Sa lumière, de 0 à 1 : un écran qu'on ne règle pas en ce moment est plus sombre. */
    lueur?: number;
    /** Ce qu'en dit un lecteur d'écran ; sans rien : son nom. */
    dire?: string;
    /** Un toucher qui n'est pas pour une molette : le point sur la dalle (128 × 64), le mot touché s'il y en a un.
     * Vrai : c'est pris, la molette de la colonne ne bouge pas. Une suite : le doigt est à lui jusqu'à ce qu'il se lève. */
    toucher?: (x: number, y: number, mot: string | null) => boolean | Suite;
  }
  const {
    id,
    page,
    molettes = [],
    largeur,
    ou = 'etabli',
    plus,
    dessin: sien,
    lueur = 1,
    dire,
    toucher,
  }: Props = $props();

  /** Avant, un appui n'est pas encore un glissé ; en points de la page. */
  const LOIN = 5;
  /** Un second toucher vient avant, en secondes. */
  const DEUX = 0.35;
  /** La molette qu'on vient de lâcher reste allumée ce temps-là, en millisecondes. */
  const RESTE = 500;

  let canvas = $state<HTMLCanvasElement>();
  let toile: ToileEcran | null = null;
  /** La molette qu'on tourne, ou que la souris survole ; −1 : aucune. */
  let actif = $state(-1);
  let mots: readonly MotEcrit[] = [];
  let dit = false;

  const marge = $derived(margeDe(largeur));
  const fiche = $derived(page === null ? undefined : (sien ?? ECRANS[page.ecran])?.FICHE);
  const projet = $derived(atelier.essai ?? atelier.projet);

  function sujet(): Sujet | null {
    const d = battement.direct;
    if (d === null) return null;
    const passe = briques.sur(id);
    if (passe !== null)
      return {
        cle: passe.ecran,
        ecran: passe.ecran,
        nature: 'annonce',
        t: battement.n - passe.debut,
        v: 1,
        tranche: atelier.piste,
        etat: { v: [0, 0, 0, 0], ...passe.etat, actif: -1 },
      };
    if (page === null) return null;
    const { v, ...reste } = page.etat(projet, d);
    const noms = page.noms?.(projet);
    const dits = page.dits?.(projet);
    return {
      cle: page.cle,
      ecran: page.ecran,
      nature: 'geste',
      t: secondes(page.pas?.(projet, d) ?? d.pas),
      v: battement.allure,
      tranche: page.tranche,
      etat: { ...reste, ...plus, v, actif },
      ...(noms === undefined ? {} : { noms }),
      ...(dits === undefined ? {} : { dits }),
    };
  }

  const dessin: Dessinable = {
    sale: true,
    vivante: () => briques.sur(id) !== null,
    lacher() {
      if (canvas !== undefined) canvas.width = canvas.height = 0;
    },
    dessiner() {
      if (toile === null) return;
      // Son image lâchée (la mémoire manquait) : elle reprend sa taille.
      if (canvas?.width === 0) toile.tailler((largeur - 2 * marge) * finesse());
      toile.effacer();
      // Une annonce passe en pleine lumière, même sur un écran qu'on tient sombre.
      eclairer(toile, briques.sur(id) === null ? lueur : 1);
      try {
        const s = sujet();
        if (s !== null && s.ecran === page?.ecran && sien !== undefined) sien.dessiner(toile, s.etat, s.t);
        else if (s !== null) poserLeDessin(toile, s, 0);
      } catch (x) {
        // Un dessin qui échoue laisse son écran noir, et le dit une fois : le morceau, lui, continue.
        if (!dit) console.error(`établi, ${id} :`, x);
        dit = true;
      }
      toile.finir();
      mots = motsDe(toile);
    },
  };

  onMount(() => {
    if (canvas === undefined) return;
    toile = new ToileEcran(canvas);
    const fins = [
      battement.inscrire(dessin),
      briques.poser({
        id,
        ou,
        tenue: () => prise !== null || suivi !== null || performance.now() / 1000 - roulee.quand < ROULEE_TENUE,
      }),
      // La roulette règle sans faire défiler : il faut pouvoir la retenir.
      (() => {
        const c = canvas;
        c.addEventListener('wheel', rouler, { passive: false });
        return () => c.removeEventListener('wheel', rouler);
      })(),
    ];
    return () => fins.forEach((f) => f());
  });
  // Sa taille : celle de son dessin, en pixels de l'appareil.
  $effect(() => {
    const l = (largeur - 2 * marge) * finesse();
    untrack(() => toile?.tailler(l));
    dessin.sale = true;
    battement.reveiller();
  });
  // Ce qu'elle montre a changé : une image, pas plus.
  $effect(() => {
    void [page, plus, lueur, actif, projet, briques.passage];
    dessin.sale = true;
    battement.reveiller();
  });

  // --- Les molettes -------------------------------------------------------------------------------

  /** Les noms des quatre, tels que le dessin les écrit : ceux du son quand il a les siens. */
  const noms = (): readonly (string | undefined)[] => {
    const siens = page?.noms?.(projet);
    return (fiche?.molettes ?? []).map((m, i) => (siens?.[i] !== undefined && siens[i] !== '' ? siens[i] : m.nom));
  };
  const valeurs = (): readonly number[] =>
    page === null || battement.direct === null ? [] : page.etat(projet, battement.direct).v;
  /** Celle qu'on a sous ce point de la dalle, si elle écrit quelque chose. */
  function moletteEn(x: number, y: number, large: boolean): number {
    if (fiche === undefined) return -1;
    const i = moletteSous(fiche.molettes, noms(), valeurs(), mots, x, y, large);
    return i >= 0 && (molettes[i] ?? null) !== null ? i : -1;
  }
  const seChoisit = (m: Molette): boolean =>
    m === null ? false : estLibre(m) ? m.choix === true : parChoix(reglage(m.id));
  function tournerDe(m: Molette, crans: number, geste: number): void {
    if (m === null || crans === 0) return;
    if (estLibre(m)) return m.tourner(crans, geste);
    const v = atelier.valeur(m);
    const w = tourner(reglage(m.id), v, crans);
    if (w !== v) atelier.regler(m, w, geste);
  }
  function toucherLa(m: Molette, deux: boolean, geste: number): void {
    if (m === null) return;
    if (estLibre(m)) return m.toucher?.(deux, geste);
    const r = reglage(m.id);
    const v = atelier.valeur(m);
    const w = parChoix(r) ? suivant(r, v) : deux ? r.defaut : v;
    if (w !== v) atelier.regler(m, w, geste);
  }

  // --- Le doigt, la souris, la roulette -----------------------------------------------------------

  interface Prise {
    readonly i: number;
    readonly geste: number;
    readonly x0: number;
    readonly y0: number;
    xa: number;
    ya: number;
    loin: boolean;
    reste: number;
  }
  let prise: Prise | null = null;
  /** Le doigt que l'écran a gardé pour lui. */
  let suivi: { readonly doigt: number; readonly suite: Suite } | null = null;
  let dernier = { quand: -Infinity, i: -1, geste: 0 };
  let extinction: ReturnType<typeof setTimeout> | undefined;
  let roulee = { quand: -Infinity, i: -1, geste: 0, reste: 0 };
  /** Après la roulette, l'écran qu'on règle reste à soi ce temps, en secondes : une annonce n'y passe pas. */
  const ROULEE_TENUE = 1;

  function place(e: MouseEvent): [number, number] {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return surLaDalle(e.clientX - r.left, e.clientY - r.top, r.width, r.height, marge);
  }
  function appui(e: PointerEvent): void {
    if (e.button !== 0 || prise !== null || suivi !== null || page === null) return;
    const [x, y] = place(e);
    const pris = toucher?.(x, y, motSous(mots, x, y, 3)?.s ?? null) ?? false;
    if (pris === true) return;
    if (pris !== false) {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      suivi = { doigt: e.pointerId, suite: pris };
      return;
    }
    const i = moletteEn(x, y, true);
    if (i < 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    clearTimeout(extinction);
    // Deux touchers coup sur coup sur la même sont un seul geste : une seule annulation.
    const suite = dernier.i === i && performance.now() / 1000 - dernier.quand < DEUX;
    prise = {
      i,
      geste: suite ? dernier.geste : nouveauGeste(),
      x0: e.clientX,
      y0: e.clientY,
      xa: e.clientX,
      ya: e.clientY,
      loin: false,
      reste: 0,
    };
    actif = i;
  }
  function bouge(e: PointerEvent): void {
    if (suivi !== null) {
      if (e.pointerId === suivi.doigt) suivi.suite.bouge?.(...place(e));
      return;
    }
    const p = prise;
    if (p === null) {
      // Sous la souris, la molette qu'on réglerait s'allume.
      if (e.pointerType === 'mouse') actif = moletteEn(...place(e), false);
      return;
    }
    if (!p.loin && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < LOIN) return;
    p.loin = true;
    const m = molettes[p.i] ?? null;
    // Vers le haut ou vers la droite : plus.
    p.reste += (e.clientX - p.xa - (e.clientY - p.ya)) / (seChoisit(m) ? PAS_DU_GLISSE.choix : PAS_DU_GLISSE.nombre);
    p.xa = e.clientX;
    p.ya = e.clientY;
    const crans = Math.trunc(p.reste);
    if (crans === 0) return;
    p.reste -= crans;
    tournerDe(m, crans, p.geste);
  }
  function leve(e: PointerEvent, annule: boolean): void {
    if (suivi?.doigt === e.pointerId) {
      const { suite } = suivi;
      suivi = null;
      suite.fin?.(annule);
      return;
    }
    const p = prise;
    if (p === null) return;
    prise = null;
    extinction = setTimeout(() => (actif = -1), RESTE);
    if (p.loin || annule) return;
    const n = performance.now() / 1000;
    toucherLa(molettes[p.i] ?? null, dernier.i === p.i && n - dernier.quand < DEUX, p.geste);
    dernier = { quand: n, i: p.i, geste: p.geste };
  }
  function sortie(): void {
    if (prise === null) actif = -1;
  }
  function rouler(e: WheelEvent): void {
    if (page === null) return;
    const i = moletteEn(...place(e), true);
    if (i < 0) return;
    e.preventDefault();
    const m = molettes[i] ?? null;
    const n = performance.now() / 1000;
    // Une roulette qui s'arrête plus d'une demi-seconde commence un autre geste.
    if (roulee.i !== i || n - roulee.quand > 0.6) roulee = { quand: n, i, geste: nouveauGeste(), reste: 0 };
    roulee.quand = n;
    // Ce qui passait sur cet écran s'en va : on règle, on doit voir.
    if (briques.sur(id) !== null) briques.passage = null;
    // Celle qu'on roule s'allume, comme celle qu'on glisse.
    actif = i;
    clearTimeout(extinction);
    extinction = setTimeout(() => (actif = -1), RESTE);
    roulee.reste += (e.deltaY - e.deltaX) / (seChoisit(m) ? PAS_DE_LA_ROULETTE.choix : PAS_DE_LA_ROULETTE.nombre);
    const crans = Math.trunc(roulee.reste);
    if (crans === 0) return;
    roulee.reste -= crans;
    tournerDe(m, crans, roulee.geste);
  }
</script>

<canvas
  bind:this={canvas}
  class="brique"
  aria-label={dire ?? id}
  data-ecran={id}
  data-dessin={page?.ecran ?? ''}
  data-actif={actif}
  style:width="{largeur}px"
  style:height="{largeur / 2}px"
  style:border-width="{marge / 2}px {marge}px"
  onpointerdown={appui}
  onpointermove={bouge}
  onpointerup={(e) => leve(e, false)}
  onpointercancel={(e) => leve(e, true)}
  onpointerleave={sortie}
></canvas>

<style>
  .brique {
    display: block;
    box-sizing: border-box;
    background: var(--etabli-fond);
    border: 0 solid var(--etabli-fond);
    border-radius: var(--etabli-coin);
    /* Un doigt qui règle ne fait ni défiler ni zoomer la page. */
    touch-action: none;
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
    cursor: ns-resize;
  }
</style>

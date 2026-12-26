<script lang="ts">
  // Là où l'on écrit : une seule zone sous la main, pads ou rouleau. La case se calcule de la place de la souris, pour
  // qu'un trait rapide n'en saute aucune. Par-dessus : les cadres blancs des pas choisis, ce qu'on entoure, ce que
  // tiennent les pads de l'APC. Ce que fait chaque geste : ecriture.svelte.ts.
  import type { Snippet } from 'svelte';

  import { Repere } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { COMPO_GRILLE } from '../../../textes/compo-grille';
  import { COMPOSER } from '../../../textes/composer';
  import { ecriture, type Cadran } from './ecriture.svelte';
  import { sousLaMain, xDe, yDe, type SousLaMain } from './geometrie';
  import { PAGE } from './grille';
  import Pads from './Pads.svelte';
  import Rouleau from './Rouleau.svelte';

  interface Props {
    /** Ce qu'on y dessine à la place des pads : les huit lignes d'un kit (zones/futs/lignes). Les gestes sont les mêmes. */
    dessin?: Snippet;
  }
  let { dessin }: Props = $props();

  /** Tenue plus longtemps (ms, par l'heure des événements), une note se choisit au lieu de se retirer. */
  const LONGTEMPS = 350;
  /** Sous ce mouvement, en pixels, la force ne bouge pas. */
  const SEUIL = 3;

  const d = $derived(ecriture.disposition);
  const v = $derived(ecriture.vue);
  let zone: HTMLElement | undefined = $state();

  function sous(e: MouseEvent): SousLaMain {
    const cadre = zone?.getBoundingClientRect();
    return sousLaMain(d, v.rangees, e.clientX - (cadre?.left ?? 0), e.clientY - (cadre?.top ?? 0));
  }
  const allonge = (m: SousLaMain): boolean => {
    const c = v.colonnes[m.c]?.cellules[m.r];
    return m.bord && ecriture.grille.dure && c !== undefined && c.quoi !== 'vide' && c.bout;
  };

  let appui: { y: number; quand: number } | null = null;
  let auBord = $state(false);

  function prendre(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (e.button !== 0) return;
    // Sans cela, l'appui commence une sélection de texte ; le focus se donne donc à la main.
    e.preventDefault();
    zone?.focus({ preventScroll: true });
    // Ctrl et un clic : le clic droit du Mac, que « contextmenu » prend.
    if (e.ctrlKey) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    appui = { y: e.clientY, quand: e.timeStamp };
    ecriture.prendre({ ...sous(e), option: e.altKey, maj: e.shiftKey });
  }
  function bouger(e: PointerEvent): void {
    if (appui === null) {
      auBord = allonge(sous(e));
      return;
    }
    const dy = appui.y - e.clientY;
    ecriture.glisser({ ...sous(e), dy: Math.abs(dy) < SEUIL ? 0 : dy });
  }
  function lacher(e: PointerEvent): void {
    if (appui === null) return;
    const longtemps = e.timeStamp - appui.quand > LONGTEMPS;
    appui = null;
    ecriture.lacher(longtemps);
  }

  function touche(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey) return;
    if (ecriture.touche(e.key, { maj: e.shiftKey, option: e.altKey, repetee: e.repeat })) e.preventDefault();
  }

  // ⌘A, ⌘C, ⌘X, ⌘V, ⌘D : où que soit le focus, tant que la grille est sous les yeux ; une feuille, un tiroir par-dessus
  // ou un champ de texte gardent les leurs.
  const aNous = (e: Event): boolean =>
    !e.defaultPrevented &&
    lieux.feuille === null &&
    !modes.couverte('grille') &&
    !(e.target instanceof HTMLElement && e.target.matches('input, textarea'));
  const COMMANDES: Readonly<Record<string, () => unknown>> = {
    a: () => ecriture.toutChoisir(),
    c: () => ecriture.copier(),
    x: () => ecriture.couper(),
    v: () => ecriture.coller(),
    d: () => ecriture.dupliquer(),
  };
  function commande(e: KeyboardEvent): void {
    if (!e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || !aNous(e)) return;
    const lettre = e.key.toLowerCase();
    const faire = Object.hasOwn(COMMANDES, lettre) ? COMMANDES[lettre] : undefined;
    if (faire === undefined) return;
    e.preventDefault();
    if (!e.repeat) faire();
  }
  // Les mêmes, choisies à la souris dans le menu Édition : macOS ne les donne à la page que si elle les réclame
  // d'avance (« before »). Au clavier, la touche a déjà été prise ci-dessus.
  $effect(() => {
    const suivis = { copy: COMMANDES['c'], cut: COMMANDES['x'], paste: COMMANDES['v'] };
    const poses = Object.entries(suivis).flatMap(([quoi, faire]) => {
      const avant = (e: Event): void => {
        if (aNous(e)) e.preventDefault();
      };
      const suivre = (e: Event): void => {
        if (!aNous(e)) return;
        e.preventDefault();
        faire?.();
      };
      window.addEventListener(`before${quoi}`, avant);
      window.addEventListener(quoi, suivre);
      return [
        [`before${quoi}`, avant],
        [quoi, suivre],
      ] as const;
    });
    return () => {
      for (const [quoi, f] of poses) window.removeEventListener(quoi, f);
    };
  });

  // La molette fait monter une mélodie, rangée par rangée.
  let reste = 0;
  function rouler(e: WheelEvent): void {
    if (e.ctrlKey || ecriture.enMain || ecriture.grille.genre !== 'melodie') return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    reste -= e.deltaY / Math.max(d.ph, 24);
    const crans = Math.trunc(reste);
    reste -= crans;
    if (crans !== 0) ecriture.monter(crans);
  }

  const rectangle = (q: Cadran): string => {
    const [x, y] = [xDe(d, q.c0), yDe(d, q.r0)];
    return `left: ${x}px; top: ${y}px; width: ${xDe(d, q.c1) + d.pw - x}px; height: ${yDe(d, q.r1) + d.ph - y}px`;
  };
  /** Les pads ne montrent pas toujours les pas : en vue Notes, les coins se taisent. */
  const auxPas = $derived(lieux.manettes.reperes && lieux.manettes.apc && lieux.manettes.pads !== false);
  const pads = $derived(auxPas ? ecriture.pads : null);
  const pagesDits = $derived.by(() => {
    const de = ecriture.page * PAGE;
    return COMPOSER.duo.pads(de + 1, Math.min(de + PAGE, ecriture.grille.bout)).toUpperCase();
  });

  // Quitter la grille, ou la piste, la main dessus : rien ne reste tenu.
  $effect(() => {
    void atelier.piste;
    return () => {
      appui = null;
      ecriture.lacher(true);
      ecriture.lacherLeSon();
    };
  });
</script>

<svelte:window onkeydown={commande} />

<span id="compo-grille-aide" hidden>{COMPO_GRILLE.aide}</span>
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
  class={['surface', { auBord, tient: ecriture.tenue !== null }]}
  role="application"
  tabindex="0"
  data-arrivee
  aria-label={COMPOSER.grille(atelier.nomDe(ecriture.grille.tranche))}
  aria-describedby="compo-grille-aide"
  bind:this={zone}
  style:width="{d.largeur}px"
  style:height="{d.hauteur}px"
  onpointerdown={prendre}
  onpointermove={bouger}
  onpointerup={lacher}
  onpointercancel={lacher}
  onlostpointercapture={lacher}
  onwheel={rouler}
  oncontextmenu={(e) => {
    e.preventDefault();
    ecriture.choisir(sous(e));
  }}
  onkeydown={touche}
>
  {#if dessin}{@render dessin()}{:else if ecriture.rouleau}<Rouleau />{:else}<Pads />{/if}
  {#each ecriture.cadres as q (`${q.c} ${q.r}`)}
    {#if q.r === null}
      <span
        class="cadre colonne"
        style:left="{xDe(d, q.c) - 3}px"
        style:width="{d.pw + 6}px"
        style:height="{d.hauteur + 6}px"
      ></span>
    {:else if !d.rouleau}
      <span
        class="cadre"
        style:left="{xDe(d, q.c)}px"
        style:top="{yDe(d, q.r)}px"
        style:width="{d.pw}px"
        style:height="{d.ph}px"
        style:border-radius="{d.rayon}px"
      ></span>
    {/if}
  {/each}
  {#if ecriture.entourees}<span class="entoure" style={rectangle(ecriture.entourees)}></span>{/if}
  {#if pads}<span class="repere" style={rectangle(pads)}><Repere texte={pagesDits} droite /></span>{/if}
</div>

<style>
  .surface {
    position: relative;
    flex: none;
    touch-action: none;
    cursor: pointer;
  }
  /* Au clavier, on voit qu'on y est ; dès qu'on tient un pas, son cadre blanc le dit. */
  .surface:focus-visible {
    outline: 2px solid var(--piste);
    outline-offset: 5px;
    border-radius: 6px;
  }
  .surface.tient:focus-visible {
    outline: none;
  }
  .surface.auBord,
  .surface.auBord :global(.pad) {
    cursor: ew-resize;
  }
  .cadre,
  .entoure,
  .repere {
    position: absolute;
    pointer-events: none;
  }
  .cadre {
    outline: 2px solid var(--blanc);
    outline-offset: 1px;
  }
  .colonne {
    top: -3px;
    outline: none;
    border-radius: 10px;
    box-shadow: inset 0 0 0 2px var(--blanc);
  }
  .entoure {
    border-radius: 8px;
    background: color-mix(in srgb, var(--blanc) 8%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--blanc) 60%, transparent);
  }
</style>

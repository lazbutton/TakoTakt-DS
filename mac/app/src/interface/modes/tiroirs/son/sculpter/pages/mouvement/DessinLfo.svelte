<script lang="ts">
  // L'écran d'un LFO dans sa rangée (e_lfo() des maquettes) : sa forme, où il en est, et le dessin à la main. Les
  // gestes sont ceux d'ecrans/modulation/Dessin.svelte, recopiés aux mesures d'un petit écran (son Dessin réserve une
  // ligne de titre et des repères de temps que la rangée n'a pas) : un clic pose un point, on le traîne ; traîner la
  // courbe la courbe ; Option-clic ou Suppr retire ; le crayon peint des paliers. Les lois sont les siennes (lois.ts).
  import { type IdLfo, type PointDessin } from '../../../../../../../modele';
  import { chemin } from '../../../../../../composants/courbes';
  import { nouveauGeste } from '../../../../../../composants/grille';
  import {
    aimanter,
    ajouterPoint,
    courberSegment,
    deplacerPoint,
    FORME,
    formeLfo,
    interpoler,
    peindre,
    retirerPoint,
  } from '../../../../../../ecrans/modulation/lois';
  import type { TeteDuLfo } from '../../../../../../ecrans/modulation/sources';
  import { MODULATION } from '../../../../../../textes/modulation';

  interface Props {
    l: number;
    h: number;
    lfo: IdLfo;
    nom: string;
    forme: number;
    points: readonly PointDessin[];
    /** Où il en est ; null : il ne tourne pas. */
    tete: TeteDuLfo | null;
    /** Les divisions du cycle où les points vont ; 0 : libre. */
    aimant: number;
    crayon: boolean;
    dessiner: (points: readonly PointDessin[], geste: number) => void;
  }
  let { l, h, lfo, nom, forme, points, tete, aimant, crayon, dessiner }: Props = $props();

  const [G, H] = [10, 13];
  const dessine = $derived(forme === FORME.dessin);
  /** Une forme qui se répète se voit sur deux tours ; un dessin, sur un. */
  const tours = $derived(dessine || forme === FORME.hasard ? 1 : 2);
  /** Un tirage change à chaque tour : on en montre douze de suite. */
  const TIRAGES = 12;

  const x = (p: number): number => G + (l - 2 * G) * p;
  const y = (v: number): number => h - H - (h - 2 * H) * v;
  const placeX = (px: number): number => Math.min(Math.max((px - G) / (l - 2 * G), 0), 1);
  const placeY = (py: number): number => Math.min(Math.max((h - H - py) / (h - 2 * H), 0), 1);
  const valeur = (p: number): number => (formeLfo(forme, p, points) + 1) / 2;
  const hauteurDe = (t: TeteDuLfo): number => (t.valeur === null ? valeur(t.place) : (t.valeur + 1) / 2);
  const xTete = $derived(tete === null ? 0 : x(tete.place / tours));

  const courbe = $derived.by((): [number, number][] => {
    if (dessine && points.length > 0) {
      // Un segment à la fois : les sauts restent francs.
      const pts: [number, number][] = [[x(0), y(points[0]?.[1] ?? 0.5)]];
      points.forEach((a, i) => {
        const b = points[i + 1];
        pts.push([x(a[0]), y(a[1])]);
        if (b === undefined || b[0] === a[0]) return;
        for (let k = 1; k < 24; k++) {
          const p = a[0] + ((b[0] - a[0]) * k) / 24;
          pts.push([x(p), y(interpoler(points, p))]);
        }
      });
      pts.push([x(1), y(points.at(-1)?.[1] ?? 0.5)]);
      return pts;
    }
    if (forme === FORME.hasard) {
      return Array.from({ length: TIRAGES }, (_, k): [number, number][] => {
        const v = y((formeLfo(forme, 0.5, [], k) + 1) / 2);
        return [
          [x(k / TIRAGES), v],
          [x((k + 1) / TIRAGES), v],
        ];
      }).flat();
    }
    return Array.from({ length: 401 }, (_, i) => {
      const p = (i / 400) * tours;
      return [x(i / 400), y(valeur(Math.min(p % 1, 0.99999)))];
    });
  });

  interface Appui {
    geste: number;
    sorte: 'point' | 'courbe' | 'crayon';
    rang: number;
    y: number;
    courbure: number;
    /** La place du crayon au dernier mouvement. */
    avant: number;
  }
  let appui: Appui | null = null;

  /** Le segment dont la courbe passe près de cette place : son premier point. */
  function segmentSous(px: number, py: number): number | null {
    if (!dessine) return null;
    const p = placeX(px);
    const i = points.findLastIndex((q) => q[0] <= p);
    if (i < 0 || i >= points.length - 1) return null;
    return Math.abs(py - y(interpoler(points, p))) <= 7 ? i : null;
  }

  function peinture(de: number, a: number, v: number, depart: readonly PointDessin[]): readonly PointDessin[] {
    const cases = aimant > 0 ? aimant : 64;
    const [i, j] = [Math.floor(de * cases), Math.floor(a * cases)];
    let r = depart;
    // Toutes les cases traversées depuis le dernier mouvement : un geste vif ne laisse pas de trou.
    for (let c = Math.min(i, j); c <= Math.max(i, j); c++)
      r = peindre(r, Math.min((c + 0.5) / cases, 0.99999), v, aimant);
    return r;
  }

  function dans(e: PointerEvent & { currentTarget: HTMLElement }): [number, number] {
    const b = e.currentTarget.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  }

  function appuyer(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (e.button !== 0 || (!dessine && !crayon)) return;
    const [px, py] = dans(e);
    e.preventDefault();
    const poignee = e.target instanceof Element ? e.target.closest('[data-point]') : null;
    const rang = poignee === null ? NaN : Number(poignee.getAttribute('data-point'));
    // preventDefault empêche le focus : on le donne, pour que Suppr et les flèches suivent le clic.
    if (poignee instanceof HTMLElement) poignee.focus();
    const geste = nouveauGeste();
    e.currentTarget.setPointerCapture(e.pointerId);
    const commun = { geste, y: py, courbure: 0, avant: placeX(px) };
    if (crayon) {
      appui = { ...commun, sorte: 'crayon', rang: 0 };
      dessiner(peinture(placeX(px), placeX(px), placeY(py), points), geste);
      return;
    }
    if (!Number.isNaN(rang)) {
      if (e.altKey) dessiner(retirerPoint(points, rang), geste);
      else appui = { ...commun, sorte: 'point', rang };
      return;
    }
    const s = segmentSous(px, py);
    if (s !== null) {
      if (e.altKey) dessiner(courberSegment(points, s, 0), geste);
      else appui = { ...commun, sorte: 'courbe', rang: s, courbure: points[s]?.[2] ?? 0 };
      return;
    }
    if (e.altKey) return;
    const nouveau = ajouterPoint(points, aimanter(placeX(px), aimant), placeY(py));
    dessiner(nouveau.points, geste);
    appui = { ...commun, sorte: 'point', rang: nouveau.rang };
  }

  function bouger(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (appui === null) return;
    const [px, py] = dans(e);
    if (appui.sorte === 'point') {
      dessiner(deplacerPoint(points, appui.rang, aimanter(placeX(px), aimant), placeY(py)), appui.geste);
    } else if (appui.sorte === 'courbe') {
      const c = appui.courbure + (appui.y - py) / (2 * (h - 2 * H));
      dessiner(courberSegment(points, appui.rang, c), appui.geste);
    } else {
      dessiner(peinture(appui.avant, placeX(px), placeY(py), points), appui.geste);
      appui.avant = placeX(px);
    }
  }

  let gesteTouche = 0;
  function touche(e: KeyboardEvent, i: number): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const p = points[i];
    if (p === undefined) return;
    const fin = e.shiftKey ? 0.1 : 1;
    const dx = (aimant > 0 && !e.shiftKey ? 1 / aimant : 0.01) * fin;
    const vers: Readonly<Record<string, () => PointDessin[]>> = {
      ArrowLeft: () => deplacerPoint(points, i, p[0] - dx, p[1]),
      ArrowRight: () => deplacerPoint(points, i, p[0] + dx, p[1]),
      ArrowUp: () => deplacerPoint(points, i, p[0], p[1] + 0.05 * fin),
      ArrowDown: () => deplacerPoint(points, i, p[0], p[1] - 0.05 * fin),
      PageUp: () => courberSegment(points, i, p[2] + 0.1 * fin),
      PageDown: () => courberSegment(points, i, p[2] - 0.1 * fin),
      Delete: () => retirerPoint(points, i),
      Backspace: () => retirerPoint(points, i),
      Enter: () => {
        const q = points[i + 1];
        const a = q === undefined ? (p[0] + 1) / 2 : (p[0] + q[0]) / 2;
        return ajouterPoint(points, a, interpoler(points, a)).points;
      },
    };
    const f = vers[e.key];
    if (f === undefined) return;
    e.preventDefault();
    if (!e.repeat) gesteTouche = nouveauGeste();
    dessiner(f(), gesteTouche);
  }

  const pourCent = (v: number): string => `${Math.round(v * 100)}\u202f%`;
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class={['dessin', { modifiable: dessine || crayon }]}
  data-dessin={lfo}
  onpointerdown={appuyer}
  onpointermove={bouger}
  onpointerup={() => (appui = null)}
  onpointercancel={() => (appui = null)}
>
  <svg width={l} height={h} role="img" aria-label={MODULATION.lfo.ecran(nom)}>
    <path class="trait" d="M8 {h / 2}H{l - 8}" />
    {#each [1, 2, 3] as k (k)}<path class="trait tirets" d="M{(l * k) / 4} 8V{h - 8}" />{/each}
    <path class="courbe" d={chemin(courbe)} />
    {#if dessine}
      {#each points as p, i (i)}<circle class="point" cx={x(p[0])} cy={y(p[1])} r="3.4" />{/each}
    {/if}
    {#if tete !== null}
      <path class="tete" data-tete={tete.place.toFixed(4)} d="M{xTete} 8V{h - 8}" />
      <circle class="ici" cx={xTete} cy={y(hauteurDe(tete))} r="3.6" />
    {/if}
  </svg>
  {#if dessine}
    {#each points as p, i (i)}
      <div
        class="poignee"
        role="slider"
        tabindex="0"
        aria-label={MODULATION.lfo.point(i + 1)}
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow={Math.round(p[1] * 100)}
        aria-valuetext="{pourCent(p[0])}, {pourCent(p[1])}"
        data-point={i}
        style:left="{x(p[0]) - 8}px"
        style:top="{y(p[1]) - 8}px"
        onkeydown={(e) => touche(e, i)}
      ></div>
    {/each}
  {/if}
</div>

<style>
  .dessin {
    position: absolute;
    inset: 0;
    touch-action: none;
  }
  .modifiable {
    cursor: crosshair;
  }
  svg {
    display: block;
  }
  path {
    fill: none;
  }
  .trait {
    stroke: var(--filet);
  }
  .tirets {
    stroke-dasharray: 2 5;
  }
  .courbe {
    stroke: var(--citron);
    stroke-width: 2.2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  /* Les points d'un dessin se montrent quand on vient le toucher. */
  .point {
    fill: var(--ecran);
    stroke: var(--blanc);
    stroke-width: 1.6;
    opacity: 0;
  }
  .dessin:hover .point,
  .dessin:focus-within .point {
    opacity: 1;
  }
  .tete {
    stroke: var(--blanc);
    stroke-width: 1.2;
    stroke-opacity: 0.6;
  }
  .ici {
    fill: var(--blanc);
  }
  .poignee {
    position: absolute;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    cursor: grab;
  }
  .poignee:hover {
    background: color-mix(in srgb, var(--blanc) 14%, transparent);
  }
  .poignee:focus-visible {
    outline-offset: 0;
  }
</style>

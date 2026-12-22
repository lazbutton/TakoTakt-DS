<script lang="ts">
  // L'écran du LFO : sa forme sur un cycle, et où elle en est pendant la lecture. Un LFO dessiné se dessine
  // ici : un clic pose un point (sa place va à la grille de l'aimant), on le traîne ; traîner la courbe entre
  // deux points la courbe ; Option-clic ou Suppr retire. Le crayon peint des paliers, case par case.
  import { ecrire, reglage } from '../../../gen/registre';
  import { type IdLfo, type PointDessin } from '../../../modele';
  import { chemin, nouveauGeste } from '../../composants';
  import { MODULATION as T } from '../../textes/modulation';
  import {
    aimanter,
    ajouterPoint,
    courberSegment,
    deplacerPoint,
    FORME,
    formeLfo,
    interpoler,
    peindre,
    reperes,
    retirerPoint,
    type TempsLfo,
  } from './lois';
  import type { TeteDuLfo } from './sources';

  interface Props {
    lfo: IdLfo;
    nom: string;
    forme: number;
    points: readonly PointDessin[];
    temps: TempsLfo;
    /** La mesure qui joue (à partir de 0). */
    mesure: number;
    /** Où il en est ; null : il ne tourne pas. */
    tete: TeteDuLfo | null;
    /** Les divisions du cycle où les points vont ; 0 : libre. */
    aimant: number;
    crayon: boolean;
    dessiner: (points: readonly PointDessin[], geste: number) => void;
  }
  let { lfo, nom, forme, points, temps, mesure, tete, aimant, crayon, dessiner }: Props = $props();

  let l = $state(0);
  let h = $state(0);
  const dessine = $derived(forme === FORME.dessin);
  const [G, D] = [14, 14];
  const haut = $derived(h < 110 ? 32 : 38);
  const bas = $derived(h - (h < 110 ? 16 : 20));

  const x = (p: number): number => G + (l - G - D) * p;
  const y = (v: number): number => bas - (bas - haut) * v;
  const placeX = (px: number): number => Math.min(Math.max((px - G) / (l - G - D), 0), 1);
  const placeY = (py: number): number => Math.min(Math.max((bas - py) / (bas - haut), 0), 1);
  /** La valeur, de 0 à 1, à la place p du cycle. */
  const valeur = (p: number): number => (formeLfo(forme, p, points) + 1) / 2;

  /** Le point est à la vraie valeur : sa montée, son lissage et son tirage au sort l'écartent de la courbe. */
  const hauteurDe = (t: TeteDuLfo): number => (t.valeur === null ? valeur(t.place) : (t.valeur + 1) / 2);

  const divisions = $derived(aimant >= 4 ? aimant : 16);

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
    return Array.from({ length: 401 }, (_, i) => [x(i / 400), y(valeur(Math.min(i / 400, 0.99999)))]);
  });

  const libelles = $derived(
    reperes(temps, mesure).map((r) => {
      if ('temps' in r) return r.temps;
      const e = ecrire(reglage('lfo1.montee'), Math.round(r.ms));
      return `${e.texte}\u202f${e.unite}`;
    }),
  );

  interface Appui {
    geste: number;
    sorte: 'point' | 'courbe' | 'crayon';
    rang: number;
    depart: readonly PointDessin[];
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
    // La ligne du titre et des onglets n'est pas du dessin.
    if (py < haut - 8) return;
    e.preventDefault();
    const poignee = e.target instanceof Element ? e.target.closest('[data-point]') : null;
    const rang = poignee === null ? NaN : Number(poignee.getAttribute('data-point'));
    // preventDefault empêche le focus : on le donne, pour que Suppr et les flèches suivent le clic.
    if (poignee instanceof HTMLElement) poignee.focus();
    const geste = nouveauGeste();
    e.currentTarget.setPointerCapture(e.pointerId);
    const commun = { geste, depart: points, y: py, courbure: 0, avant: placeX(px) };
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
    appui = { ...commun, depart: nouveau.points, sorte: 'point', rang: nouveau.rang };
  }

  function bouger(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (appui === null) return;
    const [px, py] = dans(e);
    if (appui.sorte === 'point') {
      dessiner(deplacerPoint(points, appui.rang, aimanter(placeX(px), aimant), placeY(py)), appui.geste);
    } else if (appui.sorte === 'courbe') {
      const c = appui.courbure + (appui.y - py) / (2 * (bas - haut));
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
  bind:clientWidth={l}
  bind:clientHeight={h}
  data-dessin={lfo}
  onpointerdown={appuyer}
  onpointermove={bouger}
  onpointerup={() => (appui = null)}
  onpointercancel={() => (appui = null)}
>
  {#if l > 0 && h > 0}
    <svg width={l} height={h} role="img" aria-label={T.lfo.ecran(nom)}>
      {#each { length: divisions + 1 }, i (i)}
        <path class={['trait', { temps: (i * 4) % divisions === 0 }]} d="M{x(i / divisions)} {haut - 4}V{bas}" />
      {/each}
      {#each libelles as t, i (i)}<text x={x(i / 4) + 4} y={h - 6}>{t}</text>{/each}
      <path class="trait temps" d="M{G} {bas}H{l - D}" />
      <path class="aire" d={chemin([[x(0), bas], ...courbe, [x(1), bas]], true)} />
      <path class="courbe" d={chemin(courbe)} />
      {#if dessine}
        {#each points as p, i (i)}<circle class="point" cx={x(p[0])} cy={y(p[1])} r="3.8" />{/each}
      {/if}
      {#if tete !== null}
        <path class="tete" data-tete={tete.place.toFixed(4)} d="M{x(tete.place)} {haut - 4}V{bas}" />
        <circle class="ici" cx={x(tete.place)} cy={y(hauteurDe(tete))} r="4.5" />
      {/if}
    </svg>
    {#if dessine}
      {#each points as p, i (i)}
        <div
          class="poignee"
          role="slider"
          tabindex="0"
          aria-label={T.lfo.point(i + 1)}
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow={Math.round(p[1] * 100)}
          aria-valuetext="{pourCent(p[0])}, {pourCent(p[1])}"
          data-point={i}
          style:left="{x(p[0]) - 9}px"
          style:top="{y(p[1]) - 9}px"
          onkeydown={(e) => touche(e, i)}
        ></div>
      {/each}
    {/if}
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
  .temps {
    stroke: var(--bord);
  }
  text {
    fill: var(--legende);
    font-size: 11px;
  }
  .aire {
    fill: var(--citron);
    fill-opacity: 0.13;
  }
  .courbe {
    stroke: var(--citron);
    stroke-width: 2.2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .point {
    fill: var(--ecran);
    stroke: var(--blanc);
    stroke-width: 1.8;
  }
  .tete {
    stroke: var(--vert);
    stroke-width: 1.5;
  }
  .ici {
    fill: var(--citron);
  }
  .poignee {
    position: absolute;
    width: 18px;
    height: 18px;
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

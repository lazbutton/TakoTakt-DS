<script lang="ts" module>
  import type { IdReglage } from '../../gen/registre';
  import type { Changer } from './gestes';

  /** Ce que règle une poignée dans une direction. */
  export interface AxePoignee {
    id: IdReglage;
    valeur: number;
    changer: Changer;
    /**
     * La valeur à cette place de l'écran, en pixels : la poignée suit le doigt. Sans elle, l'axe se
     * règle comme une cellule, du chemin parcouru.
     */
    aLaPlace?: ((pixels: number) => number) | undefined;
  }
</script>

<script lang="ts">
  // Un point qu'on attrape sur une courbe. Le dessin le montre ; ici, la cible (24 pixels), le focus et
  // les gestes : glisser, Maj pour le fin, Option-clic pour la valeur par défaut, les flèches.
  import type { Snippet } from 'svelte';

  import { borner, ecrireEnLigne, reglage } from '../../gen/registre';
  import { Glissement, nouveauGeste, parTouche, FIN, SEUIL } from './gestes';

  interface Props {
    x: number;
    y: number;
    nom: string;
    horizontal?: AxePoignee | undefined;
    vertical?: AxePoignee | undefined;
    /** On la prend, on la lâche : la courbe peut figer son échelle. */
    prendre?: (() => void) | undefined;
    lacher?: (() => void) | undefined;
    children?: Snippet;
  }
  let { x, y, nom, horizontal, vertical, prendre, lacher, children }: Props = $props();

  interface Glisse {
    geste: number;
    /** Le doigt au dernier mouvement, et la place voulue de la poignée. */
    doigt: [number, number];
    place: [number, number];
    parti: boolean;
    /** Les axes où le doigt est allé : l'autre garde sa valeur exacte. */
    vers: [boolean, boolean];
    libres: [Glissement | null, Glissement | null];
  }
  let glisse: Glisse | null = null;

  const axes = $derived([horizontal, vertical].filter((a) => a !== undefined));
  const dite = $derived(
    axes.map((a) => `${reglage(a.id).nomLong} ${ecrireEnLigne(reglage(a.id), a.valeur)}`).join(', '),
  );

  function regler(a: AxePoignee, v: number, geste: number): void {
    const juste = borner(reglage(a.id), v);
    if (juste !== a.valeur) a.changer(juste, geste);
  }

  function appuyer(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.focus();
    if (e.altKey) {
      const geste = nouveauGeste();
      for (const a of axes) regler(a, reglage(a.id).defaut, geste);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    glisse = {
      geste: nouveauGeste(),
      doigt: [e.clientX, e.clientY],
      place: [x, y],
      parti: false,
      vers: [false, false],
      libres: [null, null],
    };
  }

  function bouger(e: PointerEvent): void {
    if (glisse === null) return;
    const [dx, dy] = [e.clientX - glisse.doigt[0], e.clientY - glisse.doigt[1]];
    if (!glisse.parti) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SEUIL) return;
      glisse.parti = true;
      prendre?.();
    }
    const force = e.shiftKey ? FIN : 1;
    glisse.doigt = [e.clientX, e.clientY];
    glisse.place = [glisse.place[0] + dx * force, glisse.place[1] + dy * force];
    glisse.vers = [glisse.vers[0] || dx !== 0, glisse.vers[1] || dy !== 0];
    [horizontal, vertical].forEach((a, i) => {
      if (a === undefined || glisse === null || glisse.vers[i] !== true) return;
      if (a.aLaPlace) regler(a, a.aLaPlace(glisse.place[i] ?? 0), glisse.geste);
      else {
        const g = (glisse.libres[i] ??= new Glissement(reglage(a.id), a.valeur, 100));
        regler(a, g.avancer(i === 0 ? dx : -dy, e.shiftKey), glisse.geste);
      }
    });
  }

  function lever(): void {
    if (glisse?.parti === true) lacher?.();
    glisse = null;
  }

  let geste = 0;
  function touche(e: KeyboardEvent & { currentTarget: HTMLElement }): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') {
      e.currentTarget.blur();
      return;
    }
    // Haut et bas règlent l'axe vertical ; s'il n'y en a qu'un, toutes les flèches y vont.
    const haut = e.key === 'ArrowUp' || e.key === 'ArrowDown';
    const tous = e.key === 'Delete' || e.key === 'Backspace';
    const vises = tous ? axes : [haut ? (vertical ?? horizontal) : (horizontal ?? vertical)];
    if (!e.repeat) geste = nouveauGeste();
    for (const a of vises) {
      const v = a === undefined ? null : parTouche(reglage(a.id), a.valeur, e.key, e.shiftKey);
      if (a === undefined || v === null) continue;
      e.preventDefault();
      regler(a, v, geste);
    }
  }
</script>

<div
  role="slider"
  tabindex="0"
  aria-label={nom}
  aria-valuenow={axes[0]?.valeur ?? 0}
  aria-valuemin={axes[0] === undefined ? 0 : reglage(axes[0].id).min}
  aria-valuemax={axes[0] === undefined ? 0 : reglage(axes[0].id).max}
  aria-valuetext={dite}
  style:left="{x - 12}px"
  style:top="{y - 12}px"
  onpointerdown={appuyer}
  onpointermove={bouger}
  onpointerup={lever}
  onpointercancel={lever}
  onkeydown={touche}
>
  {@render children?.()}
</div>

<style>
  div {
    position: absolute;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 700;
    touch-action: none;
    cursor: grab;
  }
  div:hover {
    background: color-mix(in srgb, var(--blanc) 14%, transparent);
  }
  div:active {
    cursor: grabbing;
  }
  div:focus-visible {
    outline-offset: 0;
  }
</style>

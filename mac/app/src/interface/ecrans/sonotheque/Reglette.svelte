<script lang="ts">
  // Une cellule qui se règle en glissant ou aux flèches, pour ce qui n'est pas un réglage du registre (le rayon de la
  // carte, l'écart des variations). Elle ne change pas le projet : ce qu'elle règle se garde avec lui, à part.
  import { Plaque } from '../../composants';

  interface Props {
    legende: string;
    valeur: number;
    min: number;
    max: number;
    changer: (valeur: number) => void;
    premiere?: boolean;
    part?: number;
  }
  let { legende, valeur, min, max, changer, premiere = false, part = 1 }: Props = $props();

  /** Les pixels à parcourir d'un bout à l'autre. */
  const COURSE = 200;

  let glisse: { x: number; y: number; valeur: number } | null = null;
  function prendre(e: PointerEvent & { currentTarget: EventTarget & HTMLElement }): void {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus();
    glisse = { x: e.clientX, y: e.clientY, valeur };
  }
  function glisser(e: PointerEvent): void {
    if (glisse === null) return;
    changer(glisse.valeur + ((e.clientX - glisse.x - (e.clientY - glisse.y)) * (max - min)) / COURSE);
  }
  function lacher(): void {
    glisse = null;
  }
  function touche(e: KeyboardEvent): void {
    const pas: Readonly<Record<string, number>> = {
      ArrowUp: 1,
      ArrowRight: 1,
      ArrowDown: -1,
      ArrowLeft: -1,
      PageUp: 10,
      PageDown: -10,
    };
    const de = pas[e.key] ?? 0;
    const vers = e.key === 'Home' ? min : e.key === 'End' ? max : de === 0 ? null : valeur + de;
    if (vers === null) return;
    e.preventDefault();
    changer(vers);
  }
</script>

<div style:flex-grow={part}>
  <Plaque
    {legende}
    {premiere}
    texte={String(valeur)}
    unite="%"
    place={(valeur - min) / (max - min)}
    role="slider"
    tabindex={0}
    aria-label={legende}
    aria-valuemin={min}
    aria-valuemax={max}
    aria-valuenow={valeur}
    aria-valuetext="{valeur} %"
    onpointerdown={prendre}
    onpointermove={glisser}
    onpointerup={lacher}
    onpointercancel={lacher}
    onkeydown={touche}
  />
</div>

<style>
  div {
    flex: 1 1 18px;
    min-width: 0;
    display: flex;
    touch-action: none;
  }
</style>

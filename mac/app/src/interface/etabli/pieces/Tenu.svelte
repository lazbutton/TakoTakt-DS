<!--
  Ce qu'on tient du doigt, par-dessus un dessin (S441) : une zone qui se prend, se dose en glissant, et se lâche quoi
  qu'il arrive. Chacune a son doigt : on en tient plusieurs à la fois. Elle ne dessine rien, le dessin est dessous.

    <div style:position="relative"> <Brique … /> <Tenu dire="Hold to freeze" de={0.25} large={0.25} {prendre} {lacher} /> </div>

  La loi est celle du Mac (Tenue, modes/zones/futs/tenue.svelte.ts) : le doigt levé, repris par le système, sorti de
  l'écran, la page qui perd la main, l'écran qui s'en va. Sur un téléphone il y a de plus l'app qui passe derrière.
-->
<script lang="ts">
  import { Tenue } from '../../modes/zones/futs/tenue.svelte';
  import { vibration } from '../bande/vibration.svelte';

  interface Props {
    dire: string;
    /** Sa part de la largeur du dessin : d'où elle part, et combien elle en prend, de 0 à 1. */
    de?: number;
    large?: number;
    tenu: boolean;
    prendre: () => void;
    /** De combien le doigt a glissé depuis la prise, en points : vers le haut ou vers la droite, plus. */
    glisser?: (points: number) => void;
    lacher: () => void;
  }
  const { dire, de = 0, large = 1, tenu, prendre, glisser, lacher }: Props = $props();

  let depuis: readonly [number, number] | null = null;
  const tenue = new Tenue({
    prendre: () => {
      vibration.coup();
      prendre();
    },
    lacher: () => {
      depuis = null;
      lacher();
    },
  });
  const { onpointerdown, ...autres } = tenue.evenements;

  $effect(() => {
    const cachee = (): void => {
      if (document.visibilityState === 'hidden') tenue.lacher();
    };
    window.addEventListener('pagehide', tenue.lacher);
    document.addEventListener('visibilitychange', cachee);
    return () => {
      window.removeEventListener('pagehide', tenue.lacher);
      document.removeEventListener('visibilitychange', cachee);
    };
  });
</script>

<button
  type="button"
  {...autres}
  aria-label={dire}
  aria-pressed={tenu}
  data-tenir
  style:left="{100 * de}%"
  style:width="{100 * large}%"
  onpointerdown={(e) => {
    // Sans cela, un second doigt prendrait le focus à la zone du premier, qui se lâcherait.
    e.preventDefault();
    onpointerdown(e);
    depuis ??= [e.clientX, e.clientY];
  }}
  onpointermove={(e) => {
    if (depuis !== null) glisser?.(e.clientX - depuis[0] - (e.clientY - depuis[1]));
  }}
></button>

<style>
  button {
    position: absolute;
    inset-block: 0;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
  }
</style>

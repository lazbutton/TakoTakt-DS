<script lang="ts">
  // Ce que montre l'écran d'un retour (fx_echo et fx_reverbe des maquettes) : les répétitions de l'écho, de
  // gauche à droite à tour de rôle, qui s'éteignent d'autant moins vite que le retour est grand ; la traîne de
  // la réverbe, d'autant plus longue que sa durée l'est. Une allure, pas une mesure du son.
  import { reglage } from '../../../gen/registre';

  interface Props {
    sorte: 'echo' | 'reverbe';
    /** Le retour de l'écho, en %, ou la durée de la réverbe, en ms. */
    valeur: number;
    /** Sans effet posé, on le dessine à peine. */
    present: boolean;
  }
  let { sorte, valeur, present }: Props = $props();

  let l = $state(133);
  /** La hauteur de l'écran : 96, moins dans une fenêtre basse. */
  let h = $state(96);

  interface Barre {
    x: number;
    y: number;
    l: number;
    h: number;
    r: number;
    /** De 0 à 1 : la part de la teinte dans l'encre ; 1 : le blanc du son qui entre. */
    force: number;
    blanche?: boolean;
  }

  function echo(l: number, h: number, retour: number): Barre[] {
    const ym = (h + 22) / 2;
    const a = (h - 50) / 2;
    const pas = (l - 60) / 7;
    const lb = Math.min(11, pas * 0.6);
    const r = Math.min(3, lb / 3);
    // À 50 % de retour, la suite de la maquette.
    const chute = 0.44 + (retour / 100) * 0.56;
    let g = 1;
    return Array.from({ length: 8 }, (_, k): Barre[] => {
      const x = 20 + k * pas;
      const d = a * g;
      const force = g;
      g *= k > 0 ? chute : 0.86;
      if (k === 0) return [{ x, y: ym - d, l: lb, h: d * 2, r, force: 1, blanche: true }];
      const impair = k % 2 === 1;
      return [
        { x, y: impair ? ym - d : ym + 1, l: lb, h: d - 1, r, force: 0.4 + 0.6 * force },
        { x, y: impair ? ym + 1 : ym - d * 0.22, l: lb, h: d * 0.22, r: 1.5, force: 0.3 },
      ];
    }).flat();
  }

  /** La texture de la traîne : les mêmes 84 tirages que la maquette. */
  const TEXTURE = [
    238, 544, 370, 604, 626, 66, 13, 837, 259, 234, 996, 470, 836, 476, 639, 151, 635, 868, 523, 741, 671, 64, 758, 591,
    301, 31, 866, 473, 719, 879, 714, 921, 395, 801, 445, 936, 879, 97, 136, 217, 965, 436, 627, 301, 507, 386, 351,
    585, 584, 904, 682, 929, 856, 991, 671, 163, 861, 965, 905, 569, 714, 211, 832, 574, 285, 63, 854, 990, 89, 801,
    410, 151, 294, 769, 873, 44, 615, 45, 718, 331, 881, 981, 505, 999,
  ];

  function reverbe(l: number, h: number, duree: number): Barre[] {
    const ym = (h + 22) / 2;
    const a = (h - 48) / 2;
    const n = TEXTURE.length;
    // À la durée par défaut, la chute de la maquette ; plus longue, plus lente.
    const chute = (3.1 * reglage('reverbe.duree').defaut) / Math.max(duree, 1);
    return [
      { x: 15, y: ym - a, l: 3, h: 2 * a, r: 1.5, force: 1, blanche: true },
      ...TEXTURE.map((t, i) => {
        const e = Math.exp((-i / n) * chute) * Math.min(1, 0.35 + i / 7);
        const d = a * e * (0.55 + (0.45 * t) / 1000);
        return { x: 30 + ((l - 46) * i) / n, y: ym - d, l: 2, h: 2 * d, r: 1, force: 0.3 + 0.7 * e };
      }),
    ];
  }

  const barres = $derived(sorte === 'echo' ? echo(l, h, valeur) : reverbe(l, h, valeur));
  const ym = $derived((h + 22) / 2);
</script>

<div class={['retour', { absent: !present }]} bind:clientWidth={l} bind:clientHeight={h} data-trace={sorte}>
  <svg width={l} height={h} aria-hidden="true">
    {#if sorte === 'echo'}<path d="M14 {ym}H{l - 14}" />{/if}
    {#each barres as b, i (i)}
      <rect
        x={b.x}
        y={b.y}
        width={b.l}
        height={Math.max(b.h, 0)}
        rx={b.r}
        style:fill={b.blanche
          ? 'var(--blanc)'
          : `color-mix(in srgb, var(--piste) ${Math.min(b.force, 1) * 100}%, var(--ecran))`}
      />
    {/each}
    {#if sorte === 'echo'}
      <text x={l - 14} y="46">G</text>
      <text x={l - 14} y={h - 11}>D</text>
    {/if}
  </svg>
</div>

<style>
  .retour {
    position: absolute;
    inset: 0;
  }
  .absent {
    opacity: 0.35;
  }
  svg {
    display: block;
  }
  path {
    stroke: var(--bord);
  }
  text {
    fill: var(--legende);
    font-size: 11px;
    font-weight: 600;
    text-anchor: end;
  }
</style>

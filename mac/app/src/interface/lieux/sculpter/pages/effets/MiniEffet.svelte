<script lang="ts">
  // Le petit dessin d'un effet dans la chaîne (mini_fx() des maquettes) : il dit la famille d'effet, pas ses réglages.
  interface Props {
    sorte: string;
    allume: boolean;
  }
  let { sorte, allume }: Props = $props();

  const L = 138;
  const H = 26;

  type Forme =
    | { t: 'trait'; d: string; opacite?: number; e?: number }
    | { t: 'filet'; d: string; plein?: boolean }
    | { t: 'barre'; x: number; y: number; l: number; h: number; opacite: number };

  const chemin = (f: (i: number) => number, n: number): string =>
    Array.from(
      { length: n },
      (_, i) => `${i === 0 ? 'M' : 'L'}${(6 + ((L - 12) * i) / (n - 1)).toFixed(1)} ${f(i).toFixed(1)}`,
    ).join('');

  const ondes = (dephasage: number, opacite: number): Forme => ({
    t: 'trait',
    d: chemin((i) => H / 2 - (H / 2 - 5) * Math.sin((i / 59) * 4 * Math.PI + dephasage), 60),
    opacite,
    e: 1.6,
  });

  const formes = $derived.by((): Forme[] => {
    switch (sorte) {
      case 'saturation':
      case 'distorsion':
      case 'pli':
      case 'bits':
      case 'exciteur':
        return [
          { t: 'filet', d: `M6 ${H - 4}L${L - 6} 4` },
          { t: 'trait', d: chemin((i) => H / 2 - (H / 2 - 4) * Math.tanh(2.8 * ((i / 49) * 2 - 1)), 50) },
        ];
      case 'egaliseur':
        return [
          { t: 'filet', d: `M6 ${H / 2}H${L - 6}`, plein: true },
          {
            t: 'trait',
            d: chemin(
              (i) =>
                H / 2 -
                9 *
                  (Math.exp(-(((i - 12) / 7) ** 2)) * 0.5 -
                    Math.exp(-(((i - 28) / 6) ** 2)) * 0.8 +
                    Math.exp(-(((i - 46) / 7) ** 2))),
              60,
            ),
          },
        ];
      case 'fx_filtre':
        return [
          { t: 'filet', d: `M6 ${H / 2}H${L - 6}` },
          {
            t: 'trait',
            d: chemin((i) => (i < 36 ? 8 - 3 * Math.exp(-(((i - 32) / 4) ** 2)) : 8 + (i - 36) * 0.75), 60),
          },
        ];
      case 'chorus':
      case 'flanger':
      case 'phaser':
      case 'vibrato':
      case 'tremolo':
      case 'rotatif':
        return [ondes(0, 1), ondes(0.9, 0.45)];
      case 'anneau':
        return [
          {
            t: 'trait',
            d: chemin((i) => H / 2 - 9 * Math.sin((i / 89) * 14 * Math.PI) * Math.sin((i / 89) * 2 * Math.PI), 90),
          },
        ];
      case 'grains':
      case 'gel':
      case 'hachoir':
        return Array.from({ length: 22 }, (_, i) => {
          const a = 0.25 + 0.75 * Math.abs(Math.sin(i * 2.1));
          const demi = a * (H / 2 - 4);
          return {
            t: 'barre',
            x: 8 + (i * (L - 16)) / 22,
            y: H / 2 - demi,
            l: 2.6,
            h: 2 * demi,
            opacite: i % 3 ? 0.9 : 0.45,
          };
        });
      case 'echo':
        return Array.from({ length: 6 }, (_, i) => {
          const h = 0.9 * 0.66 ** i * (H - 10);
          return { t: 'barre', x: 10 + (i * (L - 24)) / 6, y: H - 5 - h, l: 6, h, opacite: 1 - i * 0.12 };
        });
      case 'reverbe':
      case 'resonateur':
        return Array.from({ length: 40 }, (_, i) => {
          const demi = Math.exp(-i / 13) * (0.55 + 0.45 * Math.sin(i * 12.9898) ** 2) * (H / 2 - 4);
          return { t: 'barre', x: 8 + (i * (L - 16)) / 40, y: H / 2 - demi, l: 1.8, h: 2 * demi, opacite: 1 };
        });
      case 'largeur':
        return [5, 10, 15].map((r) => ({
          t: 'trait',
          d: `M${L / 2 - r * 2.2} ${H - 5}A${r * 2.2} ${r * 1.5} 0 0 1 ${L / 2 + r * 2.2} ${H - 5}`,
          opacite: 1.1 - r / 15,
          e: 1.6,
        }));
      default:
        return [
          { t: 'filet', d: `M8 ${H - 5}L${L - 8} 5` },
          { t: 'trait', d: `M8 ${H - 5}L${L / 2} ${H * 0.42}L${L - 8} ${H * 0.26}` },
        ];
    }
  });
</script>

<svg viewBox="0 0 {L} {H}" preserveAspectRatio="none" aria-hidden="true" class={{ eteint: !allume }}>
  {#each formes as f, i (i)}
    {#if f.t === 'barre'}
      <rect x={f.x} y={f.y} width={f.l} height={Math.max(f.h, 0)} rx="1" opacity={f.opacite} />
    {:else if f.t === 'filet'}
      <path class={['filet', { plein: f.plein }]} d={f.d} />
    {:else}
      <path class="trait" d={f.d} stroke-width={f.e ?? 1.8} opacity={f.opacite} />
    {/if}
  {/each}
</svg>

<style>
  svg {
    display: block;
    width: 138px;
    max-width: 100%;
    height: 26px;
    --c: var(--piste);
  }
  .eteint {
    --c: var(--eteint);
  }
  rect {
    fill: var(--c);
  }
  path {
    fill: none;
  }
  .trait {
    stroke: var(--c);
    stroke-linejoin: round;
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
  }
  .filet {
    stroke: var(--filet);
    stroke-dasharray: 2 4;
  }
  .plein {
    stroke-dasharray: none;
  }
</style>

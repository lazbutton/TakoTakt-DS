<script lang="ts">
  // L'APC mini mk2, vue de dessus (apc_dessin() des maquettes) : 8 × 8 pads, huit boutons dessous, huit à droite,
  // Shift, neuf faders. Ce qui est allumé vient des octets de ses lumières (lampes.ts).
  import type { Snippet } from 'svelte';

  import type { Lampe, VoyantsApc } from './lampes';
  import type { MesuresApc } from './mesures';

  interface Props {
    mesures: MesuresApc;
    voyants: VoyantsApc;
    /** La place des neuf faders, de 0 à 1. */
    faders: readonly number[];
    shift?: boolean;
    /** Les pads qu'un doigt tient, par leur numéro. */
    tenus?: readonly number[];
    etiquette: string;
    /** Les repères, posés par-dessus. */
    children?: Snippet;
  }
  let { mesures: m, voyants, faders, shift = false, tenus = [], etiquette, children }: Props = $props();

  const lignes = [0, 1, 2, 3, 4, 5, 6, 7];
  const rayon = $derived(Math.max(3, Math.round(m.u * 0.13)));
  const petit = $derived(Math.max(3, Math.round(m.u * 0.1)));
  const [cw, chh] = $derived([Math.round(m.u * 0.5), Math.round(m.u * 0.3)]);
  /** La force d'une lampe, comme teinte_pad() : entre l'écran et la teinte. */
  const part = (l: Lampe): string => `${l.force >= 1 ? 100 : (0.28 + 0.72 * l.force) * 100}%`;
</script>

<div
  class="apc"
  role="img"
  aria-label={etiquette}
  data-dessin="apc"
  style:width="{m.w}px"
  style:height="{m.h}px"
  style:border-radius="{Math.round(m.u * 0.34)}px"
>
  {#each lignes as r (r)}
    {#each lignes as k (k)}
      {const n = $derived((7 - r) * 8 + k)}
      {const lampe = $derived(voyants.pads[n])}
      <span
        class={['pad', { allume: lampe, tenu: tenus.includes(n) }]}
        data-pad={n}
        data-teinte={lampe?.teinte}
        style:left="{m.x0 + k * (m.u + m.g)}px"
        style:top="{m.y0 + r * (m.ph + m.g)}px"
        style:width="{m.u}px"
        style:height="{m.ph}px"
        style:border-radius="{rayon}px"
        style:--teinte={lampe ? `var(--${lampe.teinte})` : undefined}
        style:--part={lampe ? part(lampe) : undefined}
      ></span>
    {/each}
    <span
      class={['droite', { allume: voyants.droite[r], clignote: voyants.droite[r] === 2 }]}
      data-droite={r}
      style:left="{m.xr}px"
      style:top="{m.y0 + r * (m.ph + m.g)}px"
      style:width="{m.bw}px"
      style:height="{m.ph}px"
      style:border-radius="{rayon}px"
    ></span>
  {/each}
  {#each lignes as k (k)}
    <span
      class={['bas', { allume: voyants.bas[k], clignote: voyants.bas[k] === 2 }]}
      data-bas={k}
      style:left="{m.x0 + k * (m.u + m.g)}px"
      style:top="{m.yb}px"
      style:width="{m.u}px"
      style:height="{m.bh}px"
      style:border-radius="{petit}px"
    ></span>
  {/each}
  <span
    class={['shift', { allume: shift }]}
    data-shift={shift}
    style:left="{m.xr}px"
    style:top="{m.yb}px"
    style:width="{m.bw}px"
    style:height="{m.bh}px"
    style:border-radius="{petit}px"
  ></span>
  {#each faders as place, k (k)}
    {const cx = $derived(k < 8 ? m.x0 + k * (m.u + m.g) + m.u / 2 : m.xr + m.bw / 2)}
    <span class="rail" style:left="{cx - 2.5}px" style:top="{m.yf}px" style:height="{m.fh}px"></span>
    <span
      class="capot"
      data-fader={k}
      data-place={place.toFixed(3)}
      style:left="{cx - cw / 2}px"
      style:top="{m.yf + (m.fh - chh) * (1 - place)}px"
      style:width="{cw}px"
      style:height="{chh}px"
      style:--ombre="{Math.max(2, Math.floor(chh / 3))}px"
    ></span>
  {/each}
  {@render children?.()}
</div>

<style>
  .apc {
    --corps: color-mix(in srgb, var(--nuit) 66%, var(--bord));
    --bordcorps: color-mix(in srgb, var(--facade) 83%, var(--legende));
    --eteinte: color-mix(in srgb, var(--nuit) 75%, var(--discret));
    --capot: color-mix(in srgb, var(--panneau) 9%, var(--texte));
    --capotombre: color-mix(in srgb, var(--facade) 11%, var(--ivoire_ombre));
    position: relative;
    flex: none;
    background: var(--corps);
    box-shadow:
      inset 0 0 0 1.5px var(--bordcorps),
      0 18px 50px color-mix(in srgb, var(--nuit) 45%, transparent);
  }
  .apc > span {
    position: absolute;
    box-sizing: border-box;
  }
  .pad,
  .droite,
  .bas {
    background: var(--eteinte);
    box-shadow: inset 0 0 0 1px var(--bordcorps);
  }
  .pad.allume {
    --fond: color-mix(in srgb, var(--teinte) var(--part), var(--ecran));
    background: var(--fond);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--blanc) 30%, var(--fond));
  }
  .tenu {
    outline: 2px solid var(--blanc);
    outline-offset: 1.5px;
  }
  .droite.allume {
    background: var(--vert);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--blanc) 30%, var(--vert));
  }
  .bas.allume {
    background: var(--rouge);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--blanc) 30%, var(--rouge));
  }
  .shift {
    background: color-mix(in srgb, var(--nuit) 61%, var(--discret));
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--nuit) 50%, var(--discret));
  }
  .shift.allume {
    background: var(--blanc);
    box-shadow: inset 0 0 0 1px var(--blanc);
  }
  .clignote {
    animation: clignoter 0.8s steps(1) infinite;
  }
  @keyframes clignoter {
    50% {
      opacity: 0.35;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .clignote {
      animation: none;
    }
  }
  .rail {
    width: 5px;
    border-radius: 3px;
    background: var(--nuit);
  }
  .capot {
    border-radius: 3px;
    background: var(--capot);
    box-shadow: inset 0 calc(-1 * var(--ombre)) 0 var(--capotombre);
  }
</style>

<script lang="ts">
  // Le MiniLab 3, vu de dessus (minilab_dessin() des maquettes) : quatre boutons et deux bandes, l'écran et sa
  // molette, huit molettes, quatre faders, huit pads, vingt-cinq touches. À l'échelle « e » (1 : 620 px de large).
  import type { Snippet } from 'svelte';

  import { MANETTES_PAGES } from '../../textes/manettes-pages';
  import type { Lampe } from './lampes';

  interface Props {
    e: number;
    /** La teinte de la piste, dans teintes.css. */
    teinte: string;
    /** La place des huit molettes et des quatre faders, de 0 à 1. */
    molettes: readonly number[];
    faders: readonly number[];
    pads: readonly (Lampe | null)[];
    ecran: readonly [string, string];
    /** Les touches enfoncées, en demi-tons depuis la première (0 à 24). */
    touches?: readonly number[];
    shift?: boolean;
    etiquette: string;
    children?: Snippet;
  }
  let { e, teinte, molettes, faders, pads, ecran, touches = [], shift = false, etiquette, children }: Props = $props();

  const T = MANETTES_PAGES.dessins;
  const s = (v: number): number => v * e;
  const huit = [0, 1, 2, 3, 4, 5, 6, 7];
  /** Les demi-tons des quinze blanches, puis des noires qui suivent certaines d'entre elles. */
  const BLANCHES = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24];
  const NOIRES = [0, 1, 3, 4, 5, 7, 8, 10, 11, 12].map((k) => ({ k, demi: (BLANCHES[k] ?? 0) + 1 }));
  const kw = $derived(s(588) / 15);
  const angle = (v: number): number => ((135 + 270 * v) * Math.PI) / 180;
</script>

<div
  class="minilab"
  role="img"
  aria-label={etiquette}
  data-dessin="minilab"
  style:width="{s(620)}px"
  style:height="{s(384)}px"
  style:border-radius="{s(16)}px"
  style:--teinte="var(--{teinte})"
>
  {#each T.boutons as nom, k (nom)}
    <span
      class={['bouton', { allume: shift && k === 0 }]}
      data-bouton={nom}
      style:left="{s(18 + (k % 2) * 37)}px"
      style:top="{s(18 + Math.floor(k / 2) * 22)}px"
      style:width="{s(32)}px"
      style:height="{s(16)}px"
      style:border-radius="{s(4)}px"
      style:font-size="{s(7.5)}px"
    >
      {e >= 0.9 ? nom : ''}
    </span>
  {/each}
  {#each [0, 1] as k (k)}
    <span
      class="bande"
      style:left="{s(18 + k * 37)}px"
      style:top="{s(70)}px"
      style:width="{s(32)}px"
      style:height="{s(58)}px"
      style:border-radius="{s(5)}px"
    ></span>
    <span
      class="trait"
      style:left="{s(18 + k * 37 + 10)}px"
      style:top="{s(70 + (k === 0 ? 29 : 44))}px"
      style:width="{s(12)}px"
      style:height="{s(2)}px"
    ></span>
  {/each}
  <span
    class="ecran"
    data-ecran
    style:left="{s(104)}px"
    style:top="{s(18)}px"
    style:width="{s(96)}px"
    style:height="{s(36)}px"
    style:border-radius="{s(5)}px"
    style:padding="0 {s(8)}px"
    style:gap="{s(1)}px"
  >
    <span style:font-size="{s(9)}px">{ecran[0]}</span>
    <span style:font-size="{s(11.5)}px">{ecran[1]}</span>
  </span>
  <span
    class="centrale"
    style:left="{s(128)}px"
    style:top="{s(68)}px"
    style:width="{s(48)}px"
    style:height="{s(48)}px"
    style:--e="{s(1)}px"
  ></span>
  {#each molettes as v, k (k)}
    <span
      class="molette"
      data-molette={k}
      data-place={v.toFixed(3)}
      style:left="{s(222 + (k % 4) * 52)}px"
      style:top="{s(16 + Math.floor(k / 4) * 54)}px"
      style:width="{s(38)}px"
      style:height="{s(38)}px"
      style:--e="{s(1)}px"
    >
      <span
        class="point"
        style:left="{s(19) + (s(19) - s(9)) * Math.cos(angle(v)) - s(2)}px"
        style:top="{s(19) + (s(19) - s(9)) * Math.sin(angle(v)) - s(2)}px"
        style:width="{s(4)}px"
        style:height="{s(4)}px"
      ></span>
    </span>
  {/each}
  {#each faders as v, k (k)}
    <span
      class="rail"
      style:left="{s(446 + k * 40) + s(9)}px"
      style:top="{s(18)}px"
      style:width="{s(6)}px"
      style:height="{s(100)}px"
      style:border-radius="{s(3)}px"
    ></span>
    <span
      class="curseur"
      data-fader={k}
      data-place={v.toFixed(3)}
      style:left="{s(446 + k * 40)}px"
      style:top="{s(18) + (s(100) - s(18)) * (1 - v)}px"
      style:width="{s(24)}px"
      style:height="{s(18)}px"
      style:border-radius="{s(4)}px"
      style:--e="{s(1)}px"
    ></span>
  {/each}
  {#each huit as k (k)}
    {const lampe = $derived(pads[k])}
    <span
      class={['pad', { allume: lampe }]}
      data-pad={k}
      data-teinte={lampe?.teinte}
      style:left="{s(104 + k * 58)}px"
      style:top="{s(138)}px"
      style:width="{s(50)}px"
      style:height="{s(42)}px"
      style:border-radius="{s(7)}px"
      style:--fond={lampe ? `var(--${lampe.teinte})` : undefined}
      style:--e="{s(1)}px"
    ></span>
    {#if e >= 0.9}
      <span
        class="sous"
        style:left="{s(104 + k * 58)}px"
        style:top="{s(183)}px"
        style:width="{s(50)}px"
        style:height="{s(10)}px"
        style:font-size="{s(7.5)}px"
      >
        {T.sousLesPads[k]}
      </span>
    {/if}
  {/each}
  {#if e >= 0.9}
    <span
      class="banque"
      style:left="{s(18)}px"
      style:top="{s(140)}px"
      style:width="{s(69)}px"
      style:height="{s(40)}px"
      style:font-size="{s(9)}px"
    >
      {T.banque}
    </span>
  {/if}
  {#each BLANCHES as demi, k (demi)}
    <span
      class={['blanche', { jouee: touches.includes(demi) }]}
      data-touche={demi}
      style:left="{s(16) + k * kw + s(1)}px"
      style:top="{s(204)}px"
      style:width="{kw - s(2)}px"
      style:height="{s(164)}px"
      style:border-radius="0 0 {s(5)}px {s(5)}px"
      style:--e="{s(1)}px"
    ></span>
  {/each}
  {#each NOIRES as { k, demi } (demi)}
    <span
      class={['noire', { jouee: touches.includes(demi) }]}
      data-touche={demi}
      style:left="{s(16) + (k + 1) * kw - kw * 0.3}px"
      style:top="{s(204)}px"
      style:width="{kw * 0.6}px"
      style:height="{s(164) * 0.6}px"
      style:border-radius="0 0 {s(4)}px {s(4)}px"
    ></span>
  {/each}
  {@render children?.()}
</div>

<style>
  .minilab {
    --corps: color-mix(in srgb, var(--nuit) 2%, var(--ivoire));
    --bordivoire: color-mix(in srgb, var(--eteint) 27%, var(--texte));
    --sombre: color-mix(in srgb, var(--nuit) 72%, var(--discret));
    --gris: color-mix(in srgb, var(--ecran) 43%, var(--discret));
    --relief: color-mix(in srgb, var(--facade) 5%, var(--ivoire_ombre));
    --anneau: color-mix(in srgb, var(--nuit) 60%, var(--discret));
    position: relative;
    flex: none;
    overflow: hidden;
    background: var(--corps);
    box-shadow:
      inset 0 0 0 1.5px var(--bordivoire),
      0 18px 50px color-mix(in srgb, var(--nuit) 45%, transparent);
  }
  .minilab > span {
    position: absolute;
    box-sizing: border-box;
  }
  .bouton {
    display: flex;
    align-items: center;
    justify-content: center;
    background: color-mix(in srgb, var(--creux) 3%, var(--blanc));
    box-shadow: inset 0 0 0 1px var(--bordivoire);
    font-weight: 700;
    color: var(--gris);
  }
  .bouton.allume {
    background: var(--blanc);
    box-shadow: inset 0 0 0 1px var(--teinte);
  }
  .bande {
    background: color-mix(in srgb, var(--eteint) 17%, var(--ivoire));
    box-shadow: inset 0 0 0 1px var(--bordivoire);
  }
  .trait {
    background: color-mix(in srgb, var(--bord) 27%, var(--legende));
  }
  .ecran {
    display: flex;
    flex-direction: column;
    justify-content: center;
    overflow: hidden;
    background: var(--nuit);
    line-height: 1.1;
  }
  .ecran span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ecran span:first-child {
    font-weight: 600;
    color: var(--legende);
  }
  .ecran span:last-child {
    font-weight: 750;
    color: var(--blanc);
  }
  .centrale {
    border-radius: 50%;
    background: var(--sombre);
    box-shadow:
      inset 0 0 0 calc(3 * var(--e)) var(--anneau),
      0 calc(2 * var(--e)) 0 var(--relief);
  }
  .molette {
    border-radius: 50%;
    background: var(--sombre);
    box-shadow: 0 calc(2 * var(--e)) 0 var(--relief);
  }
  .point {
    position: absolute;
    border-radius: 50%;
    background: var(--teinte);
  }
  .rail {
    background: var(--ivoire_ombre);
  }
  .curseur {
    background: var(--sombre);
    box-shadow: inset 0 calc(8 * var(--e)) 0 var(--anneau);
  }
  .pad {
    --fond: color-mix(in srgb, var(--nuit) 61%, var(--discret));
    background: var(--fond);
    box-shadow: inset 0 0 0 calc(2.5 * var(--e)) color-mix(in srgb, var(--nuit) 28%, var(--fond));
  }
  .sous,
  .banque {
    display: flex;
    justify-content: center;
    font-weight: 650;
    color: var(--gris);
  }
  .banque {
    align-items: center;
    font-weight: 750;
    letter-spacing: 0.04em;
  }
  .blanche {
    background: color-mix(in srgb, var(--discret) 1%, var(--blanc));
    box-shadow: inset 0 calc(-5 * var(--e)) 0 color-mix(in srgb, var(--discret) 35%, var(--blanc));
  }
  .blanche.jouee {
    background: var(--teinte);
    box-shadow: inset 0 calc(-5 * var(--e)) 0 color-mix(in srgb, var(--nuit) 25%, var(--teinte));
  }
  .noire {
    background: color-mix(in srgb, var(--nuit) 17%, var(--releve));
  }
  .noire.jouee {
    background: color-mix(in srgb, var(--nuit) 25%, var(--teinte));
  }
</style>

<script lang="ts" module>
  import type { ReglagesEnveloppe } from './courbes';

  /** Une autre enveloppe derrière celle qu'on règle : en trait plein, ou citron et pointillée. */
  export interface EnveloppeDerriere {
    valeurs: ReglagesEnveloppe;
    module?: boolean;
  }
  export type PrefixeEnveloppe = 'env_ampli' | 'env_filtre' | 'env_mod';
</script>

<script lang="ts">
  // Une enveloppe et ses quatre points : le sommet de l'attaque, la fin du déclin, le maintien, la fin
  // de la relâche. L'échelle de temps suit l'enveloppe ; elle se fige pendant qu'on tient un point.
  import type { IdReglage } from '../../gen/registre';
  import { TEXTES_COMPOSANTS } from '../textes/composants';
  import { chemin, echelleEnveloppe, enveloppe, pasDeGraduation, type Echelle } from './courbes';
  import type { AxePoignee } from './Poignee.svelte';
  import Poignee from './Poignee.svelte';

  interface Props {
    prefixe: PrefixeEnveloppe;
    valeurs: ReglagesEnveloppe;
    changer: (id: IdReglage, valeur: number, geste: number) => void;
    derriere?: readonly EnveloppeDerriere[];
    /** Une échelle imposée : la même pour plusieurs enveloppes. */
    echelle?: Echelle | undefined;
  }
  let { prefixe, valeurs, changer, derriere = [], echelle }: Props = $props();

  let l = $state(0);
  let h = $state(0);
  let figee: Echelle | null = $state(null);
  const e = $derived(figee ?? echelle ?? echelleEnveloppe(valeurs));

  const [G, D, HAUT, BAS] = [14, 14, 40, 16];
  const x = (t: number): number => G + ((l - G - D) * t) / e.duree;
  const y = (v: number): number => h - BAS - (h - BAS - HAUT) * v;
  const temps = (px: number): number => ((px - G) * e.duree) / (l - G - D);
  const courbe = (v: ReglagesEnveloppe): [number, number][] =>
    Array.from({ length: 151 }, (_, i) => {
      const t = (e.duree * i) / 150;
      return [x(t), y(enveloppe(v, e.tenue, t))];
    });

  const points = $derived(courbe(valeurs));
  const traits = $derived.by(() => {
    const pas = pasDeGraduation(e.duree);
    return Array.from({ length: Math.max(Math.ceil(e.duree / pas - 0.2) - 1, 0) }, (_, i) => x((i + 1) * pas));
  });

  const axe = (court: keyof ReglagesEnveloppe, aLaPlace: (px: number) => number): AxePoignee => {
    const id = `${prefixe}.${court}` as const;
    return { id, valeur: valeurs[court], changer: (v, g) => changer(id, v, g), aLaPlace };
  };
  const maintien = $derived(axe('maintien', (py) => (100 * (h - BAS - py)) / (h - BAS - HAUT)));
  const poignees = $derived.by(() => {
    const sommet = valeurs.delai + valeurs.attaque;
    const palier = sommet + valeurs.palier;
    const m = valeurs.maintien / 100;
    const t = TEXTES_COMPOSANTS.enveloppe;
    return [
      { nom: t.attaque, x: x(sommet), y: y(1), horizontal: axe('attaque', (px) => temps(px) - valeurs.delai) },
      {
        nom: t.declin,
        x: x(palier + valeurs.declin),
        y: y(m),
        horizontal: axe('declin', (px) => temps(px) - palier),
        vertical: maintien,
      },
      { nom: t.maintien, x: x(e.tenue), y: y(m), vertical: maintien },
      {
        nom: t.relache,
        x: x(e.tenue + valeurs.relache),
        y: y(0),
        horizontal: axe('relache', (px) => temps(px) - e.tenue),
      },
    ];
  });
</script>

<div
  class="enveloppe"
  role="group"
  aria-label={TEXTES_COMPOSANTS.enveloppe.nom}
  bind:clientWidth={l}
  bind:clientHeight={h}
>
  {#if l > 0}
    <svg width={l} height={h} aria-hidden="true">
      <path class="base" d="M12 {h - BAS + 0.5}H{l - 12}" />
      {#each traits as t (t)}<path class="base" d="M{t} {h - BAS - 3}v3" />{/each}
      {#each derriere as d, i (i)}<path
          class={['derriere', { module: d.module }]}
          d={chemin(courbe(d.valeurs))}
        />{/each}
      <path class="aire" d={chemin([[x(0), y(0)], ...points, [x(e.duree), y(0)]], true)} />
      <path class="trait" d={chemin(points)} />
      {#each poignees as p (p.nom)}<circle cx={p.x} cy={p.y} r="3.6" />{/each}
    </svg>
    {#each poignees as p (p.nom)}
      <Poignee {...p} prendre={() => (figee = e)} lacher={() => (figee = null)} />
    {/each}
  {/if}
</div>

<style>
  .enveloppe {
    position: absolute;
    inset: 0;
  }
  svg {
    display: block;
  }
  path {
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .base {
    stroke: var(--bord);
    stroke-linecap: butt;
  }
  .derriere {
    stroke: color-mix(in srgb, var(--piste) 50%, var(--ecran));
    stroke-width: 1.6;
  }
  .derriere.module {
    stroke: color-mix(in srgb, var(--citron) 70%, var(--ecran));
    stroke-dasharray: 1 4;
  }
  .aire {
    fill: var(--piste);
    fill-opacity: 0.16;
  }
  .trait {
    stroke: var(--piste);
    stroke-width: 2.2;
  }
  circle {
    fill: var(--ecran);
    stroke: var(--blanc);
    stroke-width: 1.8;
  }
</style>

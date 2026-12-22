<script lang="ts">
  // Une enveloppe selon la loi du moteur (courbe, courbe de l'attaque, boucle) et les points qu'on attrape : le
  // sommet et le milieu de l'attaque, la fin du déclin, le maintien, la fin de la relâche. L'échelle de temps
  // suit l'enveloppe, et se fige pendant qu'on tient un point. Les autres enveloppes se voient derrière.
  import type { IdReglage } from '../../../gen/registre';
  import { chemin, echelleEnveloppe, pasDeGraduation, Poignee, type AxePoignee, type Echelle } from '../../composants';
  import { TEXTES_COMPOSANTS } from '../../textes/composants';
  import { SON as T } from '../../textes/son';
  import { courbeAttaqueParLeMilieu, valeur, type Enveloppe } from './loiEnveloppe';
  import { changer, type PrefixeEnveloppe } from './piste';

  interface Props {
    prefixe: PrefixeEnveloppe;
    valeurs: Enveloppe;
    derriere: readonly { valeurs: Enveloppe; module: boolean }[];
  }
  let { prefixe, valeurs, derriere }: Props = $props();

  const POINTS = 161;
  const [G, D, HAUT, BAS] = [14, 14, 34, 9];
  /** La largeur qu'il faut à l'attaque pour qu'on lui pose un point en son milieu sans gêner le sommet. */
  const ATTAQUE_LARGE = 24;

  let l = $state(0);
  let h = $state(0);
  let figee = $state<Echelle | null>(null);
  const e = $derived(figee ?? echelleEnveloppe(valeurs));

  const x = (t: number): number => G + ((l - G - D) * t) / e.duree;
  const y = (v: number): number => h - BAS - (h - BAS - HAUT) * v;
  const temps = (px: number): number => ((px - G) * e.duree) / Math.max(l - G - D, 1);
  const niveau = (py: number): number => (h - BAS - py) / Math.max(h - BAS - HAUT, 1);
  const courbe = (v: Enveloppe): [number, number][] =>
    Array.from({ length: POINTS }, (_, i) => {
      const t = (e.duree * i) / (POINTS - 1);
      return [x(t), y(valeur(v, e.tenue, t))];
    });

  const points = $derived(courbe(valeurs));
  const traits = $derived.by(() => {
    const pas = pasDeGraduation(e.duree);
    return Array.from({ length: Math.max(Math.ceil(e.duree / pas - 0.2) - 1, 0) }, (_, i) => x((i + 1) * pas));
  });

  const axe = (court: keyof Enveloppe, aLaPlace: (px: number) => number): AxePoignee => {
    const id = `${prefixe}.${court}` as IdReglage;
    return { id, valeur: valeurs[court], changer: changer(id), aLaPlace };
  };

  interface Point {
    nom: string;
    x: number;
    y: number;
    horizontal?: AxePoignee;
    vertical?: AxePoignee;
  }
  const poignees = $derived.by((): Point[] => {
    const t = TEXTES_COMPOSANTS.enveloppe;
    const sommet = valeurs.delai + valeurs.attaque;
    const palier = sommet + valeurs.palier;
    const m = valeurs.maintien / 100;
    const maintien = axe('maintien', (py) => 100 * niveau(py));
    const milieu = valeurs.delai + valeurs.attaque / 2;
    const liste: Point[] = [];
    if (x(sommet) - x(valeurs.delai) >= ATTAQUE_LARGE) {
      liste.push({
        nom: T.enveloppes.courbeAttaque,
        x: x(milieu),
        y: y(valeur(valeurs, e.tenue, milieu)),
        vertical: axe('courbe_attaque', (py) => courbeAttaqueParLeMilieu(niveau(py))),
      });
    }
    liste.push(
      { nom: t.attaque, x: x(sommet), y: y(1), horizontal: axe('attaque', (px) => temps(px) - valeurs.delai) },
      {
        nom: t.declin,
        x: x(palier + valeurs.declin),
        y: y(m),
        horizontal: axe('declin', (px) => temps(px) - palier),
        vertical: maintien,
      },
      { nom: t.maintien, x: x(e.tenue), y: y(valeur(valeurs, e.tenue, e.tenue - 0.001)), vertical: maintien },
      {
        nom: t.relache,
        x: x(e.tenue + valeurs.relache),
        y: y(0),
        horizontal: axe('relache', (px) => temps(px) - e.tenue),
      },
    );
    return liste;
  });
</script>

<div role="group" aria-label={T.enveloppes.forme} bind:clientWidth={l} bind:clientHeight={h}>
  {#if l > 0}
    <svg width={l} height={h} aria-hidden="true">
      <path class="base" d="M12 {h - BAS + 0.5}H{l - 12}" />
      {#each traits as t, i (i)}<path class="base" d="M{t} {h - BAS - 3}v3" />{/each}
      {#each derriere as d, i (i)}
        <path class={['derriere', { module: d.module }]} d={chemin(courbe(d.valeurs))} />
      {/each}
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
  div {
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

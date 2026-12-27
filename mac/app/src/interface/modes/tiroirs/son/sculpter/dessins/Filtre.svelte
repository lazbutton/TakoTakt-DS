<script lang="ts" module>
  /** Un filtre sur la courbe : sa pastille numérotée, qu'on attrape. */
  export interface PointDeFiltre {
    numero: number;
    /** Où est la pastille : sa fréquence (Hz) et son niveau (dB). */
    hz: number;
    db: number;
    nom: string;
    /** Pleine : celui qu'on règle. */
    plein: boolean;
    horizontal: AxePoignee;
    vertical: AxePoignee;
  }
</script>

<script lang="ts">
  // La réponse d'un filtre sur le spectre du son (e_filtre() des maquettes), de 20 Hz à 20 kHz, de +18 à −42 dB. La
  // réponse est donnée en dB à intervalles égaux d'octaves : courbe() de ecrans/son/filtre.ts, sur AXE.
  import Poignee, { type AxePoignee } from '../../../../../composants/Poignee.svelte';
  import { SCULPTER } from '../../../../../textes/sculpter';
  import { hzALaPlace, placeHz } from './spectre';

  interface Props {
    l: number;
    h: number;
    reponse: readonly number[];
    /** De 0 à 1, des graves aux aigus (spectre.ts). */
    barres: readonly number[];
    points: readonly PointDeFiltre[];
    /** Les barres viennent du moteur. */
    mesure?: boolean;
  }
  let { l, h, reponse, barres, points, mesure = false }: Props = $props();

  const T = SCULPTER.dessins;
  const [HAUT, ETENDUE] = [18, 60];
  const x = (place: number): number => 10 + (l - 20) * place;
  const y = (db: number): number => 10 + ((HAUT - Math.max(-42, Math.min(HAUT, db))) / ETENDUE) * (h - 20);
  const ligne = $derived(
    reponse
      .map((db, i) => `${i === 0 ? 'M' : 'L'}${x(i / (reponse.length - 1)).toFixed(1)},${y(db).toFixed(1)}`)
      .join(''),
  );
  const large = $derived((l - 20) / barres.length);
  const reperes = Object.entries(T.reperes).map(([hz, t]) => ({ place: placeHz(Number(hz)), t }));
  /** Une fréquence suit le doigt ; le reste (une voyelle) va comme une cellule. */
  const suivi = (a: AxePoignee): AxePoignee =>
    a.id.endsWith('.coupure') ? { ...a, aLaPlace: (px) => hzALaPlace((px - 10) / (l - 20)) } : a;
</script>

<div role="group" aria-label={T.filtre}>
  <svg width={l} height={h} aria-hidden="true" data-mesure={mesure}>
    {#each barres as a, k (k)}
      {const haut = $derived(a * (h - 22))}
      <rect class="barre" x={10 + k * large} y={h - 8 - haut} width={large - 1.6} height={haut} rx="1" />
    {/each}
    {#each reperes as r (r.t)}
      <line x1={x(r.place)} y1="8" x2={x(r.place)} y2={h - 8} />
      <text x={x(r.place) + 3} y={h - 6}>{r.t}</text>
    {/each}
    <path class="aire" d="{ligne}L{x(1)},{h - 8}L{x(0)},{h - 8}Z" />
    <path d={ligne} />
    {#each points as p (p.numero)}
      <circle class={{ plein: p.plein }} cx={x(placeHz(p.hz))} cy={y(p.db)} r="8" />
      <text class={['numero', { plein: p.plein }]} x={x(placeHz(p.hz))} y={y(p.db) + 3.4}>{p.numero}</text>
    {/each}
  </svg>
  {#each points as p (p.numero)}
    <Poignee x={x(placeHz(p.hz))} y={y(p.db)} nom={p.nom} horizontal={suivi(p.horizontal)} vertical={p.vertical} />
  {/each}
</div>

<style>
  div {
    position: absolute;
    inset: 0;
  }
  svg {
    display: block;
  }
  .barre {
    fill: var(--piste);
    fill-opacity: 0.2;
  }
  line {
    stroke: var(--filet);
    stroke-dasharray: 2 5;
    stroke-linecap: round;
  }
  text {
    font-size: 9px;
    font-weight: 500;
    fill: var(--discret);
  }
  path {
    fill: none;
    stroke: var(--piste);
    stroke-width: 2.2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .aire {
    stroke: none;
    fill: var(--piste);
    fill-opacity: 0.13;
  }
  circle {
    fill: var(--nuit);
    stroke: var(--blanc);
    stroke-width: 1.5;
  }
  circle.plein {
    fill: var(--blanc);
    stroke: var(--nuit);
  }
  .numero {
    font-size: 9.5px;
    font-weight: 800;
    text-anchor: middle;
    fill: var(--blanc);
  }
  .numero.plein {
    fill: var(--nuit);
  }
</style>

<script lang="ts">
  // Une enveloppe et ses points (e_env() des maquettes), selon la loi du moteur (ecrans/son/loiEnveloppe.ts) : le
  // sommet de l'attaque, la fin du déclin, le maintien, la fin de la relâche s'attrapent. L'échelle de temps suit
  // l'enveloppe, et se fige pendant qu'on tient un point. Repris de ecrans/son/Enveloppe.svelte, aux nouvelles mesures.
  import type { IdReglage } from '../../../../../../gen/registre';
  import { chemin, echelleEnveloppe, type Echelle } from '../../../../../composants/courbes';
  import Poignee, { type AxePoignee } from '../../../../../composants/Poignee.svelte';
  import { valeur } from '../../../../../ecrans/son/loiEnveloppe';
  import { changer, enveloppeDe, type PrefixeEnveloppe } from '../../../../../ecrans/son/piste';
  import { TEXTES_COMPOSANTS } from '../../../../../textes/composants';
  import { SCULPTER } from '../../../../../textes/sculpter';

  interface Props {
    l: number;
    h: number;
    /** env_ampli, env_filtre ou env_mod, sur la piste choisie. */
    prefixe: PrefixeEnveloppe;
    teinte?: 'piste' | 'citron';
    /** En pointillés : celle du filtre, à côté de celle du volume. */
    pointille?: boolean;
  }
  let { l, h, prefixe, teinte = 'piste', pointille = false }: Props = $props();

  const T = SCULPTER.dessins;
  const POINTS = 161;
  const [COTE, HAUT, BAS] = [12, 14, 14];
  const e = $derived(enveloppeDe(prefixe));
  let figee = $state.raw<Echelle | null>(null);
  const echelle = $derived(figee ?? echelleEnveloppe(e));

  const x = (t: number): number => COTE + ((l - 2 * COTE) * t) / echelle.duree;
  const y = (v: number): number => h - BAS - (h - BAS - HAUT) * v;
  const temps = (px: number): number => ((px - COTE) * echelle.duree) / Math.max(l - 2 * COTE, 1);
  const niveau = (py: number): number => (h - BAS - py) / Math.max(h - BAS - HAUT, 1);

  const sommet = $derived(e.delai + e.attaque);
  const palier = $derived(sommet + e.palier);
  const chute = $derived(palier + e.declin);
  const fin = $derived(echelle.tenue + e.relache);
  /** Les coins y sont toujours : un temps très court ne s'émousse pas entre deux points. */
  const points = $derived(
    [
      ...Array.from({ length: POINTS }, (_, i) => (fin * i) / (POINTS - 1)),
      e.delai,
      sommet,
      palier,
      chute,
      echelle.tenue - 0.001,
    ]
      .filter((t) => t >= 0 && t <= fin)
      .sort((a, b) => a - b)
      .map((t): [number, number] => [x(t), y(valeur(e, echelle.tenue, t))]),
  );
  const auMaintien = $derived(y(valeur(e, echelle.tenue, echelle.tenue - 0.001)));

  const axe = (court: 'attaque' | 'declin' | 'maintien' | 'relache', aLaPlace: (px: number) => number): AxePoignee => {
    const id = `${prefixe}.${court}` as IdReglage;
    return { id, valeur: e[court], changer: changer(id), aLaPlace };
  };
  const maintien = $derived(axe('maintien', (py) => 100 * niveau(py)));
  const noms = TEXTES_COMPOSANTS.enveloppe;
  const poignees = $derived([
    { nom: noms.attaque, x: x(sommet), y: y(1), horizontal: axe('attaque', (px) => temps(px) - e.delai) },
    {
      nom: noms.declin,
      x: x(chute),
      y: y(e.maintien / 100),
      horizontal: axe('declin', (px) => temps(px) - palier),
      vertical: maintien,
    },
    { nom: noms.maintien, x: x(echelle.tenue), y: auMaintien, vertical: maintien },
    { nom: noms.relache, x: x(fin), y: y(0), horizontal: axe('relache', (px) => temps(px) - echelle.tenue) },
  ]);
  /** Les lettres sous l'axe ne se montent pas dessus quand les temps sont courts. */
  const lettres = $derived.by(() => {
    const voulues: [string, number][] = [
      [T.lettres.attaque, x(sommet)],
      [T.lettres.declin, x(chute)],
      [T.lettres.maintien, (x(chute) + x(echelle.tenue)) / 2],
      [T.lettres.relache, x(fin) - 8],
    ];
    let avant = -Infinity;
    return voulues.map(([t, place]) => {
      avant = Math.max(place, avant + 10);
      return { t, x: avant };
    });
  });
</script>

<div role="group" aria-label={T.enveloppe} style:--c="var(--{teinte})">
  <svg width={l} height={h} aria-hidden="true">
    <line x1={COTE} y1={h - BAS} x2={l - COTE} y2={h - BAS} />
    <path class="aire" d={chemin([[x(0), y(0)], ...points, [x(fin), y(0)]], true)} />
    <path d={chemin(points)} stroke-dasharray={pointille ? '5 4' : undefined} />
    {#each poignees.slice(0, 3) as p (p.nom)}<circle cx={p.x} cy={p.y} r="3.6" />{/each}
    {#each lettres as p (p.t)}<text x={p.x} y={h - 4}>{p.t}</text>{/each}
  </svg>
  {#each poignees as p (p.nom)}
    <Poignee {...p} prendre={() => (figee = echelle)} lacher={() => (figee = null)} />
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
  line {
    stroke: var(--filet);
    stroke-linecap: round;
  }
  path {
    fill: none;
    stroke: var(--c);
    stroke-width: 2.2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .aire {
    stroke: none;
    fill: var(--c);
    fill-opacity: 0.15;
  }
  circle {
    fill: var(--blanc);
  }
  text {
    font-size: 9px;
    font-weight: 650;
    text-anchor: middle;
    fill: var(--discret);
  }
</style>

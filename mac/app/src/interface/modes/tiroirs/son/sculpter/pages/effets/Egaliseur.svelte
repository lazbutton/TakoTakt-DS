<script lang="ts">
  // L'Égaliseur en grand (e_eq() des maquettes) : sa courbe, ses quatre poignées, le spectre du son derrière. Une
  // poignée se traîne (fréquence de côté, gain de haut en bas), ou se règle aux flèches ; la molette, elle, règle la
  // largeur de la bande. La courbe est la loi du moteur (ecrans/effets/courbes.ts).
  import type { IdReglage } from '../../../../../../../gen/registre';
  import { chemin } from '../../../../../../composants/courbes';
  import { nouveauGeste } from '../../../../../../composants/grille';
  import Poignee from '../../../../../../composants/Poignee.svelte';
  import { egaliseurDb, SORTES_BANDE, type Bande } from './courbes';
  import { atelier } from '../../../../../../etat/atelier.svelte';
  import { SPECTRE } from '../../../../../../etat/regards.svelte';
  import { EFFETS_SCULPTER as T } from '../../../../../../textes/sculpter-mouvement';
  import { frequenceA, placeDe } from './effets';

  interface Props {
    l: number;
    h: number;
    /** L'emplacement de l'Égaliseur. */
    rang: number;
    /** La bande qu'on tient (1 à 4) : sa poignée est blanche. */
    tenue: number;
    prendre: (bande: number) => void;
  }
  let { l, h, rang, tenue, prendre }: Props = $props();

  const tranche = $derived(atelier.piste);
  const id = (court: string): IdReglage => `egaliseur.${court}` as IdReglage;
  const lire = (court: string): number => atelier.valeur({ tranche, rang, id: id(court) });
  const changer =
    (court: string) =>
    (v: number, geste: number): void =>
      atelier.regler({ tranche, rang, id: id(court) }, v, geste);

  const bandes = $derived(
    [1, 2, 3, 4].map((n): Bande => ({
      type: lire(`bande${n}_type`),
      frequence: lire(`bande${n}_frequence`),
      gain: lire(`bande${n}_gain`),
      largeur: lire(`bande${n}_largeur`),
    })),
  );
  const coupeBas = $derived(lire('coupe_bas'));

  const x = (hz: number): number => 14 + (l - 28) * placeDe(hz);
  const y = (db: number): number => h / 2 - (db / 15) * (h / 2 - 16);
  const gainA = (py: number): number => ((h / 2 - py) * 15) / Math.max(h / 2 - 16, 1);

  const courbe = $derived(
    Array.from({ length: 220 }, (_, i): [number, number] => {
      const hz = frequenceA(i / 219);
      return [x(hz), Math.min(Math.max(y(egaliseurDb(bandes, coupeBas, hz)), 4), h - 4)];
    }),
  );

  /** Un type sans gain (un coupe-bas, un coupe-haut) se tient sur la ligne du 0 dB. */
  const sansGain = (type: number): boolean => Math.round(type) >= SORTES_BANDE.coupeBas;

  // Le spectre qui sort de la piste, une barre par bande du moteur.
  const spectre = $derived(atelier.regards.spectre(tranche) ?? []);
  const PLANCHER = -54;
  const barres = $derived.by(() => {
    if (spectre.length === 0 || l <= 0) return '';
    const octaves = Math.log(SPECTRE.a / SPECTRE.de) / spectre.length;
    const milieu = (i: number): number => SPECTRE.de * Math.exp(octaves * (i + 0.5));
    const largeur = Math.max((l - 28) / spectre.length - 1.6, 1);
    return spectre
      .map((db, i) => {
        const haut = (h - 24) * Math.min(1 - db / PLANCHER, 1);
        return haut <= 0
          ? ''
          : `M${(x(milieu(i)) - largeur / 2).toFixed(1)} ${h - 10}v${(-haut).toFixed(1)}h${largeur.toFixed(1)}V${h - 10}Z`;
      })
      .join('');
  });

  let geste = 0;
  let derniere = -Infinity;
  /** La molette sur une poignée : la largeur de sa bande, d'un quart d'octave environ par cran. */
  function molette(e: WheelEvent, n: number): void {
    if (e.ctrlKey) return;
    e.preventDefault();
    if (e.timeStamp - derniere > 400) geste = nouveauGeste();
    derniere = e.timeStamp;
    const largeur = bandes[n - 1]?.largeur ?? 1;
    changer(`bande${n}_largeur`)(Math.min(Math.max(largeur * 2 ** (e.deltaY / 400), 0.1), 4), geste);
    prendre(n);
  }
</script>

<svg width={l} height={h} role="img" aria-label={T.egaliseur.ecran}>
  <path class="spectre" data-spectre d={barres} />
  {#each T.egaliseur.frequences as [hz, nom] (hz)}
    <path class="trait" d="M{x(hz)} 10V{h - 10}" />
    <text class="axe" x={x(hz) + 4} y={h - 8}>{nom}</text>
  {/each}
  {#each T.egaliseur.gains as [db, nom] (db)}
    <path class={['trait', { zero: db === 0 }]} d="M14 {y(db)}H{l - 14}" />
    <text class="axe fin" x={l - 18} y={y(db) - 4}>{nom}</text>
  {/each}
  <path class="aire" d={chemin([[x(20), y(0)], ...courbe, [x(20_000), y(0)]], true)} />
  <path class="courbe" d={chemin(courbe)} />
</svg>
{#each bandes as b, i (i)}
  {const n = i + 1}
  {const py = $derived(sansGain(b.type) ? y(0) : y(b.gain))}
  <div class="prise" data-bande={n} onwheel={(e) => molette(e, n)} onfocusin={() => prendre(n)}>
    <Poignee
      x={x(b.frequence)}
      y={py}
      nom={T.egaliseur.bande(n)}
      horizontal={{
        id: id(`bande${n}_frequence`),
        valeur: b.frequence,
        changer: changer(`bande${n}_frequence`),
        aLaPlace: (px) => frequenceA((px - 14) / Math.max(l - 28, 1)),
      }}
      vertical={sansGain(b.type)
        ? undefined
        : { id: id(`bande${n}_gain`), valeur: b.gain, changer: changer(`bande${n}_gain`), aLaPlace: gainA }}
      prendre={() => prendre(n)}
    >
      <span class={['rond', { choisi: n === tenue }]}>{n}</span>
    </Poignee>
  </div>
{/each}

<style>
  svg {
    display: block;
  }
  path {
    fill: none;
  }
  .spectre {
    fill: color-mix(in srgb, var(--piste) 9%, var(--ecran));
  }
  .trait {
    stroke: var(--filet);
    stroke-dasharray: 2 5;
  }
  .zero {
    stroke-dasharray: none;
  }
  .axe {
    font-size: 10px;
    fill: var(--discret);
  }
  .fin {
    text-anchor: end;
  }
  .aire {
    fill: var(--piste);
    fill-opacity: 0.16;
  }
  .courbe {
    stroke: var(--blanc);
    stroke-width: 2.4;
    stroke-linejoin: round;
  }
  .rond {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    box-sizing: border-box;
    border: 2px solid var(--nuit);
    border-radius: 50%;
    background: var(--piste);
    font-size: 11px;
    font-weight: 800;
    color: var(--nuit);
  }
  .choisi {
    background: var(--blanc);
  }
</style>

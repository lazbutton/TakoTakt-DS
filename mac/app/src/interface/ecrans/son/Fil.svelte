<script lang="ts" module>
  export const ETAGES = ['oscillateurs', 'melange', 'filtres', 'ampli', 'effets', 'sortie'] as const;
  export type Etage = (typeof ETAGES)[number];
</script>

<script lang="ts">
  // Le fil du son : l'onde à chaque étage. Dès que la piste sonne, celle que mesure le moteur (ses sondes : deux
  // périodes de la note) ; au silence, et toujours pour les oscillateurs, un dessin d'après les réglages. Chaque
  // étage est un bouton qui mène à ses réglages ; celui du module qu'on tient s'allume.
  import { placeDuNiveau } from '../../etat/niveaux.svelte';
  import { atelier } from '../../etat/atelier.svelte';
  import { enDb as dbEcrit } from '../../etat/vues';
  import { SON as T } from '../../textes/son';
  import { reglage } from '../../../gen/registre';
  import { enDb, reponse } from './filtre';
  import { valeur } from './loiEnveloppe';
  import { melanger, onde, recomposer, spectre, type Spectre } from './ondes';
  import { enParallele, enveloppeDe, filtresDe, frequenceNote, lire, noteTenue, oscDe } from './piste';

  interface Props {
    /** La hauteur du dessin, en points. */
    hauteur: number;
    /** L'étage du module qu'on tient. */
    tenu: Etage | null;
    aller: (etage: Etage) => void;
  }
  let { hauteur, tenu, aller }: Props = $props();

  /** Les largeurs des étages de la maquette (1200 en tout), et les abscisses de leurs bords. */
  const LARGEURS = [322, 164, 186, 192, 192, 144] as const;
  const BORDS = LARGEURS.reduce<number[]>((b, l) => [...b, (b.at(-1) ?? 0) + l], [0]);
  const bord = (i: number): number => BORDS[i] ?? 0;
  const MILIEU = 39;
  const AMPLITUDE = 27;

  const oscs = $derived(([1, 2, 3] as const).map(oscDe));
  const filtres = $derived(filtresDe());
  const parallele = $derived(enParallele());
  const env = $derived(enveloppeDe('env_ampli'));
  const note = $derived(noteTenue());

  const mode = $derived(reglage('melange.mode').choix[lire('melange.mode')] ?? '');
  const effets = $derived((atelier.projet.pistes[atelier.piste]?.effets ?? []).filter((e) => e !== null).length);
  const db = $derived(Math.max(...(atelier.niveaux.tranches[atelier.piste] ?? [-200, -200])));
  const coteDs = $derived(lire('piste.cote') < 0.5);

  const chemin = (xs: (i: number) => number, ys: ArrayLike<number>, a: number, y: number): string => {
    let d = '';
    for (let i = 0; i < ys.length; i++) {
      d += `${i === 0 ? 'M' : 'L'}${xs(i).toFixed(1)},${(y - a * (ys[i] ?? 0)).toFixed(1)}`;
    }
    return d;
  };
  const sur =
    (x0: number, x1: number, n: number) =>
    (i: number): number =>
      x0 + ((x1 - x0) * i) / (n - 1);

  const YS = [16, 39, 62];
  const traces = $derived(
    oscs.map((o, i) => {
      const y = YS[i] ?? 39;
      const sonne = o.niveau > 0;
      const cycles = Math.min(Math.max(4 * 2 ** (o.demiTons / 12), 1.5), 8);
      const d = sonne ? chemin(sur(12, 230, 160), onde(o, 160, cycles), 9, y) : `M12,${y}L230,${y}`;
      return { sonne, d: `${d}C272,${y} 272,${MILIEU} 314,${MILIEU}` };
    }),
  );

  const somme = $derived(
    melanger(oscs.map((o) => ({ spectre: spectre(o), niveau: o.niveau, demiTons: o.demiTons }))).somme,
  );
  const melange = $derived(chemin(sur(334, 476, 180), recomposer(somme, 180, 2.5), AMPLITUDE, MILIEU));

  /** Le spectre passé dans les filtres, harmonique par harmonique, sur la note qu'on montre. */
  function filtrer(s: Spectre, f0: number): Spectre {
    const sortie = { amplitude: s.amplitude.slice(), phase: s.phase.slice() };
    for (let k = 1; k <= sortie.amplitude.length; k++) {
      const [re, im] = reponse(filtres, parallele, f0 * k);
      sortie.amplitude[k - 1] = (sortie.amplitude[k - 1] ?? 0) * 10 ** (enDb([re, im]) / 20);
      sortie.phase[k - 1] = (sortie.phase[k - 1] ?? 0) + Math.atan2(im, re);
    }
    return sortie;
  }
  const filtre = $derived(recomposer(filtrer(somme, frequenceNote(note)), 180, 2.5));
  const passe = $derived(chemin(sur(500, 660, 180), filtre, AMPLITUDE, MILIEU));

  /** La note que montrent l'ampli et les effets : tenue, puis lâchée. */
  const forme = $derived.by(() => {
    const total = Math.max((env.delai + env.attaque + env.palier + env.declin) * 1.4, 200) + env.relache;
    const tenue = total - env.relache;
    return (u: number): number => valeur(env, tenue, u * total);
  });
  const salve = (x0: number, x1: number, gain: number, cycles: number): string => {
    const n = Math.round((x1 - x0) * 2);
    const ys = Float64Array.from({ length: n }, (_, i) => {
      const u = i / (n - 1);
      return gain * forme(u) * Math.sin(2 * Math.PI * cycles * u);
    });
    return chemin(sur(x0, x1, n), ys, AMPLITUDE, MILIEU);
  };
  const ampli = $derived(salve(686, 846, 1, 26));
  const echos = $derived(
    effets === 0
      ? [salve(878, 950, 1, 12)]
      : [1, 0.5, 0.27, 0.14].map((g, i) => salve(878 + 41 * i, 908 + 41 * i, g, 6)),
  );

  // Ce que mesure le moteur, du mélange aux effets (les étages 1 à 4 de SONDES). Une seule échelle pour les quatre :
  // un filtre qui retire, un ampli qui s'éteint se voient.
  const mesures = $derived([1, 2, 3, 4].map((etage) => atelier.regards.onde(atelier.piste, etage)));
  const crete = $derived(Math.max(...mesures.flatMap((m) => m ?? []).map(Math.abs), 0));
  /** Aux deux bouts d'un étage, l'onde rejoint le fil qui le relie à ses voisins. */
  const BOUT = 6;
  const bords = (points: readonly number[]): number[] =>
    points.map((v, k) => v * Math.min(1, k / BOUT, (points.length - 1 - k) / BOUT));
  const mesuree = (i: number, x0: number, x1: number): string | null => {
    const points = mesures[i] ?? null;
    // Sous −60 dB, le bruit de fond n'emplit pas l'écran.
    return points === null
      ? null
      : chemin(sur(x0, x1, points.length), bords(points), AMPLITUDE / Math.max(crete, 0.001), MILIEU);
  };
  const vus = $derived([mesuree(0, 334, 476), mesuree(1, 500, 660), mesuree(2, 686, 846), mesuree(3, 878, 1042)]);

  const allumees = $derived(Math.round(placeDuNiveau(db) * 18));
  const teinteLed = (i: number): string =>
    i < allumees ? (i >= 16 ? 'var(--rouge)' : i >= 13 ? 'var(--citron)' : 'var(--vert)') : 'var(--releve)';

  const infos = $derived<Record<Etage, string>>({
    oscillateurs: String(oscs.filter((o) => o.actif).length),
    melange: mode,
    filtres: !filtres[0].actif && !filtres[1].actif ? T.fil.sansFiltre : parallele ? T.fil.parallele : T.fil.serie,
    ampli: '',
    effets: String(effets),
    sortie: dbEcrit(db) || T.fil.silence,
  });
</script>

<div class="fil" style:height="{hauteur}px" role="group" aria-label={T.fil.nom}>
  <svg viewBox="0 0 1200 100" preserveAspectRatio="none" aria-hidden="true">
    {#each ETAGES as etage, i (etage)}
      {#if tenu === etage}
        <rect class="tenu" x={bord(i)} y="0" width={LARGEURS[i]} height="100" rx="8" />
      {/if}
    {/each}
    {#each traces as t, i (i)}
      <path class={['trace', `osc${i + 1}`, { muet: !t.sonne }]} d={t.d} />
      <circle class={['depart', { muet: !t.sonne }]} cx="12" cy={YS[i]} r="2.5" />
    {/each}
    <path class="trace" d="M314,39L334,39" />
    <path class="trace" data-etage="melange" data-mesure={vus[0] !== null} d={vus[0] ?? melange} />
    <path class="trace" d="M476,39L500,39" />
    <path class="trace" data-etage="filtres" data-mesure={vus[1] !== null} d={vus[1] ?? passe} />
    <path class="trace" d="M660,39L686,39" />
    <path class="trace" data-etage="ampli" data-mesure={vus[2] !== null} d={vus[2] ?? ampli} />
    <path class="trace" d="M846,39L878,39" />
    {#each vus[3] === null ? echos : [vus[3]] as d, i (i)}
      <path class="trace" data-etage="effets" data-mesure={vus[3] !== null} {d} />
    {/each}
    <path class="trace" d="M1042,39L1086,39" />
    {#each [31, 42] as y (y)}
      {#each { length: 18 }, i (i)}
        <rect x={1092 + 5.2 * i} {y} width="3.6" height="7" rx="1" fill={teinteLed(i)} />
      {/each}
    {/each}
  </svg>
  {#each ETAGES as etage, i (etage)}
    <button
      type="button"
      style:left="{(bord(i) / 1200) * 100}%"
      style:width="{((LARGEURS[i] ?? 0) / 1200) * 100}%"
      aria-label={T.fil.aller(T.fil[etage])}
      onclick={() => aller(etage)}
    >
      <span class="nom">{T.fil[etage]}</span>
      <span class="info">{infos[etage]}</span>
    </button>
  {/each}
  {#if coteDs}<p class="ds">{T.fil.coteDs}</p>{/if}
</div>

<style>
  .fil {
    position: relative;
    flex: none;
    container-type: inline-size;
    border-radius: 11px;
    background:
      radial-gradient(circle at 1px 1px, color-mix(in srgb, var(--creux) 42%, var(--ecran)) 0.8px, transparent 1px) 0
        0 / 8px 8px,
      var(--ecran);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--creux) 45%, var(--ecran));
    overflow: hidden;
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .tenu {
    fill: color-mix(in srgb, var(--piste) 13%, var(--ecran));
  }
  .trace {
    fill: none;
    stroke: var(--piste);
    stroke-width: 1.7;
    stroke-linejoin: round;
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
  }
  .osc2 {
    stroke: color-mix(in srgb, var(--piste) 72%, var(--ecran));
  }
  .osc3 {
    stroke: color-mix(in srgb, var(--piste) 50%, var(--ecran));
  }
  .trace.muet {
    stroke: var(--eteint);
  }
  .depart {
    fill: var(--piste);
  }
  .depart.muet {
    fill: var(--eteint);
  }
  button {
    position: absolute;
    top: 0;
    bottom: 0;
    display: flex;
    align-items: flex-end;
    gap: 7px;
    padding: 0 0 9px 13px;
    border-radius: 8px;
    text-align: left;
    white-space: nowrap;
  }
  button:last-of-type {
    padding-left: 36px;
  }
  button:hover {
    background: color-mix(in srgb, var(--releve) 35%, transparent);
  }
  button:focus-visible {
    outline-offset: -3px;
  }
  /* La plus petite fenêtre : le nom et ce qu'il dit tiennent dans leur étage. */
  @container (max-width: 1000px) {
    button,
    button:last-of-type {
      gap: 5px;
      padding-left: 9px;
    }
  }
  .nom {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--second);
  }
  .info {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .ds {
    position: absolute;
    right: 10px;
    top: 6px;
    margin: 0;
    padding: 2px 8px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 550;
    background: var(--panneau);
    color: var(--citron);
    pointer-events: none;
  }
</style>

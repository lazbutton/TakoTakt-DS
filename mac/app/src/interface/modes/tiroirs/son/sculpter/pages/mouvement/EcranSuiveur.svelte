<script lang="ts">
  // L'écran du suiveur : la courbe qu'il tire des frappes de la mesure qui joue, et le niveau que dit le moteur.
  // Recopié d'ecrans/modulation/Suiveur.svelte (le module entier ne s'importe pas), ses lois sont les siennes.
  import { reglage } from '../../../../../../../gen/registre';
  import { chemin } from '../../../../../../composants/courbes';
  import { frappesEcoutees, nomsDesEcoutes } from '../../../../../../ecrans/modulation/ecoute';
  import { suivre } from '../../../../../../ecrans/modulation/lois';
  import { atelier } from '../../../../../../etat/atelier.svelte';
  import { magasin } from '../../../../../../etat/magasin.svelte';
  import { MODULATION } from '../../../../../../textes/modulation';

  interface Props {
    l: number;
    h: number;
  }
  let { l, h }: Props = $props();

  const tranche = $derived(atelier.piste);
  const source = $derived(atelier.valeur({ tranche, rang: 0, id: 'suiveur.source' }));
  const nomDeSource = $derived((nomsDesEcoutes(atelier.projet) ?? reglage('suiveur.source').choix)[source] ?? '');
  const tempo = $derived(magasin.position?.tempo || atelier.valeur({ tranche: 255, rang: 0, id: 'morceau.tempo' }));
  const msParDouble = $derived(15_000 / tempo);
  const frappes = $derived(frappesEcoutees(atelier.projet, source, magasin.position?.mesure ?? 0, tempo));
  const params = $derived({
    attaque: atelier.valeur({ tranche, rang: 0, id: 'suiveur.attaque' }),
    tient: atelier.valeur({ tranche, rang: 0, id: 'suiveur.tient' }),
    relache: atelier.valeur({ tranche, rang: 0, id: 'suiveur.relache' }),
    seuil: atelier.valeur({ tranche, rang: 0, id: 'suiveur.seuil' }),
  });

  const [G, H] = [8, 10];
  const x = (ms: number): number => G + ((l - 2 * G) * ms) / (16 * msParDouble);
  const y = (v: number): number => h - H - (h - 2 * H) * v;

  const courbe = $derived.by((): [number, number][] => {
    const duree = 16 * msParDouble;
    // Des points réguliers, et un à chaque sommet, pour qu'aucune attaque ne se perde entre deux.
    const temps = [
      ...Array.from({ length: 161 }, (_, i) => (duree * i) / 160),
      ...frappes.flatMap((f) => [f.ms, f.ms + params.attaque]).filter((t) => t >= 0 && t <= duree),
    ].sort((a, b) => a - b);
    return temps.map((t) => [x(t), y(suivre(frappes, params, t))]);
  });

  /** Le niveau que dit le moteur, et la place de la mesure où il l'est (null : à l'arrêt). */
  const niveau = $derived(atelier.regards.modulations(tranche)?.suiveur ?? null);
  const pas = $derived(atelier.joue ? (magasin.position?.pas_morceau ?? null) : null);
</script>

<svg width={l} height={h} role="img" aria-label={MODULATION.suiveur.ecran(nomDeSource)}>
  <path class="trait" d="M8 {h - H}H{l - 8}" />
  {#each { length: 16 }, i (i)}<path class="temps" d="M{x(i * msParDouble)} {h - H - 3}v3" />{/each}
  <path class="courbe" d={chemin(courbe)} />
  {#if niveau !== null && (niveau > 0 || pas !== null)}
    <path class="niveau" data-niveau={niveau.toFixed(3)} d="M{G} {y(Math.min(niveau, 1))}H{l - G}" />
    {#if pas !== null}
      <path class="tete" d="M{x((pas % 16) * msParDouble)} 8V{h - 8}" />
    {/if}
  {/if}
</svg>

<style>
  svg {
    display: block;
  }
  path {
    fill: none;
  }
  .trait,
  .temps {
    stroke: var(--filet);
  }
  .courbe {
    stroke: var(--citron);
    stroke-width: 2.2;
    stroke-linejoin: round;
  }
  .niveau {
    stroke: color-mix(in srgb, var(--citron) 60%, var(--ecran));
    stroke-dasharray: 3 3;
  }
  .tete {
    stroke: var(--blanc);
    stroke-opacity: 0.6;
  }
</style>

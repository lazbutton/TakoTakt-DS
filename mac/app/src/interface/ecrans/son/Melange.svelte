<script lang="ts">
  // Le mélange : les harmoniques des trois oscillateurs, chacune à sa force, sur le lit du bruit ; les niveaux,
  // le mode et le jeu des voix. « ⋯ » mène à la couleur du bruit, au sous-oscillateur et à l'ampli, puis à ce que
  // l'unisson empile et à la glisse. Celle-ci se dessine sur sa face, et partout tant qu'on la tient.
  import type { IdReglage } from '../../../gen/registre';
  import { Cellule, Harmoniques, Module, Rang } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { SON as T } from '../../textes/son';
  import { FACES } from './faces';
  import Glisse from './Glisse.svelte';
  import { balayage } from './modulations';
  import { BANDES, melanger, ONDE, spectre } from './ondes';
  import { changer, lire, oscDe, ouEnSont } from './piste';
  import Plus from './Plus.svelte';

  interface Props {
    hauteur: number;
    tenu: boolean;
  }
  let { hauteur, tenu }: Props = $props();

  const fils = $derived(atelier.projet.pistes[atelier.piste]?.son.fils ?? []);
  const oscs = $derived(([1, 2, 3] as const).map(oscDe));
  const fm = $derived(lire('melange.mode') === 2);
  const face = $derived(FACES.melange.v);
  /** Le bruit de la voix, ou un oscillateur en onde Bruit, qui prend la même sorte. */
  const bruitLa = $derived(lire('melange.bruit') > 0 || oscs.some((o) => o.onde === ONDE.bruit && o.niveau > 0));

  const PAGES: readonly (readonly (readonly IdReglage[])[])[] = [
    [],
    [
      ['melange.bruit_sorte', 'melange.bruit_frequence', 'melange.sub_octave', 'melange.sub_onde'],
      ['ampli.volume', 'ampli.pano', 'ampli.velocite', 'ampli.molette'],
    ],
    [['melange.unisson', 'melange.glisse', 'melange.glisse_loi']],
  ];
  const rangees = $derived<readonly (readonly IdReglage[])[]>(
    face > 0
      ? (PAGES[face] ?? [])
      : [
          ['melange.osc1', 'melange.osc2', 'melange.osc3', 'melange.sub'],
          ['melange.bruit', 'melange.mode', ...(fm ? (['melange.fm'] as const) : []), 'melange.jeu', 'melange.glisse'],
        ],
  );
  const sansEffet = (id: IdReglage): boolean =>
    (id === 'melange.bruit_sorte' && !bruitLa) ||
    (id === 'melange.bruit_frequence' && (lire('melange.bruit') === 0 || lire('melange.bruit_sorte') !== 2)) ||
    (id === 'melange.unisson' && lire('osc1.unisson') < 2) ||
    (id === 'melange.glisse_loi' && lire('melange.glisse') === 0) ||
    ((id === 'melange.sub_octave' || id === 'melange.sub_onde') && lire('melange.sub') === 0) ||
    (id.startsWith('melange.osc') && !(oscs[Number(id.at(-1)) - 1]?.actif ?? true));

  const hasard = (i: number): number => {
    const x = Math.sin((i + 1) * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  /** Le lit du bruit, en points de haut sous chaque harmonique. */
  const bruit = $derived.by(() => {
    const niveau = lire('melange.bruit') / 100;
    if (niveau <= 0) return undefined;
    const haut = Math.max(0, (20 * Math.log10(niveau) + 54) / 54) * Math.max(hauteur - 50, 0) * 0.25;
    const sorte = lire('melange.bruit_sorte');
    const milieu = Math.min(Math.max((lire('melange.bruit_frequence') / 8000) * BANDES, 1), BANDES);
    return Array.from({ length: BANDES }, (_, i) => {
      const forme = sorte === 1 ? 1 - i / 48 : sorte === 2 ? Math.exp(-(((i - milieu) / 6) ** 2)) : 1;
      return haut * forme * (0.6 + 0.4 * hasard(i));
    });
  });

  const parts = $derived(
    melanger(oscs.map((o) => ({ spectre: spectre(o), niveau: o.niveau, demiTons: o.demiTons }))).parts,
  );

  const ou = $derived(ouEnSont());

  let tenue = $state<IdReglage | null>(null);
  const glisse = $derived(face === 2 || (tenu && tenue === 'melange.glisse') ? lire('melange.glisse') : 0);
</script>

<Module titre={T.melange.titre} {hauteur} {tenu}>
  {#snippet ecran()}
    {#if glisse > 0}
      <Glisse duree={glisse} loi={lire('melange.glisse_loi')} {hauteur} />
    {:else}
      <Harmoniques {parts} {bruit} etiquette={T.melange.titre} />
    {/if}
    <Plus
      etiquette={[T.melange.plus, T.melange.suite][face] ?? T.melange.moins}
      enfonce={face > 0}
      basculer={() => (FACES.melange.v = (face + 1) % 3)}
    />
  {/snippet}

  {#each rangees as rangee, r (r)}
    <Rang>
      {#each rangee as id, i (id)}
        <Cellule
          {id}
          valeur={lire(id)}
          changer={changer(id)}
          modulation={balayage(fils, id, lire(id), ou)}
          sansEffet={sansEffet(id)}
          prendre={() => (tenue = id)}
          part={id === 'melange.unisson' ? 1.7 : 1}
          premiere={i === 0}
        />
      {/each}
    </Rang>
  {/each}
</Module>

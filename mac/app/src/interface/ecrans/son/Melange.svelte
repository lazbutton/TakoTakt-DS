<script lang="ts">
  // Le mélange : les harmoniques des trois oscillateurs, chacune à sa force, sur le lit du bruit ; les niveaux,
  // le mode et le jeu des voix. La seconde face (« ⋯ ») a la couleur du bruit, le sous-oscillateur et l'ampli.
  import type { IdReglage } from '../../../gen/registre';
  import { Cellule, Harmoniques, Module, Rang } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { SON as T } from '../../textes/son';
  import { FACES } from './faces';
  import { balayage } from './modulations';
  import { BANDES, melanger, spectre } from './ondes';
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

  const rangees = $derived<IdReglage[][]>(
    face === 1
      ? [
          ['melange.bruit_sorte', 'melange.bruit_frequence', 'melange.sub_octave', 'melange.sub_onde'],
          ['ampli.volume', 'ampli.pano', 'ampli.velocite', 'ampli.molette'],
        ]
      : [
          ['melange.osc1', 'melange.osc2', 'melange.osc3', 'melange.sub'],
          ['melange.bruit', 'melange.mode', ...(fm ? (['melange.fm'] as const) : []), 'melange.jeu', 'melange.glisse'],
        ],
  );
  const sansEffet = (id: IdReglage): boolean =>
    (id === 'melange.bruit_sorte' && lire('melange.bruit') === 0) ||
    (id === 'melange.bruit_frequence' && lire('melange.bruit_sorte') !== 2) ||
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
</script>

<Module titre={T.melange.titre} {hauteur} {tenu}>
  {#snippet ecran()}
    <Harmoniques {parts} {bruit} etiquette={T.melange.titre} />
    <Plus
      etiquette={face === 1 ? T.melange.moins : T.melange.plus}
      enfonce={face === 1}
      basculer={() => (FACES.melange.v = 1 - face)}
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
          premiere={i === 0}
        />
      {/each}
    </Rang>
  {/each}
</Module>

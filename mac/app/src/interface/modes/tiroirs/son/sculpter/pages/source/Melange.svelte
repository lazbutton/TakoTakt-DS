<script lang="ts">
  // La rangée du mélange : les harmoniques des trois oscillateurs, les niveaux, le mode et le jeu. Derrière : la sorte
  // et la bande du bruit, le sous-oscillateur, ce que l'unisson empile et la loi de la glisse ; on y voit la glisse.
  import type { IdReglage } from '../../../../../../../gen/registre';
  import Glisse from '../../../../../../ecrans/son/Glisse.svelte';
  import { ONDE } from '../../../../../../ecrans/son/ondes';
  import { oscDe } from '../../../../../../ecrans/son/piste';
  import { Garde, parmi } from '../../../../../../etat/garder';
  import { SOURCE } from '../../../../../../textes/sculpter-source';
  import Rangee from '../../Rangee.svelte';
  import { lire, type ReglageDeRangee, type UnReglage } from '../../reglages';
  import Harmoniques from './Harmoniques.svelte';
  import { facesMelange, hauteurDe, lit as litDuBruit, raies as lesRaies } from './lois';

  const T = SOURCE.melange;
  const garde = new Garde('sculpter.source.face.melange', 0, parmi(2));

  const oscs = $derived(([1, 2, 3] as const).map(oscDe));
  const fm = $derived(lire('melange.mode') === 2);
  const faces = $derived(facesMelange(fm));
  const seconde = $derived(garde.v === 1);
  /** Le bruit de la voix, ou un oscillateur en onde Bruit, qui prend la même sorte. */
  const bruitLa = $derived(lire('melange.bruit') > 0 || oscs.some((o) => o.onde === ONDE.bruit && o.niveau > 0));

  function pourquoi(court: string): string | undefined {
    if (court === 'osc1' || court === 'osc2' || court === 'osc3') {
      const n = Number(court.slice(3)) as 1 | 2 | 3;
      return oscs[n - 1]?.actif ? undefined : SOURCE.osc.eteint(n);
    }
    if (court === 'bruit_sorte') return bruitLa ? undefined : T.sansBruit;
    if (court === 'bruit_frequence') return bruitLa && lire('melange.bruit_sorte') === 2 ? undefined : T.pasEnBande;
    if (court === 'sub_octave' || court === 'sub_onde') return lire('melange.sub') > 0 ? undefined : T.sansSub;
    if (court === 'unisson') return lire('osc1.unisson') > 1 ? undefined : T.seul;
    if (court === 'glisse_loi') return lire('melange.glisse') > 0 ? undefined : T.sansGlisse;
    return undefined;
  }
  function cellule(id: IdReglage): UnReglage {
    const court = id.slice(id.indexOf('.') + 1);
    return {
      id,
      nom: T.noms[court],
      // « Oscillateurs » ne tient pas dans une cellule.
      choix: court === 'unisson' ? T.unissons : undefined,
      pourquoi: pourquoi(court),
    };
  }
  const reglages = $derived<ReglageDeRangee[]>((seconde ? faces.derriere : faces.devant).map(cellule));

  const raies = $derived(lesRaies(oscs));
  const bruit = $derived(
    litDuBruit(lire('melange.bruit'), lire('melange.bruit_sorte'), lire('melange.bruit_frequence')),
  );
  const sub = $derived(hauteurDe(lire('melange.sub') / 100));
  const glisse = $derived(seconde ? lire('melange.glisse') : 0);

  const suite = $derived({
    cachees: faces.derriere.length,
    ouverte: seconde,
    basculer: () => (garde.v = seconde ? 0 : 1),
  });
</script>

<Rangee nom={T.titre} note={T.note} {reglages} {suite}>
  {#snippet ecran(l, h)}
    {#if glisse > 0}
      <Glisse duree={glisse} loi={lire('melange.glisse_loi')} hauteur={h} />
    {:else}
      <Harmoniques {l} {h} {raies} lit={bruit} {sub} etiquette={T.dessin} />
    {/if}
  {/snippet}
</Rangee>

<!--
  L'étagère d'un grand moniteur (2100 points et plus) : à droite de la page, à portée de main, ce que la section ne
  montre pas. De haut en bas : TAKO (à LIVE, le carton de la scène), les notes, les parties, l'espace de la piste ;
  ce qui est déjà sur la page est remplacé par les bougies (un volume par piste) puis le métronome. « combien » en
  tiennent. Ce sont de vrais écrans, les mêmes que ceux des sections : ils se touchent et se règlent. Le mode d'emploi :
  ../LISEZMOI.md.
-->
<script lang="ts">
  import { auMorceau, type Adresse } from '../../../modele';
  import { atelier } from '../../etat/atelier.svelte';
  import { etabli } from '../../etat/etabli.svelte';
  import { live } from '../../etat/live.svelte';
  import { pageDe, pageDesBougies, type Page } from '../../pupitre/pages';
  import { nomsDesScenes } from '../../pupitre/morceau';
  import { cartonDe } from '../../pupitre/regie.svelte';
  import { ETABLI_IPAD as T } from '../../textes/etabli-ipad';
  import { ETABLI_MIX as MIX } from '../../textes/etabli-mix';
  import { ETABLI_NOTES as NOTES } from '../../textes/etabli-notes';
  import { ETABLI_PARTS as PARTS } from '../../textes/etabli-parts';
  import { ETABLI_SONG as SONG } from '../../textes/etabli-song';
  import { annoncer } from '../annonces/annoncer';
  import { briques } from '../briques.svelte';
  import Brique, { type Molette } from '../Brique.svelte';
  import { largeurPetit } from '../lettres';
  import { mesure } from '../mesure.svelte';
  import Mot from '../Mot.svelte';
  import { couper, reglerEtToucher } from '../pieces/pistes';
  import type { Acte, Pose } from '../places';
  import Grille from '../sections/compose/notes/Grille.svelte';
  import { laGrille } from '../sections/compose/notes/gestes.svelte';
  import { actesDesParties } from '../sections/compose/parts/actes';
  import Parts from '../sections/compose/parts/Parts.svelte';
  import { TEMPS } from '../sections/song/temps';
  import Joue from '../sections/sound/Joue.svelte';
  import { nomDuSon } from '../../etat/vues';

  const { largeur, combien }: { largeur: number; combien: number } = $props();

  type Quoi = 'joue' | 'carton' | 'air' | 'chant' | 'phare' | 'bougies' | 'metronome';

  const t = $derived(mesure.pour());

  // --- Ce qu'on y pose ------------------------------------------------------------------------------------------

  /** Ce que la page montre déjà. Les notes et les parties ne sont pas des briques : COMPOSE les a. */
  const surLaPage = $derived(
    [
      ...briques.posees.filter((b) => b.ou !== 'etagere').map((b) => b.id),
      ...(etabli.section === 'compose' ? ['air', 'chant'] : []),
    ].join(' '),
  );
  const liste = $derived.by((): readonly Quoi[] => {
    const la = new Set(surLaPage.split(' '));
    const reste: Quoi[] = (['bougies', 'metronome'] as const).filter((q) => !la.has(q));
    const ordre: readonly Quoi[] = [etabli.section === 'live' ? 'carton' : 'joue', 'air', 'chant', 'phare'];
    return ordre.flatMap((q) => (la.has(q) ? reste.splice(0, 1) : [q])).slice(0, combien);
  });

  // --- Les noms, au-dessus d'un écran ---------------------------------------------------------------------------

  const volume = (piste: number): Adresse => ({ tranche: piste, rang: 0, id: 'tranche.volume' });
  const noms = (q: Quoi): readonly string[] => {
    switch (q) {
      case 'joue':
        return [T.tako];
      case 'carton':
        return [T.scene];
      case 'air':
        return [atelier.kit ? NOTES.rythme : NOTES.notes];
      case 'chant':
        return [PARTS.nom];
      case 'phare':
        return [MIX.espace];
      case 'bougies':
        return MIX.pistes;
      default:
        return [SONG.temps];
    }
  };
  function vider(): void {
    if (laGrille.vider()) void annoncer('annonce-balai', { quoi: nomDuSon(atelier.projet, atelier.piste) });
  }
  const parties = $derived(actesDesParties());
  const actes = (q: Quoi): readonly Acte[] =>
    q === 'air' ? [{ mot: NOTES.vider, faire: vider }] : q === 'chant' ? parties : [];

  /** Une seule ligne, à la largeur de l'étagère : les noms et les mots rétrécissent ensemble quand elle ne suffit pas. */
  const ECART = 16;
  function serrage(q: Quoi): number {
    const lettres = noms(q).reduce((a, n) => a + (largeurPetit(n) + 2) * 2.4 * t.z, 0);
    const mots = actes(q).reduce((a, x) => a + (largeurPetit(x.mot) + 8) * 2.1 * t.z, 0);
    const vide = (noms(q).length + actes(q).length) * ECART + 12;
    return Math.min(1, (largeur - vide) / Math.max(lettres + mots, 1));
  }

  // --- Ce que montre chaque écran -------------------------------------------------------------------------------

  const tranche = $derived(atelier.piste);
  const ESPACE = ['tranche.pano', 'tranche.largeur', 'tranche.envoi_echo', 'tranche.envoi_reverbe'] as const;
  /** Les volumes des quatre pistes d'une page ; touchée, une bougie est soufflée, ou rallumée. */
  const quatre = (premiere: number): readonly Molette[] =>
    [0, 1, 2, 3].map((i) => {
      const piste = atelier.places[premiere + i];
      return piste === undefined ? null : reglerEtToucher(volume(piste), () => couper(piste));
    });
  /** Le carton de la scène qu'on entend. */
  const carton = $derived.by((): Page | null => {
    const p = atelier.projet;
    const { scene } = live.moment;
    const ecran = cartonDe(p, scene, 0);
    const nom = (nomsDesScenes(p)[scene] ?? '').slice(0, 9);
    return ecran === null
      ? null
      : { ecran, molette: -1, tranche, cle: `carton:${scene}`, etat: () => ({ v: [0, 0, 0, 0], nom }) };
  });
  const page = (q: Quoi): Page | null => {
    const p = atelier.essai ?? atelier.projet;
    switch (q) {
      case 'carton':
        return carton;
      case 'phare':
        return pageDe(p, { tranche, rang: 0, id: 'tranche.pano' });
      case 'bougies':
        return pageDesBougies(etabli.quelDe('bougies') === 1 ? 4 : 0, -1);
      case 'metronome':
        return pageDe(p, auMorceau('morceau.tempo'));
      default:
        return null;
    }
  };
  const molettes = (q: Quoi): readonly Molette[] => {
    switch (q) {
      case 'phare':
        return ESPACE.map((id) => ({ tranche, rang: 0, id }));
      case 'bougies':
        return quatre(etabli.quelDe('bougies') === 1 ? 4 : 0);
      case 'metronome':
        return TEMPS;
      default:
        return [];
    }
  };
  const pose = $derived<Pose>({ largeur, hauteur: largeur / 2, ou: 'etagere', quel: 0 });
</script>

{#each liste as q (q)}
  {const k = $derived(serrage(q))}
  <div class="tuile" data-etagere={q}>
    <div class="legende" role={q === 'bougies' ? 'tablist' : undefined} style:height="{t.legende}px">
      {#if q === 'bougies'}
        {#each noms(q) as n, i (n)}
          {const la = $derived(i === etabli.quelDe('bougies'))}
          <button
            type="button"
            role="tab"
            aria-selected={la}
            aria-label={n}
            onclick={() => etabli.regler('bougies', i)}
          >
            <Mot texte={n} k={2.4 * t.z * k} gris={la ? 15 : 7} />
          </button>
        {/each}
      {:else}
        <span class="nom"><Mot texte={noms(q)[0] ?? ''} k={2.4 * t.z * k} gris={8} /></span>
      {/if}
      {#if actes(q).length > 0}
        <span class="vide"></span>
        {#each actes(q) as a (a.mot)}
          <button type="button" aria-label={a.dire ?? a.mot} aria-pressed={a.allume === true} onclick={a.faire}>
            <Mot texte={a.mot} k={2.1 * t.z * k} gris={a.allume === true ? 15 : 10} cadre />
          </button>
        {/each}
      {/if}
    </div>
    <div class="ecran" style:width="{largeur}px" style:height="{largeur / 2}px">
      {#if q === 'joue'}
        <Joue {pose} dire={T.tako} />
      {:else if q === 'air'}
        <Grille {largeur} hauteur={largeur / 2} choisir={() => {}} />
      {:else if q === 'chant'}
        <Parts {pose} mene={false} />
      {:else}
        <Brique id={q} page={page(q)} molettes={molettes(q)} {largeur} ou="etagere" />
      {/if}
    </div>
  </div>
{/each}

<style>
  .tuile {
    display: grid;
    min-width: 0;
  }
  .legende {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 0 4px 6px;
    box-sizing: border-box;
    min-width: 0;
  }
  .vide {
    flex: 1;
  }
  button {
    display: grid;
    place-items: center;
    height: 30px;
  }
  button:hover {
    filter: brightness(1.5);
  }
  .ecran {
    display: grid;
  }
</style>

<!--
  KIT (S425) : les huit verres, un par fût, et elle à la batterie ; au-dessus, huit kits. Toucher un verre choisit son
  fût et le fait entendre ; KIT prend ce seul fût dans un autre kit, un nom de la rangée prend le kit entier.
-->
<script lang="ts" module>
  import { futs } from '../../../../../etat/futs.svelte';
  import { etabli } from '../../../../../etat/etabli.svelte';
  import { atelier } from '../../../../../etat/atelier.svelte';
  import { pageDeQuiJoue, pageDesFuts } from '../../../../../pupitre/pages';
  import { ETABLI_KIT as T } from '../../../../../textes/etabli-kit';
  import type { PageDeSection } from '../../../../plan/pages';

  export const auPlan: readonly PageDeSection[] = [
    {
      nom: T.kit,
      pour: 'kit',
      rang: 0,
      aller: () => etabli.passerA('kit'),
      brique: () => pageDesFuts(atelier.piste, futs.choisi, -1),
    },
  ];
</script>

<script lang="ts">
  import Brique from '../../../../Brique.svelte';
  import { court, largeurPetit } from '../../../../lettres';
  import Lieu from '../../../../Lieu.svelte';
  import { mesure } from '../../../../mesure.svelte';
  import Mot from '../../../../Mot.svelte';
  import type { Place } from '../../../../places';
  import type { Fil } from '../../etapes';
  import { auFut, frapper, kitDeLaPiste, kitsDeLaRangee, LE_FUT, LE_SON, prendreLeKit, tinter } from './gestes.svelte';
  import { verreSous } from './lois';

  const fil: Fil = $props();

  const PLACES: readonly Place[] = [
    { ecrans: [{ id: 'verres', noms: [T.kit] }] },
    { ecrans: [{ id: 'joue', noms: [T.tako] }] },
  ];
  tinter();

  const verres = $derived(pageDesFuts(atelier.piste, futs.choisi, -1));
  const elle = $derived(pageDeQuiJoue(atelier.piste, 'joue-batterie', () => atelier.joue));
  const molettes = $derived([LE_FUT, LE_SON, auFut('fut_couleur.volume'), auFut('fut_couleur.pano')]);

  const kits = $derived(kitsDeLaRangee());
  const ici = $derived(kitDeLaPiste());
  // « familles » : debout et à l'étroit, la rangée des kits peut prendre deux lignes, comme celle des familles de PICK.
  const t = $derived(mesure.pour({ etapes: 5, familles: true }));
  /** Les huit noms tiennent sur la ligne, ou sur les deux, à la taille des noms d'écrans si elle suffit. */
  const k = $derived.by(() => {
    const points = kits.reduce((a, l) => a + largeurPetit(court(l.nom)) + 2, 0);
    const lignes = t.deuxLignes ? 2 : 1;
    const place = lignes * (t.largeur - 24) - 22 * (kits.length - lignes);
    return Math.min(2.4 * t.z, Math.max(1.35, place / Math.max(points, 1)));
  });

  function verre(x: number, y: number): boolean {
    const f = verreSous(x, y);
    if (f === null) return false;
    frapper(f);
    return true;
  }
</script>

<Lieu page="kit:kit" places={PLACES} familles {...fil}>
  {#snippet rangee()}
    {#each kits as l (l.entree.son.id)}
      {const la = $derived(l.entree.son.id === ici)}
      <button
        type="button"
        class="kit"
        role="tab"
        aria-selected={la}
        aria-label={T.prendre(l.nom)}
        data-kit={l.entree.son.id}
        onclick={() => void prendreLeKit(l.entree)}
      >
        <Mot texte={court(l.nom)} {k} gris={la ? 15 : 7} />
      </button>
    {/each}
  {/snippet}
  {#snippet ecran(e, pose)}
    {#if e.id === 'verres'}
      <Brique id="verres" page={verres} {molettes} largeur={pose.largeur} ou={pose.ou} toucher={verre} />
    {:else}
      <Brique id="joue" page={elle} largeur={pose.largeur} ou={pose.ou} />
    {/if}
  {/snippet}
</Lieu>

<style>
  /* La rangée est du socle, ses boutons d'ici : la même place que les noms d'écrans, sous une souris et sous un doigt. */
  .kit {
    flex: none;
    display: grid;
    place-items: center;
    height: 30px;
  }
  @media (pointer: coarse) {
    .kit {
      min-width: 44px;
      height: 44px;
      margin: -7px -6px;
      padding: 0 6px;
    }
  }
  @media (max-height: 519px) and (orientation: landscape) {
    .kit {
      min-width: 44px;
      height: 44px;
      margin: -2px -6px;
      padding: 0 6px;
    }
  }
</style>

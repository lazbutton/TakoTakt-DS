<!-- PICK (S420) : la carte du ciel, une constellation par famille, une étoile par son, et elle, qui joue celui qu'on touche.
     Au-dessus, les neuf familles et ALL NAMES : tous les sons d'une famille par leur nom, à la place des écrans. -->
<script lang="ts" module>
  import { atelier } from '../../../../../etat/atelier.svelte';
  import { etabli } from '../../../../../etat/etabli.svelte';
  import { pageDuCiel } from '../../../../../pupitre/pages';
  import { ETABLI_PICK as T, ETAPES_DU_SON } from '../../../../../textes/etabli-sound';
  import type { PageDeSection } from '../../../../plan/pages';
  import { auCiel } from '../../ciel';

  export const auPlan: readonly PageDeSection[] = [
    {
      nom: ETAPES_DU_SON.pick,
      pour: 'inst',
      rang: 0,
      aller: () => etabli.passerA('pick'),
      brique: () => pageDuCiel(atelier.piste, (p) => auCiel(p, atelier.piste)),
    },
  ];
</script>

<script lang="ts">
  import type { Adresse } from '../../../../../../modele';
  import Brique from '../../../../Brique.svelte';
  import Lieu from '../../../../Lieu.svelte';
  import { mesure } from '../../../../mesure.svelte';
  import Mot from '../../../../Mot.svelte';
  import type { Place } from '../../../../places';
  import type { Fil } from '../../etapes';
  import Joue from '../../Joue.svelte';
  import { FAMILLE, prendreLaFamille, SON, toucherLeCiel, VERSION } from './choisir';
  import Noms from './Noms.svelte';

  const fil: Fil = $props();

  const PLACES: readonly Place[] = [
    { ecrans: [{ id: 'ciel', noms: [ETAPES_DU_SON.pick] }] },
    { ecrans: [{ id: 'joue', noms: [T.elle] }] },
  ];
  const tranche = $derived(atelier.piste);
  const page = $derived(pageDuCiel(tranche, (p) => auCiel(p, tranche)));
  const volume = $derived<Adresse>({ tranche, rang: 0, id: 'tranche.volume' });

  const t = $derived(mesure.pour({ etapes: fil.etapes, familles: true }));
  const court = $derived(t.facon === 'court');
  const ici = $derived(auCiel(atelier.essai ?? atelier.projet, tranche).famille);
  const noms = $derived(etabli.choix === 'sons');

  // Les familles et ALL NAMES sur une ligne : leur écart, leurs pixels par point (rangee() de la maquette).
  const borne = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
  const ecart = $derived(borne(t.largeur * 0.016, 8, 34));
  const k = $derived(
    court
      ? borne((t.largeur - 104 - 10 * ecart) / 216, 1.35, 2.1)
      : borne((t.largeur - 110 * t.z - 10 * ecart) / 212, 1.6, 2.4 * t.z),
  );
</script>

{#snippet rangee()}
  <div class={['familles', { court, deux: t.deuxLignes, etroit: t.etroit }]} style:column-gap="{ecart}px">
    <div class="neuf" role="tablist" aria-label={T.dire.familles} style:column-gap="{ecart}px">
      {#each T.familles as nom, f (nom)}
        <button type="button" role="tab" aria-selected={f === ici} aria-label={nom} onclick={() => prendreLaFamille(f)}>
          <Mot texte={nom} {k} gris={f === ici ? 15 : 7} />
        </button>
      {/each}
    </div>
    <button type="button" aria-label={noms ? T.fermer : T.tous} onclick={() => etabli.ouvrir('sons')}>
      <Mot texte={noms ? T.fermer : T.tous} k={court ? 1.6 : 2.1 * t.z} gris={10} cadre />
    </button>
  </div>
{/snippet}

{#snippet lesNoms({ largeur, hauteur }: { largeur: number; hauteur: number })}
  <Noms {largeur} hauteur={court ? hauteur + t.entre + t.bande.h : hauteur} famille={ici} />
{/snippet}

<Lieu
  page="inst:pick"
  places={PLACES}
  {rangee}
  familles
  feuille={noms ? { titre: T.tous, contenu: lesNoms, sansBande: true } : null}
  {...fil}
>
  {#snippet ecran(e, pose)}
    {#if e.id === 'ciel'}
      <Brique
        id="ciel"
        {page}
        molettes={[FAMILLE, SON, VERSION, volume]}
        largeur={pose.largeur}
        ou={pose.ou}
        dire={ETAPES_DU_SON.pick}
        toucher={toucherLeCiel}
      />
    {:else}
      <Joue {pose} dire={T.elle} />
    {/if}
  {/snippet}
</Lieu>

<style>
  .familles {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .neuf {
    display: flex;
    align-items: center;
  }
  /* Debout ou à l'étroit, la ligne peut en prendre deux : ALL NAMES passe dessous ; en fenêtre réduite, les familles
     aussi se replient. */
  .deux,
  .etroit {
    flex-wrap: wrap;
    row-gap: 4px;
  }
  .etroit .neuf {
    flex-wrap: wrap;
    justify-content: center;
  }
  button {
    flex: none;
    height: 30px;
    display: grid;
    place-items: center;
  }
  button:hover {
    filter: brightness(1.5);
  }
  /* Sous un doigt, 44 points, sans rien déplacer. */
  .court button {
    height: 44px;
    min-width: 44px;
    margin: -2px -5px;
    padding: 0 5px;
  }
  @media (pointer: coarse) {
    button {
      height: 44px;
      min-width: 44px;
      margin: -7px -5px;
      padding: 0 5px;
    }
  }
</style>

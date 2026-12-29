<!-- La feuille de NEW (S442), planche SongNew : les cinq départs, chacun avec son tempo ; dessous, un fichier d'ailleurs,
     et ce qu'on fait du disque qu'on avait devant soi : le doubler, l'envoyer, le retirer après une question. -->
<script lang="ts">
  import { onMount } from 'svelte';

  import { ETABLI_SONG as T } from '../../../textes/etabli-song';
  import { mesure } from '../../mesure.svelte';
  import Mot from '../../Mot.svelte';
  import { DEPARTS, etagere } from './etagere.svelte';

  interface Props {
    largeur: number;
    hauteur: number;
  }
  const { largeur, hauteur }: Props = $props();

  // Le dossier partagé a pu s'en aller, ou revenir, depuis qu'on est sur SONG.
  onMount(() => void etagere.relire());

  const t = $derived(mesure.pour());
  const court = $derived(t.facon === 'court');
  const k = $derived(court ? 1.7 : 2.3 * t.z);
  const kDesActes = $derived(court ? 1.6 : 2.1 * t.z);
  const nom = $derived(etagere.ici.nom);
  /** On a touché REMOVE : la question est posée, pour ce disque-là. */
  let question = $state.raw<string | null>(null);
  const demande = $derived(question === nom);
  /** On a touché le dossier partagé, déjà choisi : en change-t-on, y renonce-t-on ? */
  let laisser = $state(false);
  const commun = $derived(etagere.commun);
  const partage = $derived(etagere.ici.partage);
  const doubles = $derived([
    { mot: T.doubler, dire: T.dire.doubler(nom), faire: () => void etagere.doubler() },
    { mot: T.envoyer, dire: T.dire.envoyer(nom), faire: () => void etagere.envoyer() },
    { mot: T.retirer, dire: T.dire.retirer(nom), faire: () => void (question = nom) },
  ]);
  async function retirer(): Promise<void> {
    question = null;
    await etagere.retirer();
  }
</script>

{#snippet acte(mot: string, dire: string, faire: () => void, vif = false)}
  <button type="button" class="acte" aria-label={dire} onclick={faire}>
    <Mot texte={mot} k={kDesActes} gris={vif ? 15 : 12} cadre />
  </button>
{/snippet}

<div class="feuille" style:width="{largeur}px" style:height="{hauteur}px">
  <div class="departs" role="group" aria-label={T.dire.departs}>
    {#each DEPARTS as d (d.nom)}
      <button
        type="button"
        class="depart"
        aria-label={T.dire.depart(d.nom, d.tempo)}
        data-depart={d.style?.id ?? 'empty'}
        onclick={() => void etagere.commencer(d.style)}
      >
        <Mot texte={d.nom} r={court ? 2 : 3} {k} gris={14} />
        <Mot texte={String(d.tempo)} k={court ? 1.6 : 2.2 * t.z} gris={7} />
      </button>
    {/each}
  </div>
  <div class="actes">
    {#if etagere.pont() === null}
      {@render acte(T.fichier, T.dire.fichier, () => void etagere.importer())}
    {:else if laisser && commun !== null}
      {const dit = $derived(commun.perdu ? T.perdu(commun.nom) : T.laisser(commun.nom))}
      <span class="nom"><Mot texte={dit} r={2} k={court ? 1.6 : 2.2 * t.z} /></span>
      {@render acte(T.laisserAutre, T.dire.partageAutre, () => ((laisser = false), void etagere.partager()), true)}
      {@render acte(
        T.laisserOui,
        T.dire.partageNon(commun.nom),
        () => ((laisser = false), void etagere.nePlusPartager()),
        true,
      )}
      {@render acte(T.non, T.dire.partageOui, () => (laisser = false))}
    {:else if demande}
      <span class="nom">
        <Mot texte={partage ? T.questionPartout(nom) : T.question(nom)} r={2} k={court ? 1.6 : 2.2 * t.z} />
      </span>
      {@render acte(T.oui, T.dire.retirerOui(nom), () => void retirer(), true)}
      {@render acte(T.non, T.dire.retirerNon, () => (question = null))}
    {:else}
      {@render acte(T.fichier, T.dire.fichier, () => void etagere.importer())}
      {#if commun === null}
        {@render acte(T.partager, T.dire.partager, () => void etagere.partager())}
      {:else}
        {const dit = $derived(commun.perdu ? T.perdu(commun.nom) : commun.nom)}
        {const dire = $derived(commun.perdu ? T.dire.partagePerdu(commun.nom) : T.dire.partage(commun.nom))}
        {@render acte(dit, dire, () => (laisser = true), true)}
      {/if}
      <span class="vide"></span>
      <span class="nom"><Mot texte={nom} r={2} k={court ? 1.6 : 2.2 * t.z} gris={10} /></span>
      {#each doubles as a (a.mot)}{@render acte(a.mot, a.dire, a.faire)}{/each}
    {/if}
  </div>
</div>

<style>
  .feuille {
    display: flex;
    flex-direction: column;
    justify-content: space-evenly;
    box-sizing: border-box;
    padding: 0 12px;
    overflow: hidden;
  }
  .departs {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
  }
  .depart {
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 8px;
    min-height: 72px;
  }
  .actes {
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 44px;
  }
  .acte {
    flex: none;
    display: grid;
    place-items: center;
    min-width: 44px;
    height: 44px;
  }
  .nom {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
  }
  .vide {
    flex: 1;
  }
  button:hover {
    filter: brightness(1.5);
  }
</style>

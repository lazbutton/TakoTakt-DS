<script lang="ts">
  // La grille des sons : quatre tuiles par rangée (la forme, le nom, deux mots, « DS »). La tuile tenue est entourée,
  // celle qu'on entend le dit. Un clic fait entendre ; un double clic choisit. Avec « etat » (la petite feuille), un son
  // gardé porte une étoile, un son jeté une croix et s'efface.
  import { tick, untrack } from 'svelte';

  import type { Entree, Trie } from '../../ecrans/sonotheque/catalogue';
  import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
  import { Icone, Puce } from '../../composants/grille';
  import { SIMPLE_SONS as TRI } from '../../textes/simple-sons';
  import { SONS_FEUILLE as T } from '../../textes/sons-feuille';
  import Forme from './Forme.svelte';
  import { colonnes } from './formes';

  interface Props {
    liste: readonly Entree[];
    /** La tuile tenue, et celle qu'on entend : des identifiants de ligne. */
    tenue: string | null;
    ecoutee: string | null;
    /** La tuile à garder en vue quand rien n'est tenu. */
    viser: string | null;
    /** Ce qu'on dit quand la liste est vide. */
    vide: string;
    ecouter: (e: Entree) => void;
    choisir: (e: Entree) => void;
    /** Ce que le tri dit de chaque son ; sans lui, rien n'est marqué (la feuille en grand). */
    etat?: Trie | undefined;
  }
  let { liste, tenue, ecoutee, viser, vide, ecouter, choisir, etat }: Props = $props();

  let grille = $state<HTMLElement>();

  // La tuile tenue (ou celle du son de la piste, à l'ouverture) vient en vue.
  $effect(() => {
    const id = tenue ?? viser;
    void liste;
    untrack(
      () =>
        void tick().then(() => {
          if (id !== null)
            grille?.querySelector(`[data-son="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' });
        }),
    );
  });
</script>

<div class="tout" bind:this={grille}>
  <div class="grille" role="group" aria-label={T.liste}>
    {#each liste as e (e.son.id)}
      {const ici = $derived(e.son.id === tenue)}
      {const pousse = $derived(sonotheque.estPousse(e))}
      {const juge = $derived(etat?.(e) ?? null)}
      <button
        type="button"
        class={['tuile', { ici, jete: juge === 'jete' }]}
        data-son={e.son.id}
        data-tri={juge ?? undefined}
        aria-label={e.son.nom}
        aria-pressed={ici}
        onclick={(ev) => (ev.detail >= 2 ? choisir(e) : ecouter(e))}
      >
        <span class="tete">
          <span class="dessin"><Forme valeurs={colonnes(e.son.forme)} largeur={74} hauteur={24} /></span>
          <span class="dits">
            {#if juge === 'garde'}
              <span class="garde" role="img" aria-label={TRI.garde}><Icone nom="etoile" taille={13} /></span>
            {:else if juge === 'jete'}
              <span class="dehors" role="img" aria-label={TRI.jete}><Icone nom="croix" taille={12} /></span>
            {/if}
            {#if e.son.id === ecoutee}
              <span class="entend"><Icone nom="son" taille={12} />{T.ecoute}</span>
            {:else if pousse}
              <Puce hauteur={16} corps={9}>{T.pousse}</Puce>
            {:else if e.origine === 'ds'}
              <Puce hauteur={16} corps={9}>{T.ds}</Puce>
            {/if}
          </span>
        </span>
        <span class="dit">
          <span class="nom">{e.son.nom}</span>
          <span class="mots">{e.son.description}</span>
        </span>
      </button>
    {/each}
  </div>
  {#if liste.length === 0}<p>{vide}</p>{/if}
</div>

<style>
  .tout {
    flex: 1;
    min-height: 0;
    overflow-y: scroll;
    /* La marge laisse voir l'anneau des tuiles du bord. À droite, la barre de défilement la prend en plus : les
       tuiles gardent leur largeur, que le Mac la montre toujours ou non. */
    margin: -3px -9px -3px -3px;
    padding: 3px;
  }
  .tout::-webkit-scrollbar {
    width: 6px;
  }
  .tout::-webkit-scrollbar-thumb {
    border-radius: 3px;
    background: var(--creux);
  }
  .grille {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }
  .tuile {
    height: 92px;
    box-sizing: border-box;
    min-width: 0;
    padding: 10px 12px;
    border-radius: 12px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: stretch;
    text-align: left;
    background: var(--panneau);
    content-visibility: auto;
    contain-intrinsic-size: auto 92px;
  }
  .tuile:hover:not(.ici) {
    background: var(--releve);
  }
  .tuile.ici {
    background: color-mix(in srgb, var(--piste) 30%, var(--panneau));
    outline: 2px solid var(--piste);
    outline-offset: 1px;
    content-visibility: visible;
  }
  .tete {
    height: 26px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .dessin {
    display: flex;
    color: color-mix(in srgb, var(--piste) 85%, var(--panneau));
  }
  .ici .dessin {
    color: var(--piste);
  }
  /* L'étiquette change dès que le son s'entend : le clic est à la tuile, sinon il se perd (sons-complet/CarteDesSons). */
  .dits {
    display: flex;
    align-items: center;
    gap: 6px;
    pointer-events: none;
  }
  .garde {
    display: flex;
    color: var(--citron);
  }
  .dehors {
    display: flex;
    color: var(--legende);
  }
  .tuile.jete:not(.ici) {
    opacity: 0.45;
  }
  .entend {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 10px;
    font-weight: 650;
    color: var(--piste);
  }
  .dit {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 0;
  }
  .nom,
  .mots {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .nom {
    font-size: 14px;
    font-weight: 680;
    color: var(--blanc);
  }
  .mots {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  p {
    margin: 24px 4px;
    font-size: 13px;
    color: var(--legende);
  }
</style>

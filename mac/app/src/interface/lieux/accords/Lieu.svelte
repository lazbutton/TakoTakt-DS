<script lang="ts">
  // Les accords : ce que montre Composer quand la progression est choisie (editeur_accord() des maquettes). La palette
  // de la tonalité, celle de son mode parallèle, « Autre accord » pour le reste ; la progression ; la couleur de
  // l'accord choisi. Un clic écoute et pose, Option-clic écoute seulement.
  import { Bouton, Cap, Carte, Icone, Puce, Segments } from '../../composants/grille';
  import { nomDeLAccord } from '../../etat/accords';
  import { atelier } from '../../etat/atelier.svelte';
  import { lieux } from '../../etat/lieux.svelte';
  import { degreDe } from '../../fenetre/gamme';
  import { ACCORDS } from '../../textes/accords';
  import { deplacer, durer, dureeDe, ecouterLeChoisi, progression, retirer } from './actions';
  import Couleur from './Couleur.svelte';
  import { mesuresDe } from './gestes';
  import { estDeLui, estLui, nomDeLaGamme, paletteDe, parallele, plusSombre, type AccordPropose } from './harmonie';
  import Progression from './Progression.svelte';
  import Tous from './Tous.svelte';
  import Tuile from './Tuile.svelte';

  const T = ACCORDS;
  const accords = $derived(progression());
  const rang = $derived(lieux.accord ?? 0);
  const choisi = $derived(accords[rang] ?? {});
  const palette = $derived(paletteDe(atelier.projet, choisi));
  const mesures = $derived(mesuresDe(accords.map(dureeDe), rang));

  /** L'accord choisi n'est dans aucune des deux rangées : « Autre accord » le montre. */
  const ailleurs = $derived(![...palette.tonalite, ...palette.empruntes].some((a) => estLui(a, choisi)));
  const dans = (a: AccordPropose): boolean => accords.some((x) => estDeLui(a, x));
  const nomChoisi = $derived(nomDeLAccord({ ...choisi, 'accord.renversement': 0, 'accord.voicing': 0 }));
  const degreChoisi = $derived(degreDe(palette.gamme.tonique, choisi));

  let tous = $state(false);
</script>

<Carte souple marge="14px 16px 12px">
  <div class="accords">
    <div class="tete">
      <span class="tuile"><Icone nom="clavier" taille={16} epaisseur={1.8} /></span>
      <span class="titre">{T.titre(rang + 1, accords.length)}</span>
      <Puce teintee hauteur={24} corps={12}>{T.mesures(mesures.premiere, mesures.derniere)}</Puce>
      <span class="ressort"></span>
      <span class="dure">{T.dure}</span>
      <Segments
        etiquette={T.duree}
        noms={T.durees.map((d) => d.nom)}
        choisi={T.durees.findIndex((d) => d.temps === dureeDe(choisi))}
        choisir={(k) => durer(rang, T.durees[k]?.temps ?? 4)}
        hauteur={30}
        corps={12}
      />
      <span class="boutons">
        <Bouton icone="lecture" hauteur={30} corps={12} onclick={ecouterLeChoisi}>{T.ecouter}</Bouton>
        <Bouton
          icone="gauche"
          hauteur={30}
          etiquette={T.avancer}
          disabled={rang === 0}
          onclick={() => deplacer(rang, rang - 1)}
        />
        <Bouton
          icone="droite"
          hauteur={30}
          etiquette={T.reculer}
          disabled={rang === accords.length - 1}
          onclick={() => deplacer(rang, rang + 1)}
        />
        <Bouton
          icone="corbeille"
          hauteur={30}
          etiquette={T.retirer}
          disabled={accords.length === 1}
          onclick={() => retirer(rang)}
        />
      </span>
    </div>

    <div class="corps">
      <div class="palette">
        {#if tous}
          <Tous gamme={palette.gamme} {choisi} fermer={() => (tous = false)} />
        {:else}
          <div class="legende">
            <Cap>{T.palette.dans(nomDeLaGamme(palette.gamme))}</Cap><span>{T.palette.dansQuoi}</span>
          </div>
          <div class="rangee">
            {#each palette.tonalite as a (a.fondamentale)}
              <Tuile accord={a} tenu={estLui(a, choisi)} dans={dans(a)} />
            {/each}
            <button
              type="button"
              class={['autre', { tenu: ailleurs }]}
              aria-label={ailleurs ? T.palette.autreChoisi(nomChoisi, degreChoisi) : T.palette.autre}
              onclick={() => (tous = true)}
            >
              {#if ailleurs}
                <span class="degre">{degreChoisi}</span><span class="nom">{nomChoisi}</span>
              {:else}
                <Icone nom="plus" taille={16} />
              {/if}
              <span>{T.palette.autre}</span>
            </button>
          </div>
          <div class="legende suite">
            <Cap>{T.palette.empruntes(nomDeLaGamme(parallele(palette.gamme)))}</Cap>
            <span>{plusSombre(palette.gamme) ? T.palette.sombres : T.palette.clairs}</span>
          </div>
          <div class="rangee">
            {#each palette.empruntes as a (a.fondamentale)}
              <Tuile accord={a} tenu={estLui(a, choisi)} dans={dans(a)} />
            {/each}
          </div>
        {/if}
        <div class="legende suite large">
          <Cap>{T.progression.titre}</Cap><span>{T.progression.quoi}</span>
        </div>
        <Progression {accords} choisi={rang} />
      </div>
      <Couleur gamme={palette.gamme} {choisi} />
    </div>
  </div>
</Carte>

<style>
  .accords {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 10px;
    container-type: inline-size;
  }
  .tete {
    display: flex;
    align-items: center;
    gap: 12px;
    height: 34px;
    flex: none;
    white-space: nowrap;
  }
  .tuile {
    width: 30px;
    height: 30px;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 9px;
    background: var(--piste);
    color: var(--encre);
  }
  .titre {
    font-size: 19px;
    font-weight: 720;
    letter-spacing: -0.01em;
    color: var(--blanc);
  }
  .ressort {
    flex: 1;
  }
  .dure {
    margin-right: -4px;
    font-size: 12px;
    font-weight: 560;
    color: var(--legende);
  }
  .boutons {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .corps {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: flex-start;
    gap: 16px;
  }
  .palette {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-left: 22px;
  }
  .legende {
    display: flex;
    align-items: center;
    gap: 8px;
    white-space: nowrap;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .suite {
    margin-top: 14px;
  }
  .large {
    gap: 10px;
  }
  /* Les huit colonnes des deux rangées : sept accords, et « Autre accord ». */
  .rangee {
    display: grid;
    grid-template-columns: repeat(8, minmax(0, 118px));
    gap: 8px;
    height: 84px;
  }
  .autre {
    min-width: 0;
    height: 84px;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 4px;
    padding: 0 var(--bords, 13px);
    border-radius: 12px;
    box-shadow: inset 0 0 0 1.5px var(--bord);
    white-space: nowrap;
    font-size: 12px;
    font-weight: 620;
    color: var(--second);
  }
  .autre:hover {
    background: var(--panneau);
  }
  .autre.tenu {
    gap: 3px;
    background: var(--piste);
    box-shadow: none;
    outline: 2px solid var(--blanc);
    outline-offset: 2px;
    font-size: 11px;
    color: var(--encre);
  }
  .degre {
    font-size: 12px;
    font-weight: 700;
  }
  .nom {
    font-size: var(--corps_nom, 19px);
    font-weight: 740;
    letter-spacing: -0.01em;
    line-height: 22px;
  }
  /* Une fenêtre étroite : les huit tuiles se partagent la place, leurs textes se tassent. */
  @container (max-width: 1320px) {
    .palette {
      --bords: 9px;
      --corps_nom: 16px;
      --corps_notes: 10px;
      padding-left: 6px;
    }
  }
</style>

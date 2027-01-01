<script lang="ts">
  // « Autre accord » : les douze fondamentales, puis les trente et une qualités sur celle qu'on regarde. À la place de
  // la palette, dans la même hauteur : la progression ne bouge pas. Les mêmes gestes : un clic écoute et pose.
  import { reglage } from '../../../../../gen/registre';
  import { valeurParmi, type Reglages } from '../../../../../modele';
  import { Bouton, Cap } from '../../../../composants/grille';
  import type { Gamme } from '../../../../ecrans/morceau/gamme';
  import { ACCORDS } from '../../../../textes/accords';
  import { poser } from './actions';
  import { dansLaGamme, estLui, FONDAMENTALES, proposer, TOUTES_LES_QUALITES } from './harmonie';

  let { gamme, choisi, fermer }: { gamme: Gamme; choisi: Reglages; fermer: () => void } = $props();

  const T = ACCORDS.tous;
  /** La fondamentale qu'on regarde : celle de l'accord choisi, jusqu'à ce qu'on en prenne une autre. */
  let fondamentale = $derived(valeurParmi(choisi, reglage('accord.fondamentale')));
  const rangees = $derived(
    TOUTES_LES_QUALITES.map((rangee) => rangee.map((q) => proposer(gamme.tonique, fondamentale, q))),
  );
</script>

<div class="tous" role="group" aria-label={T.titre}>
  <div class="tete">
    <Cap>{T.titre}</Cap><span class="quoi">{T.quoi}</span>
    <span class="ressort"></span>
    <Bouton icone="gauche" hauteur={24} corps={11} onclick={fermer}>{T.retour}</Bouton>
  </div>
  <div class="rangee" role="group" aria-label={T.fondamentale}>
    {#each FONDAMENTALES as nom, f (nom)}
      <button
        type="button"
        class={[
          'fondamentale',
          { tenu: f === fondamentale, clair: gamme.demiTons.includes((f - gamme.tonique + 12) % 12) },
        ]}
        aria-pressed={f === fondamentale}
        onclick={() => (fondamentale = f)}
      >
        {nom}
      </button>
    {/each}
  </div>
  {#each rangees as rangee, r (r)}
    <div class={['rangee', { serree: rangee.length > 7 }]}>
      {#each rangee as a (a.qualite)}
        {const tenu = $derived(estLui(a, choisi))}
        <button
          type="button"
          class={['accord', { tenu, clair: dansLaGamme(gamme, a.fondamentale, a.qualite) }]}
          aria-label={ACCORDS.palette.tuile(a.nom, a.degre, a.notes)}
          aria-pressed={tenu}
          onclick={(e) => poser(a, e.altKey)}
        >
          <span class="nom">{a.nom}</span><span class="notes">{a.notes}</span>
        </button>
      {/each}
    </div>
  {/each}
</div>

<style>
  .tous {
    height: 234px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .tete {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 24px;
  }
  .quoi {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
    white-space: nowrap;
  }
  .ressort {
    flex: 1;
  }
  .rangee {
    display: flex;
    gap: 8px;
  }
  .rangee button {
    flex: 1 1 0;
    min-width: 0;
    border-radius: 9px;
    background: var(--panneau);
    color: var(--discret);
    white-space: nowrap;
  }
  .rangee button:hover {
    background: var(--releve);
  }
  .fondamentale {
    height: 32px;
    font-size: 14px;
    font-weight: 680;
  }
  .accord {
    height: 40px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 1px;
    padding: 0 11px;
  }
  .nom {
    font-size: 15px;
    font-weight: 720;
  }
  .notes {
    font-size: 10px;
    font-weight: 550;
    color: var(--discret);
  }
  /* La rangée des grands : dix de front, en plus petit. */
  .rangee.serree {
    gap: 4px;
  }
  .serree .accord {
    padding: 0 3px;
  }
  .serree .nom {
    font-size: 12px;
  }
  .serree .notes {
    font-size: 8.5px;
  }
  .rangee .clair {
    color: var(--blanc);
  }
  .clair .notes {
    color: var(--legende);
  }
  .rangee .tenu,
  .rangee .tenu:hover {
    background: var(--piste);
    color: var(--encre);
  }
  .tenu .notes {
    color: var(--encre);
  }
  .rangee .fondamentale.tenu {
    background: color-mix(in srgb, var(--piste) 34%, var(--panneau));
    color: var(--blanc);
  }
  .accord.tenu,
  .accord.tenu:focus-visible {
    outline: 2px solid var(--blanc);
    outline-offset: 1px;
  }
</style>

<script lang="ts">
  // La tête d'une page : son titre, une phrase, et la piste choisie (tete_planche() et piste_dite() des maquettes).
  import { Voyant } from '../../../composants/grille';
  import type { PisteMontree } from '../../../../modele/manettes/compo';
  import { COMPO_MANETTES } from '../../../textes/compo-manettes-pages';

  let { titre, sous, piste }: { titre: string; sous: string; piste: PisteMontree | null } = $props();
</script>

<header>
  <div>
    <h2>{titre}</h2>
    <p>{sous}</p>
  </div>
  {#if piste}
    <div class="choisie" data-choisie>
      <span>{COMPO_MANETTES.choisie}</span>
      <Voyant teinte={piste.teinte} taille={10} />
      <strong>{piste.nom}</strong>
      <span class="son">{piste.son}</span>
    </div>
  {/if}
</header>

<style>
  header {
    display: flex;
    flex: none;
    align-items: flex-end;
    gap: 24px;
  }
  header > div:first-child {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  h2 {
    margin: 0;
    color: var(--blanc);
    font-size: 32px;
    font-weight: 760;
    letter-spacing: -0.025em;
    line-height: 38px;
    white-space: nowrap;
  }
  p {
    margin: 0;
    color: var(--legende);
    font-size: 15px;
    font-weight: 500;
    white-space: nowrap;
  }
  .choisie {
    display: flex;
    min-width: 0;
    height: 40px;
    align-items: center;
    gap: 9px;
    margin-left: auto;
    padding: 0 14px 0 12px;
    border-radius: 12px;
    background: var(--panneau);
    color: var(--legende);
    font-size: 12px;
    font-weight: 560;
    white-space: nowrap;
  }
  strong {
    overflow: hidden;
    color: var(--blanc);
    font-size: 14px;
    font-weight: 700;
    text-overflow: ellipsis;
  }
  .son {
    overflow: hidden;
    font-size: 13px;
    font-weight: 500;
    text-overflow: ellipsis;
  }
</style>

<script lang="ts">
  // Les plugins d'effet du Mac (S223) : ceux qu'on peut poser, par éditeur, d'où ils viennent, et ceux qui ne se sont pas
  // présentés. « Scan again » regarde tout à nouveau, et rend leur chance à ceux que le moteur avait écartés. On n'en pose
  // aucun d'ici : c'est dans la liste des effets d'une piste (modes/tiroirs/mixage/ListeDePlugins.svelte).
  import { Bouton, Cap } from '../../composants/grille';
  import { atelier } from '../../etat/atelier.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { parEditeur } from '../../etat/plugins';
  import { SIMPLE_PLUGINS } from '../../textes/simple-plugins';

  const T = SIMPLE_PLUGINS.page;
  const L = SIMPLE_PLUGINS.liste;

  // Un moteur neuf n'a pas encore été interrogé.
  $effect(() => {
    if (magasin.pret && atelier.plugins.liste === null) atelier.plugins.chercher();
  });
  const liste = $derived(atelier.plugins.liste);
  const editeurs = $derived(parEditeur(liste?.trouves ?? [], '', SIMPLE_PLUGINS.autres));
  const dit = $derived.by(() => {
    if (!magasin.pret) return T.sansMoteur;
    if (liste === null) return L.demande;
    if (liste.cherche === 1) return L.cherche(liste.faits, liste.total);
    return liste.trouves.length === 0 ? L.aucun : L.combien(liste.trouves.length);
  });
  /** « /Library/…/Untel.vst3 » : « Untel ». */
  const paquet = (chemin: string): string => chemin.slice(chemin.lastIndexOf('/') + 1).replace(/\.vst3$/i, '');
</script>

<section>
  <div class="tete">
    <Cap>{T.titre}</Cap>
    <span class="dit" role="status" data-plugins-trouves>{dit}</span>
    <Bouton
      hauteur={28}
      corps={12}
      title={T.refaireDit}
      data-aide="plugins-refaire"
      disabled={!magasin.pret || atelier.plugins.cherche}
      onclick={() => atelier.plugins.chercher(true)}
    >
      {T.refaire}
    </Bouton>
  </div>
  {#if editeurs.length > 0}
    <dl>
      {#each editeurs as e (e.nom)}
        <dt>{e.nom}</dt>
        <dd>{e.plugins.map((p) => p.nom).join(', ')}</dd>
      {/each}
    </dl>
  {/if}
</section>

{#if liste !== null}
  <section>
    <Cap>{T.dossiers}</Cap>
    <ul data-dossiers>
      {#each liste.dossiers as d (d)}<li>{d}</li>{:else}<li>{T.aucunDossier}</li>{/each}
    </ul>
  </section>
  {#if liste.refuses.length > 0}
    <section>
      <Cap>{T.refuses}</Cap>
      <dl data-refuses>
        {#each liste.refuses as r (r.chemin)}
          <dt title={r.chemin}>{paquet(r.chemin)}</dt>
          <dd>{r.pourquoi}</dd>
        {/each}
      </dl>
    </section>
  {/if}
{/if}

<style>
  section {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 8px;
    padding: 14px 16px;
    border-radius: 14px;
    background: var(--panneau);
  }
  .tete {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .dit {
    flex: 1;
    text-align: right;
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  dl {
    display: grid;
    grid-template-columns: 180px 1fr;
    gap: 8px 14px;
    margin: 0;
    font-size: 13px;
  }
  dt {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 620;
    color: var(--texte);
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
    color: var(--legende);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 13px;
    color: var(--legende);
  }
  li {
    padding: 2px 0;
    overflow-wrap: anywhere;
  }
</style>

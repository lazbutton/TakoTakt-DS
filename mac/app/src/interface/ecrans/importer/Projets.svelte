<script lang="ts">
  // La carte, ou le dossier, et ses projets : un vrai tableau. On regarde une ligne, on en coche
  // plusieurs ; Entrée ou un double clic importe la ligne.
  import { Bouton, Case, Charniere, Ecran, Facade, Tableau, Voyant, type Colonne } from '../../composants';
  import { cleDe, imports } from '../../etat/import.svelte';
  import { jour, tempo, tonalite } from '../../etat/vues';
  import { IMPORTER as T } from '../../textes/importer';
  import type { FichierSds } from '../../../pont/api';
  import CarteR4 from './CarteR4.svelte';
  import { sonsDeLImport } from './sons.svelte';

  const COLONNES: readonly Colonne[] = [
    { cle: 'nom', titre: T.colonnes.nom, largeur: 36 },
    { cle: 'tempo', titre: T.colonnes.tempo, largeur: 17 },
    { cle: 'ton', titre: T.colonnes.ton, largeur: 25 },
    { cle: 'date', titre: T.colonnes.date, largeur: 22 },
  ];
  const carte = $derived(imports.source === 'carte');
  const vu = $derived(imports.vu);
  const n = $derived(imports.fichiers.length);
  const nom = $derived(carte ? (vu === null ? T.pasDeCarte : T.carteDe) : (vu?.nom ?? T.dossier));

  /** Ce que montre une case : le nom du projet vient du projet, celui du fichier en attendant. */
  function contenuDe(f: FichierSds, colonne: string): string {
    const l = imports.lireUn(f);
    if (colonne === 'date') return jour(f.modifie);
    if (l.etat === 'lu')
      return colonne === 'nom' ? l.projet.nom || f.nom : colonne === 'tempo' ? tempo(l.projet) : tonalite(l.projet);
    if (colonne === 'nom') return f.nom;
    return l.etat === 'lecture' ? T.enLecture : colonne === 'ton' ? T.illisible : '';
  }
</script>

<section aria-label={nom}>
  <Ecran hauteur={82}>
    <div class="tete">
      <CarteR4 la={vu !== null} />
      <span class="textes">
        <span class="nom">{nom}</span>
        {#if carte}<span class="chemin">{T.cheminDeLaCarte}</span>{/if}
      </span>
      {#if vu !== null}
        <span class="compte"><Voyant teinte="vert" allume={n > 0} />{T.projets(n)}</span>
      {/if}
    </div>
  </Ecran>
  <Charniere />
  <Facade marge="12px">
    {#if n > 0}
      <div class="liste">
        <Tableau
          etiquette={T.liste}
          colonnes={COLONNES}
          lignes={imports.fichiers}
          cle={cleDe}
          choisie={imports.choisi}
          choisir={(i) => imports.choisir(i)}
          ouvrir={(i) => void sonsDeLImport.importerLe(i)}
          cocher={(i) => imports.cocher(i)}
          hauteur={43}
          retrait={8}
          marge={0}
          force={0.22}
        >
          {#snippet contenu(f, c, ici)}
            {const lu = $derived(imports.lireUn(f).etat)}
            {const coche = $derived(imports.coches.has(cleDe(f)))}
            {#if c.cle === 'nom'}
              <span class={['projet', { discret: !ici && !coche, echec: lu === 'echec' }]}>
                <Case
                  cochee={coche}
                  etiquette={contenuDe(f, 'nom')}
                  changer={() => imports.cocher(imports.fichiers.indexOf(f))}
                />
                <span class="coupe">{contenuDe(f, 'nom')}</span>
              </span>
            {:else}{contenuDe(f, c.cle)}{/if}
          {/snippet}
        </Tableau>
      </div>
    {:else}
      <p>
        {#if vu !== null}{T.aucun}{:else if carte}{imports.cartes === null
            ? ''
            : T.branche}{:else}{T.choisisUnDossier}{/if}
      </p>
    {/if}
    <div class="pied">
      <span class="choisis">{n > 0 ? T.choisis(imports.coches.size) : ''}</span>
      {#if n > 0}
        <Bouton hauteur={32} corps={12} onclick={() => imports.toutCocher()}>
          {imports.tousCoches ? T.rienChoisir : T.toutChoisir}
        </Bouton>
      {/if}
      <Bouton icone="dossier" hauteur={32} corps={12} onclick={() => void imports.choisirDossier()}>
        {imports.dossier === null && n === 0 ? T.choisirUnDossier : T.autreDossier}
      </Bouton>
    </div>
  </Facade>
</section>

<style>
  section {
    width: 412px;
    flex: none;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .tete {
    position: absolute;
    inset: 0;
    padding: 0 16px;
    display: flex;
    align-items: center;
    gap: 14px;
    white-space: nowrap;
  }
  .textes {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .nom {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 16px;
    font-weight: 660;
  }
  .chemin {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .compte {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 13px;
    font-weight: 600;
  }
  .liste {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    scrollbar-width: none;
  }
  /* Les titres restent en vue quand la liste défile. */
  .liste :global(thead th) {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--panneau);
  }
  .projet {
    display: flex;
    align-items: center;
    gap: 9px;
  }
  .coupe {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .discret {
    color: var(--second);
  }
  .echec {
    color: var(--discret);
  }
  p {
    margin: auto;
    padding: 0 24px;
    font-size: 13px;
    font-weight: 500;
    line-height: 19px;
    text-align: center;
    color: var(--legende);
  }
  .pied {
    flex: none;
    padding-top: 12px;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .choisis {
    margin-right: auto;
    font-size: 13px;
    font-weight: 600;
    color: var(--second);
  }
</style>

<script lang="ts">
  // Importer (page_importer() des maquettes) : à gauche la carte et ses projets, au milieu celui qu'on
  // regarde sur sa DS, à droite ce qui en arrive dans l'Atelier. Rien n'est écrit sur la carte.
  import { MediaQuery } from 'svelte/reactivity';

  import { reglage, TRANCHES } from '../../../gen/registre';
  import EntetePage from '../../cadre/EntetePage.svelte';
  import { Bouton, Choix, Icone } from '../../composants';
  import { imports } from '../../etat/import.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { IMPORTER as T } from '../../textes/importer';
  import Arrivees from './Arrivees.svelte';
  import Console from './Console.svelte';
  import Fils from './Fils.svelte';
  import Projets from './Projets.svelte';
  import { sonsDeLImport } from './sons.svelte';

  // La première fois, macOS peut demander l'accès au volume : c'est ici, et pas au lancement.
  $effect(() => void imports.regarderLesCartes());

  const SONS = reglage('importer.sons');

  const lecture = $derived(imports.lecture);
  const fichier = $derived(imports.fichier);
  const projet = $derived(lecture.etat === 'lu' ? lecture.projet : null);
  const nom = $derived(projet?.nom || (fichier?.nom ?? ''));
  const nomDuFichier = $derived(fichier === null ? '' : fichier.chemin.slice(fichier.chemin.lastIndexOf('/') + 1));

  // Les mesures des maquettes : la première ligne à 46, huit lignes de 66 à 8 d'écart ; elles se
  // tassent quand la fenêtre est basse, et les fils suivent.
  const HAUT = 46;
  const ECART = 8;
  const LIGNES = 8;
  const BAS = 46 + 12;
  const CONSOLE = 2 * 212 + 16;
  // Une fenêtre étroite n'a pas la place de la console : le nom et Écouter passent à droite.
  const etroite = new MediaQuery('max-width: 1439px');
  const EN_PLUS = 65;
  let hauteur = $state(780);
  const ligne = $derived(
    Math.max(
      44,
      Math.min(
        66,
        Math.floor((hauteur - HAUT - (etroite.current ? EN_PLUS : 0) - BAS - (LIGNES - 1) * ECART) / LIGNES),
      ),
    ),
  );
  const TEINTES = ['rose', ...TRANCHES.slice(0, 5).map((t) => t.teinte), 'second', 'second'];
</script>

{#snippet leProjet()}
  <div class="projet">
    <span class="textes"><span class="nom">{nom}</span><span class="fichier">{nomDuFichier}</span></span>
    <Bouton
      icone={imports.enEcoute ? 'arret' : 'lecture'}
      hauteur={40}
      disabled={projet === null || !magasin.pret}
      onclick={() => imports.basculerEcoute()}
    >
      {imports.enEcoute ? T.arreter : T.ecouter}
    </Bouton>
  </div>
{/snippet}

<EntetePage titre={T.titre}>
  <Choix
    noms={[T.carte, T.dossier]}
    choisi={imports.source === 'carte' ? 0 : 1}
    choisir={(i) => void imports.choisirSource(i === 0 ? 'carte' : 'dossier')}
    etiquette={T.source}
    hauteur={32}
  />
</EntetePage>

<div class="importer" bind:clientHeight={hauteur}>
  <Projets />
  {#if fichier !== null}
    {#if !etroite.current}
      <section class="milieu" aria-label={T.surLaDs}>
        <Console {nom} />
        {@render leProjet()}
      </section>
      <div class="fosse">
        {#if projet !== null}
          <Fils teintes={TEINTES} largeur={62} depart={HAUT + CONSOLE / 2} haut={HAUT} {ligne} ecart={ECART} />
        {/if}
      </div>
    {/if}
    <section class={['droite', { etroite: etroite.current }]} aria-label={T.repris}>
      {#if etroite.current}{@render leProjet()}{/if}
      <div class="sons">
        <span>{T.arrivent}</span>
        <Choix
          noms={SONS.choix}
          choisi={sonsDeLImport.choix}
          choisir={(i) => sonsDeLImport.choisir(i)}
          etiquette={SONS.nomLong}
          hauteur={32}
        />
      </div>
      {#if projet !== null}
        <Arrivees {projet} hauteur={ligne} />
      {:else if lecture.etat === 'echec'}
        <p>{lecture.pourquoi}</p>
      {/if}
      <div class="pied">
        <span class="intacte">
          <Icone nom="cadenas" taille={14} />{imports.source === 'carte' ? T.intacte : T.dossierIntact}
        </span>
        <Bouton
          icone="garder"
          plein
          hauteur={46}
          corps={14}
          marge={18}
          disabled={imports.cibles.length === 0}
          onclick={() => void sonsDeLImport.importer()}
        >
          {T.importer(imports.cibles.length)}
        </Bouton>
      </div>
    </section>
  {/if}
</div>

<style>
  .importer {
    flex: 1;
    min-height: 0;
    display: flex;
  }
  .milieu {
    width: 328px;
    flex: none;
    margin-left: 14px;
    padding-top: 46px;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
  }
  .projet {
    margin-top: 30px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .textes {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
    white-space: nowrap;
  }
  .nom {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 26px;
    line-height: 30px;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: var(--blanc);
  }
  .fichier {
    font-size: 13px;
    font-weight: 500;
    color: var(--legende);
  }
  .fosse {
    width: 62px;
    flex: none;
  }
  .droite {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .sons {
    height: 34px;
    flex: none;
    margin-bottom: 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    font-weight: 550;
    color: var(--second);
  }
  p {
    margin: 24px 0;
    font-size: 13px;
    font-weight: 500;
    color: var(--legende);
  }
  .pied {
    height: 46px;
    flex: none;
    margin-top: auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }
  .intacte {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
    color: var(--legende);
  }
  .etroite {
    margin-left: 14px;
  }
  .etroite .projet {
    margin: 0 0 12px;
  }
</style>

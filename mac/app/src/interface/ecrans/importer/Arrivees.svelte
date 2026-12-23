<script lang="ts">
  // Ce qui arrive dans l'Atelier, une ligne par chose reprise, au bout de son fil : la progression, les
  // pistes, le set, l'écho.
  import { NOMBRES, reglage, TRANCHES } from '../../../gen/registre';
  import { auMorceau, BATTERIE, valeurDe, valeurParmi, type Projet } from '../../../modele';
  import Motif from '../../cadre/Motif.svelte';
  import { Diodes, enTeinte, Facade } from '../../composants';
  import { progression } from '../../etat/accords';
  import { echoDs, miniature, modelesDesFuts, nomDePiste, nomDuSon, tonalite } from '../../etat/vues';
  import { IMPORTER as T } from '../../textes/importer';
  import { SONOTHEQUE } from '../../textes/sonotheque';
  import { sonsDeLImport } from './sons.svelte';

  let { projet, hauteur }: { projet: Projet; hauteur: number } = $props();

  const accords = $derived(progression(projet));
  const scenes = $derived(projet.morceau.scenes.slice(0, valeurDe(projet, auMorceau('morceau.nb_scenes'))));
  const echo = $derived(echoDs(projet));
  const PISTES = Array.from({ length: NOMBRES.pistes }, (_, t) => t);
</script>

{#snippet ligne(titre: string, detail: string, dessin: import('svelte').Snippet, teinte?: string)}
  <li style={enTeinte(teinte)} style:height="{hauteur}px">
    <Facade seule rayon={10} marge="0 14px 0 16px">
      <span class="ligne">
        <span class="textes"><span class="titre">{titre}</span><span class="detail">{detail}</span></span>
        <span class="dessin">{@render dessin()}</span>
      </span>
    </Facade>
  </li>
{/snippet}

{#snippet ruban()}
  <span class="large">
    {#each accords as a, i (i)}<span class="accord" style:flex-grow={a.duree}>
        {accords.length > 5 ? '' : a.nom}
      </span>{/each}
  </span>
{/snippet}
{#snippet set()}
  <span class="large">
    {#each scenes as s, i (i)}
      <span class="scene" style:flex-grow={valeurParmi(s.reglages, reglage('scene.cycle'))}></span>
    {/each}
  </span>
{/snippet}
{#snippet diodes()}
  <Diodes
    nombre={16}
    teintes={Array.from({ length: echo?.temps ?? 0 }, () => 'second')}
    largeur={10}
    hauteur={10}
    ecart={3.4}
    eteinte="creux"
  />
{/snippet}

<ul>
  {@render ligne(T.progression, tonalite(projet), ruban, 'rose')}
  {#each PISTES as t (t)}
    {#snippet motif()}<Motif motif={miniature(projet.pistes[t], null)} grand />{/snippet}
    {@render ligne(
      nomDePiste(t),
      t === BATTERIE
        ? modelesDesFuts(projet).join(', ')
        : sonsDeLImport.seraPousse(projet, t)
          ? SONOTHEQUE.ecoute.pousse(nomDuSon(projet, t))
          : nomDuSon(projet, t),
      motif,
      TRANCHES[t]?.teinte,
    )}
  {/each}
  {@render ligne(T.set, T.scenes(scenes.length), set)}
  {@render ligne(T.echo, echo === null ? '' : T.echoDe(echo.temps, echo.retour), diodes)}
</ul>

<style>
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  li {
    flex: none;
    display: flex;
  }
  .ligne {
    height: 100%;
    display: flex;
    align-items: center;
    gap: 12px;
    white-space: nowrap;
  }
  .textes {
    width: 118px;
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .titre {
    font-size: 14px;
    font-weight: 630;
  }
  .detail {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .dessin {
    flex: 1;
    min-width: 0;
    display: flex;
    justify-content: flex-end;
  }
  .large {
    width: 212px;
    display: flex;
    gap: 3px;
  }
  .accord {
    flex: 1 1 0;
    min-width: 0;
    height: 26px;
    box-sizing: border-box;
    padding: 0 8px;
    border-radius: 6px;
    line-height: 26px;
    overflow: hidden;
    font-size: 13px;
    font-weight: 660;
    background: color-mix(in srgb, var(--piste) 34%, var(--panneau));
  }
  .scene {
    flex: 1 1 0;
    height: 22px;
    border-radius: 5px;
    background: var(--creux);
  }
</style>

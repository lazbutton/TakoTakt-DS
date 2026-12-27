<script lang="ts">
  // Le projet regardé et ce qui en arrive (importer() des maquettes, à droite) : son nom, sa progression, ses
  // cinq sons, ses deux écrans sur la DS (S89, après la planche), et « Reprendre ce morceau ».
  import { reglage } from '../../../gen/registre';
  import { auMorceau, valeurDe } from '../../../modele';
  import { Bouton, Cap, Icone, Puce, Segments, Voyant } from '../../composants/grille';
  import { POUSSES, sonsDeLImport } from './sons.svelte';
  import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
  import { progression } from '../../etat/accords';
  import { imports } from '../../etat/import.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { tempo, tonalite } from '../../etat/vues';
  import { REPRENDRE as T } from '../../textes/depart';
  import { REPRISE } from '../../textes/simple-reprise';
  import Apercu from './Apercu.svelte';
  import { arrivees } from './arrivees';

  let { reprendre }: { reprendre: () => void } = $props();

  const SONS = reglage('importer.sons');

  const fichier = $derived(imports.fichier);
  const lecture = $derived(imports.lecture);
  const projet = $derived(lecture.etat === 'lu' ? lecture.projet : null);
  const nom = $derived(projet?.nom || (fichier?.nom ?? ''));
  const detail = $derived.by(() => {
    if (fichier === null) return '';
    if (projet === null) return lecture.etat === 'echec' ? lecture.pourquoi : T.enLecture;
    const base = fichier.chemin.slice(fichier.chemin.lastIndexOf('/') + 1);
    const scenes = T.scenes(valeurDe(projet, auMorceau('morceau.nb_scenes')));
    return T.detail(base, tempo(projet), tonalite(projet), scenes);
  });
  const accords = $derived(projet === null ? [] : progression(projet));
  const lignes = $derived(projet === null ? [] : arrivees(projet, sonotheque.index, sonsDeLImport.choix === POUSSES));
  const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
  const duree = (temps: number): string => (temps % 4 === 0 ? T.mesures(nombre.format(temps / 4)) : T.temps(temps));
</script>

<section aria-label={nom}>
  {#if fichier !== null}
    <div class="tete">
      <span class="textes"><span class="nom">{nom}</span><span class="detail">{detail}</span></span>
      <Bouton
        icone={imports.enEcoute ? 'arret' : 'lecture'}
        hauteur={38}
        corps={14}
        disabled={projet === null || !magasin.pret}
        onclick={() => imports.basculerEcoute()}
      >
        {imports.enEcoute ? T.arreter : T.ecouter}
      </Bouton>
    </div>
  {/if}
  {#if projet !== null}
    <div class="accords" role="list" aria-label={T.accords}>
      {#each accords as a, i (i)}
        <span role="listitem" style:flex="{a.duree} 1 0">
          <span class="accord">{a.nom}</span><span class="duree">{duree(a.duree)}</span>
        </span>
      {/each}
    </div>
    <div class="choix">
      <Cap>{T.arrivent}</Cap>
      <Segments
        noms={SONS.choix}
        choisi={sonsDeLImport.choix}
        choisir={(i) => sonsDeLImport.choisir(i)}
        etiquette={SONS.nom}
        hauteur={32}
        neutre
      />
    </div>
    <p class="explication">{REPRISE.explication}</p>
    <!-- Les sons, puis les écrans de la DS, dans ce qui reste de la carte : sa hauteur dit comment ils se la partagent. -->
    <div class="suite">
      <ul>
        {#each lignes as l (l.tranche)}
          <li>
            <Voyant teinte={l.teinte} taille={10} />
            <span class="piste">{l.piste}</span>
            <span class="avant" title={l.avant}>{l.avant}</span>
            <span class="fleche"><Icone nom="fleche" taille={14} /></span>
            <svg width="60" height="22" viewBox="0 0 60 22" aria-hidden="true" style:color="var(--{l.teinte})">
              {#each l.forme as v, i (i)}
                {const h = $derived(Math.max(1.5, (v / 100) * 22))}
                <rect
                  x={(i + 0.18) * (60 / l.forme.length)}
                  y={11 - h / 2}
                  width={(60 / l.forme.length) * 0.64}
                  height={h}
                  rx="0.8"
                  fill="currentColor"
                  opacity={v <= 2 ? 0.45 : 1}
                />
              {/each}
            </svg>
            <span class="apres" title={l.apres}>{l.apres}</span>
            {#if l.manquent.length > 0}
              <span class="etat" title={REPRISE.sample.manqueBulle(l.manquent.join(', '))}>
                <Puce hauteur={22}>{REPRISE.sample.manque}</Puce>
              </span>
            {:else if l.aLaConsole}
              <span class="etat" title={REPRISE.sample.consoleBulle}>
                <Puce hauteur={22}>{REPRISE.sample.console}</Puce>
              </span>
            {:else}
              <Puce teinte={l.pousse ? l.teinte : undefined} hauteur={22}>{l.pousse ? T.pousse : T.telQuel}</Puce>
            {/if}
          </li>
        {/each}
      </ul>
      <Apercu />
    </div>
    <footer>
      <span class="pied">{T.pied}</span>
      <Bouton plein teinte="rose" icone="entrer" hauteur={44} corps={15} onclick={reprendre}>{T.reprendre}</Bouton>
    </footer>
  {/if}
</section>

<style>
  section {
    flex: 1 1 0;
    min-width: 0;
    min-height: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    padding: 22px 22px 20px;
    border-radius: 14px;
    background: var(--facade);
    white-space: nowrap;
    overflow: hidden auto;
    scrollbar-width: none;
  }
  .tete {
    display: flex;
    align-items: flex-end;
    gap: 16px;
  }
  .textes {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
    overflow: hidden;
  }
  .nom {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 30px;
    line-height: 34px;
    font-weight: 760;
    letter-spacing: -0.02em;
    color: var(--blanc);
  }
  .detail {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    font-weight: 500;
    color: var(--legende);
  }
  .accords {
    flex: none;
    display: flex;
    gap: 6px;
    margin: 16px 0 18px;
  }
  .accords > span {
    height: 34px;
    min-width: 0;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 13px;
    border-radius: 9px;
    overflow: hidden;
    background: color-mix(in srgb, var(--rose) 30%, var(--panneau));
  }
  .accord {
    font-size: 14px;
    font-weight: 720;
    color: color-mix(in srgb, var(--rose) 50%, var(--blanc));
  }
  .duree {
    font-size: 11px;
    font-weight: 600;
    color: color-mix(in srgb, var(--rose) 50%, var(--blanc));
  }
  .choix {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .explication {
    flex: none;
    margin: 6px 0 12px;
    white-space: normal;
    font-size: 12.5px;
    line-height: 17px;
    font-weight: 500;
    color: var(--legende);
  }
  .suite {
    flex: 1;
    /* Les lignes tassées, et les écrans à la moitié : en dessous, la carte défile. */
    min-height: 324px;
    display: flex;
    flex-direction: column;
    container: suite / size;
  }
  ul {
    flex: none;
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  li {
    height: 50px;
    flex: none;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 14px;
    border-radius: 12px;
    background: var(--panneau);
    overflow: hidden;
  }
  .piste {
    width: 76px;
    flex: none;
    font-size: 14px;
    font-weight: 680;
    color: var(--blanc);
  }
  .avant {
    width: 150px;
    flex: 0 1 150px;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    font-weight: 500;
    color: var(--legende);
  }
  .fleche {
    display: flex;
    flex: none;
    color: var(--legende);
  }
  svg {
    display: block;
    flex: none;
  }
  .apres {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    font-weight: 620;
    color: var(--blanc);
  }
  .etat {
    display: flex;
    flex: none;
  }
  footer {
    flex: none;
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .pied {
    flex: 1;
    min-width: 0;
    white-space: normal;
    font-size: 13px;
    font-weight: 500;
    color: var(--legende);
  }
  /* Trop peu de place pour les lignes de la planche (282) et les écrans de la DS à leur taille (206, Apercu.svelte) :
     les lignes se tassent et la leur laissent. À 1440 × 900 il y a 491, la planche tient ; à 1180 × 760, 334. */
  @container suite (max-height: 487px) {
    ul {
      gap: 6px;
    }
    li {
      height: 38px;
    }
  }
  /* Dans la plus petite fenêtre, il reste 260 pour les deux noms : à peu près la moitié chacun. */
  @media (max-width: 1300px) {
    .avant {
      width: 134px;
      flex-basis: 134px;
    }
    .piste {
      width: 68px;
    }
  }
</style>

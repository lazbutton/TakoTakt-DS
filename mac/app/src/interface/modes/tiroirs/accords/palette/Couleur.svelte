<script lang="ts">
  // La couleur de l'accord choisi : combien de notes, son renversement, comment elles s'étalent, son octave ; et ses
  // notes sur le clavier. Chaque choix s'entend ; avec Option, il s'entend sans se poser.
  import { reglage } from '../../../../../gen/registre';
  import { valeurParmi, type Reglages } from '../../../../../modele';
  import { Cap, Segments, Touche } from '../../../../composants/grille';
  import { nomDeLAccord, notesDe } from '../../../../etat/accords';
  import type { Gamme } from '../../../../ecrans/morceau/gamme';
  import { ACCORDS } from '../../../../textes/accords';
  import { changer } from './actions';
  import Clavier from './Clavier.svelte';
  import { avecCesNotes, CHOIX_DE_NOTES, intervallesDe, notesDeLaQualite, notesQuiSonnent } from './harmonie';

  let { gamme, choisi }: { gamme: Gamme; choisi: Reglages } = $props();

  const T = ACCORDS.couleur;
  /** La largeur que se partagent les choix, et celle des rangées aux noms courts. */
  const [LARGE, ETROITE] = [190, 176];
  const v = (id: 'qualite' | 'renversement' | 'voicing' | 'octave'): number =>
    valeurParmi(choisi, reglage(`accord.${id}`));

  /** Ce que deviendrait l'accord à chaque choix de « Notes » ; null : aucun ne serait juste. */
  const qualites = $derived(CHOIX_DE_NOTES.map((n) => avecCesNotes(gamme, choisi, n)));
  const sansNotes = $derived(CHOIX_DE_NOTES.filter((n) => qualites[n] === null));
  /** Un accord de trois notes n'a que deux renversements. */
  const renversements = $derived(intervallesDe(v('qualite')).length);
  const RENVERSEMENTS = [0, 1, 2, 3];
  /** Les cinq octaves des maquettes ; un accord venu de la DS peut être une plus loin : elles glissent d'un cran. */
  const octaves = $derived.by(() => {
    const premiere = Math.min(Math.max(-2, v('octave') - 4), v('octave'));
    return Array.from({ length: 5 }, (_, k) => premiere + k);
  });
  const signe = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

  /** Option tenue pendant le clic : « Segments » ne dit que le rang choisi. */
  let seulement = false;
</script>

{#snippet ligne(
  nom: string,
  etiquette: string,
  noms: readonly string[],
  rang: number,
  choisir: (rang: number) => void,
  corps = 12,
  grises: readonly number[] = [],
)}
  <div class="ligne">
    <span class="quoi">{nom}</span>
    <Segments
      {noms}
      choisi={rang}
      {choisir}
      {etiquette}
      hauteur={30}
      {corps}
      largeur={corps === 12 && noms.length === 4 ? ETROITE : LARGE}
      {grises}
    />
  </div>
{/snippet}

<div
  class="couleur"
  role="group"
  aria-label={T.titre}
  onclickcapture={(e) => (seulement = e.altKey)}
  onkeydowncapture={() => (seulement = false)}
>
  <div class="tete">
    <Cap>{T.titre}</Cap><span class="ressort"></span>
    <span class="nom">{nomDeLAccord(choisi)}</span><span class="notes">{notesQuiSonnent(choisi)}</span>
  </div>
  {@render ligne(
    T.notes.nom,
    T.notes.etiquette,
    T.notes.choix,
    notesDeLaQualite(v('qualite')) ?? -1,
    (rang) => {
      const qualite = qualites[rang];
      if (qualite !== null && qualite !== undefined) changer({ 'accord.qualite': qualite }, seulement);
    },
    12,
    sansNotes,
  )}
  {@render ligne(
    T.renversement.nom,
    T.renversement.etiquette,
    RENVERSEMENTS.map(String),
    Math.min(v('renversement'), renversements - 1),
    (rang) => changer({ 'accord.renversement': rang }, seulement),
    12,
    RENVERSEMENTS.filter((r) => r >= renversements),
  )}
  {@render ligne(
    T.voicing.nom,
    T.voicing.etiquette,
    reglage('accord.voicing').choix,
    v('voicing'),
    (rang) => changer({ 'accord.voicing': rang }, seulement),
    11,
  )}
  {@render ligne(T.octave.nom, T.octave.etiquette, octaves.map(signe), octaves.indexOf(v('octave')), (rang) =>
    changer({ 'accord.octave': octaves[rang] ?? 0 }, seulement),
  )}
  <span class="ressort"></span>
  <div class="clavier"><Clavier tonique={gamme.tonique} notes={notesDe(choisi)} /></div>
  <div class="aide">
    <Touche>{T.clic}</Touche><span>{T.ecouterEtPoser}</span>
    <Touche>{T.option}</Touche><span>{T.ecouterSeulement}</span>
  </div>
</div>

<style>
  .couleur {
    width: 288px;
    height: 355px;
    max-height: 100%;
    flex: none;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 12px 14px;
    border-radius: 12px;
    background: var(--panneau);
  }
  .tete {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
    white-space: nowrap;
  }
  .ressort {
    flex: 1;
  }
  .nom {
    font-size: 12px;
    font-weight: 650;
    color: var(--blanc);
  }
  .notes {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .ligne {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 34px;
  }
  .quoi {
    width: 64px;
    flex: none;
    font-size: 12px;
    font-weight: 560;
    color: var(--legende);
  }
  .clavier {
    display: flex;
    justify-content: center;
    margin-bottom: 8px;
  }
  .aide {
    display: flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
</style>

<script lang="ts">
  // Sous la grille (mesures2() des maquettes) : les mesures du motif, celles qu'on regarde et celle qui joue ; en
  // ajouter une, ôter la dernière. À droite, la gamme ou toutes les notes, et combien de mesures on veut voir.
  import { Segments } from '../../../composants/grille';
  import { modes } from '../../../etat/modes.svelte';
  import { COMPO_GRILLE } from '../../../textes/compo-grille';
  import { MESURES_VUES } from '../../taille';
  import { ecriture } from './ecriture.svelte';
  import Mesures from './Mesures.svelte';
  import { pose } from './pose.svelte';

  const T = COMPO_GRILLE;
  const t = $derived(modes.taille);
  /** Dans une petite fenêtre, les mesures se resserrent et les mots partent. */
  const serre = $derived(t.grille[0] < 900);
  const largeur = $derived(serre ? 92 : t.mesure[0]);
  const hauteur = $derived(t.mesure[1]);

  const leGenre = pose(() => ecriture.grille.genre);
  const voir = $derived(ecriture.rouleau ? ecriture.montrees : t.mesures);
</script>

<Mesures {largeur} {hauteur} />
<span class="ressort"></span>
{#if leGenre.v === 'melodie'}
  <div class="choix">
    {#if !serre}<span>{T.notes}</span>{/if}
    <Segments
      etiquette={T.notes}
      noms={T.lesquelles}
      choisi={ecriture.notes}
      choisir={(i) => ecriture.choisirLesNotes(i)}
      hauteur={30}
      corps={12}
    />
  </div>
{/if}
<div class="choix">
  {#if !serre}<span>{T.voir}</span>{/if}
  <Segments
    etiquette={T.voir}
    noms={T.combien}
    choisi={MESURES_VUES.indexOf(voir)}
    choisir={(i) => {
      const n = MESURES_VUES[i] ?? 1;
      // Celles qui tiennent d'elles-mêmes suivent la fenêtre qu'on tire.
      modes.voirMesures(n === t.tiennent ? null : n);
    }}
    hauteur={30}
    corps={12}
  />
  <span>{T.mesures}</span>
</div>

<style>
  .ressort {
    flex: 1;
  }
  .choix {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    font-weight: 560;
    white-space: nowrap;
    color: var(--legende);
  }
</style>

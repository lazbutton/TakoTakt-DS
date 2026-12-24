<script lang="ts">
  // La tête du tiroir : quel accord, ses mesures, sa durée, l'écouter, l'avancer, le reculer, le retirer, replier.
  // La même que celle du lieu d'aujourd'hui (lieux/accords/Lieu.svelte), avec « Replier » au bout. Dans une fenêtre
  // étroite, elle se resserre (les seuils sont ceux du tiroir : Tiroir.svelte est le contenant).
  import type { Reglages } from '../../../../modele';
  import { Bouton, Icone, Puce, Segments } from '../../../composants/grille';
  import { modes } from '../../../etat/modes.svelte';
  import { deplacer, durer, dureeDe, ecouterLeChoisi, retirer } from '../../../lieux/accords/actions';
  import { mesuresDe } from '../../../lieux/accords/gestes';
  import { ACCORDS } from '../../../textes/accords';
  import { MODES_TEXTES } from '../../../textes/modes';

  let { accords, rang, choisi }: { accords: readonly Reglages[]; rang: number; choisi: Reglages } = $props();

  const T = ACCORDS;
  const mesures = $derived(mesuresDe(accords.map(dureeDe), rang));
</script>

<div class="tete">
  <span class="tuile"><Icone nom="clavier" taille={16} epaisseur={1.8} /></span>
  <span class="titre">{T.titre(rang + 1, accords.length)}</span>
  <span class="mesures">
    <Puce teintee hauteur={24} corps={12}>{T.mesures(mesures.premiere, mesures.derniere)}</Puce>
  </span>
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
    <span class="ecouter">
      <Bouton icone="lecture" hauteur={30} corps={12} etiquette={T.ecouter} onclick={ecouterLeChoisi}>
        <span class="mot">{T.ecouter}</span>
      </Bouton>
    </span>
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
  <span class="replier">
    <Bouton
      icone="bas"
      hauteur={30}
      corps={12}
      etiquette={MODES_TEXTES.tiroirs.fermer}
      onclick={() => modes.fermerTiroir()}
    >
      <span class="mot">{MODES_TEXTES.tiroirs.fermer}</span>
    </Bouton>
  </span>
</div>

<style>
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
  .ecouter {
    display: flex;
  }
  /* Une largeur entière : ce qui est à sa gauche reste calé sur un pixel, comme dans le lieu d'aujourd'hui. */
  .replier {
    display: flex;
    justify-content: flex-end;
    width: 96px;
  }

  /* La fenêtre étroite : « Dure » se devine aux durées. */
  @container (max-width: 1099px) {
    .dure {
      display: none;
    }
  }
  /* Plus étroite : les deux boutons à texte gardent leur icône. */
  @container (max-width: 999px) {
    .mot {
      display: none;
    }
    .replier {
      width: auto;
    }
  }
  /* La plus étroite : la mesure de l'accord se lit dans la progression. */
  @container (max-width: 899px) {
    .tete {
      gap: 10px;
    }
    .mesures {
      display: none;
    }
  }
</style>

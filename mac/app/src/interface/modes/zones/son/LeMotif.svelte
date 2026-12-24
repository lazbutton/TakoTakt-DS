<script lang="ts">
  // Le motif de la piste (la rangée « Le motif » de panneau2() des maquettes) : un pas, puis ce qui est à sa sorte
  // (le sens et les octaves d'un arpège, l'égrenage des accords), le swing et l'humain. La réglette du swing règle
  // celui du morceau ; une piste qui a le sien (importé, ou réglé ailleurs) règle le sien.
  import { ecrireEnLigne, reglage, type IdReglage } from '../../../../gen/registre';
  import { auMorceau } from '../../../../modele';
  import { BoutonNu, Cap, Glissiere, nouveauGeste, Segments } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import type { Genre } from '../../../lieux/composer/grille';
  import { COMPO_SON } from '../../../textes/compo-son';
  import { COMPOSER } from '../../../textes/composer';
  import { detail } from './detail.svelte';
  import type { Degre } from './disposition';
  import Ligne from './Ligne.svelte';

  interface Props {
    degre: Degre;
    largeur: number;
    genre: Genre;
  }
  let { degre, largeur, genre }: Props = $props();

  const T = COMPO_SON;
  const C = COMPOSER;
  const OCTAVES = [1, 2, 3, 4];
  const choix = $derived(largeur - 108);
  const rail = $derived(largeur - 166);

  const tranche = $derived(atelier.piste);
  const dans = (id: IdReglage): number => atelier.valeur({ tranche, rang: 0, id });
  const regler = (id: IdReglage, valeur: number, geste = nouveauGeste()): void =>
    atelier.regler({ tranche, rang: 0, id }, valeur, geste);

  const propre = $derived(dans('motif.swing') > reglage('motif.swing').min);
  const swing = $derived(propre ? dans('motif.swing') : atelier.valeur(auMorceau('morceau.swing')));
  /** Celui qu'un geste règle se choisit à son début : ramener celui de la piste au plus bas ne le change pas en route. */
  let duGeste: { geste: number; propre: boolean } | null = null;
  function reglerLeSwing(v: number, geste = nouveauGeste()): void {
    if (duGeste?.geste !== geste) duGeste = { geste, propre };
    if (duGeste.propre) regler('motif.swing', v, geste);
    else atelier.regler(auMorceau('morceau.swing'), v, geste);
  }
</script>

<div class="motif" role="group" aria-label={C.leMotif}>
  <div class="titre">
    <Cap>{C.leMotif}</Cap>
    <span class="tout" data-tout-regler>
      <BoutonNu
        icone="reglages"
        etiquette={T.detail.ouvrir}
        cote={20}
        taille={12}
        enfonce={detail.ouvert}
        onclick={() => detail.basculer()}
      />
    </span>
  </div>
  <Ligne nom={T.unPas} hauteur={degre.ligne}>
    <Segments
      etiquette={T.unPas}
      noms={T.divisions}
      choisi={dans('motif.division') - 1}
      choisir={(i) => regler('motif.division', i + 1)}
      hauteur={degre.choix}
      largeur={choix}
      corps={11}
    />
  </Ligne>
  {#if genre === 'arpege'}
    <Ligne nom={C.sens} hauteur={degre.ligne}>
      <Segments
        etiquette={C.sens}
        noms={C.sensNoms}
        choisi={dans('motif.sens')}
        choisir={(i) => regler('motif.sens', i)}
        hauteur={degre.choix}
        largeur={choix}
        corps={11}
      />
    </Ligne>
    <Ligne nom={C.octaves} hauteur={degre.ligne}>
      <Segments
        etiquette={C.octaves}
        noms={OCTAVES.map(String)}
        choisi={OCTAVES.indexOf(dans('motif.octaves'))}
        choisir={(i) => regler('motif.octaves', i + 1)}
        hauteur={degre.choix}
        largeur={choix}
      />
    </Ligne>
  {:else if genre === 'accords'}
    <Ligne
      nom={C.egrener}
      hauteur={degre.ligne}
      valeur={ecrireEnLigne(reglage('motif.egrenage'), dans('motif.egrenage'))}
    >
      <Glissiere
        id="motif.egrenage"
        valeur={dans('motif.egrenage')}
        changer={(v, geste) => regler('motif.egrenage', v, geste)}
        largeur={rail}
        etiquette={C.egrener}
      />
    </Ligne>
  {/if}
  <Ligne nom={C.swing} hauteur={degre.ligne} valeur={ecrireEnLigne(reglage('morceau.swing'), swing)}>
    <Glissiere
      id={propre ? 'motif.swing' : 'morceau.swing'}
      valeur={swing}
      changer={reglerLeSwing}
      largeur={rail}
      etiquette={propre ? T.swingDeLaPiste : T.swingDuMorceau}
    />
  </Ligne>
  <Ligne nom={T.humain} hauteur={degre.ligne} valeur={ecrireEnLigne(reglage('motif.humain'), dans('motif.humain'))}>
    <Glissiere
      id="motif.humain"
      valeur={dans('motif.humain')}
      changer={(v, geste) => regler('motif.humain', v, geste)}
      largeur={rail}
      etiquette={T.humain}
    />
  </Ligne>
</div>

<style>
  .motif {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 2px;
  }
  /* Plus haut que le titre, qui ne grandit pas pour lui. */
  .tout {
    margin: -3px 0 -3px 2px;
    display: flex;
  }
  .titre {
    display: flex;
    flex: none;
    align-items: center;
    height: 15px;
    margin-bottom: 4px;
  }
</style>

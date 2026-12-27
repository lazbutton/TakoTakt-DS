<script lang="ts">
  // Le pied d'un kit : la vitesse d'un pas, les mesures du motif, le swing (celui du motif s'il en a un, sinon celui du
  // morceau, comme zones/son/LeMotif.svelte), et combien de mesures on veut voir.
  import { ecrireEnLigne, reglage } from '../../../../../gen/registre';
  import { auMorceau } from '../../../../../modele';
  import { Glissiere, nouveauGeste, Segments } from '../../../../composants/grille';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { modes } from '../../../../etat/modes.svelte';
  import { COMPO_GRILLE } from '../../../../textes/compo-grille';
  import { COMPO_SON } from '../../../../textes/compo-son';
  import { FUTS_LIGNES as T } from '../../../../textes/futs-lignes';
  import { MESURES_VUES } from '../../../taille';
  import Mesures from '../../grille/Mesures.svelte';

  const t = $derived(modes.taille.futs);
  const serre = $derived(t.dedans[0] < 900);
  const grand = $derived(modes.taille.grand);
  const vitesses = $derived(t.padsDesFuts + 2 - (serre ? 0 : 33));

  const tranche = $derived(atelier.piste);
  const division = $derived(atelier.valeur({ tranche, rang: 0, id: 'motif.division' }));
  const duMotif = $derived(atelier.valeur({ tranche, rang: 0, id: 'motif.swing' }));
  const propre = $derived(duMotif > reglage('motif.swing').min);
  const swing = $derived(propre ? duMotif : atelier.valeur(auMorceau('morceau.swing')));
  /** Celui qu'un geste règle se choisit à son début : le ramener au plus bas ne le change pas en route. */
  let duGeste: { geste: number; propre: boolean } | null = null;
  function reglerLeSwing(v: number, geste = nouveauGeste()): void {
    if (duGeste?.geste !== geste) duGeste = { geste, propre };
    atelier.regler(duGeste.propre ? { tranche, rang: 0, id: 'motif.swing' } : auMorceau('morceau.swing'), v, geste);
  }
</script>

<div class="pied">
  <div class="vitesse" style:width="{t.padsDesFuts + 2}px">
    {#if !serre}<span>{T.vitesse}</span>{/if}
    <Segments
      etiquette={T.vitesse}
      noms={T.vitesses}
      choisi={division - 1}
      choisir={(i) => atelier.regler({ tranche, rang: 0, id: 'motif.division' }, i + 1, nouveauGeste())}
      hauteur={28}
      corps={10.5}
      largeur={vitesses}
    />
  </div>
  <Mesures largeur={grand ? 150 : serre ? 74 : 100} hauteur={t.pieces.pied.hauteur} />
  <span class="ressort"></span>
  <div class="choix">
    <span>{T.swing}</span>
    <Glissiere
      id={propre ? 'motif.swing' : 'morceau.swing'}
      valeur={swing}
      changer={reglerLeSwing}
      largeur={grand ? 130 : serre ? 56 : 84}
      etiquette={propre ? COMPO_SON.swingDeLaPiste : COMPO_SON.swingDuMorceau}
    />
    <span class="valeur">{ecrireEnLigne(reglage('morceau.swing'), swing)}</span>
  </div>
  <div class="choix">
    {#if !serre}<span>{COMPO_GRILLE.voir}</span>{/if}
    <Segments
      etiquette={COMPO_GRILLE.voir}
      noms={COMPO_GRILLE.combien}
      choisi={MESURES_VUES.indexOf(t.mesures)}
      grises={MESURES_VUES.flatMap((n, i) => (t.possibles.includes(n) ? [] : [i]))}
      choisir={(i) => {
        const n = MESURES_VUES[i] ?? 1;
        // Celles qui tiennent d'elles-mêmes suivent la fenêtre qu'on tire.
        modes.voirMesures(n === t.tiennent ? null : n);
      }}
      hauteur={28}
      corps={12}
    />
    <span>{COMPO_GRILLE.mesures}</span>
  </div>
</div>

<style>
  .pied {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .vitesse,
  .choix {
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    font-weight: 560;
    white-space: nowrap;
    color: var(--legende);
  }
  .valeur {
    width: 34px;
    font-weight: 620;
    color: var(--texte);
  }
  .ressort {
    flex: 1;
  }
</style>

<script lang="ts">
  import { memesChamps, pose, poseListe } from '../grille/pose.svelte';
  // Les huit macros en deux rangées de quatre, comme les molettes du MiniLab. Un pas tenu qui en verrouille une la
  // montre en citron sur sa couronne. MiniLab branché, le bloc porte son étiquette, et la
  // macro de la molette qu'on tourne se montre tenue.
  import { NOMBRES, reglage, versNorme } from '../../../../gen/registre';
  import { Etiquette, Molette } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { CADRE } from '../../../textes/cadre';
  import { FENETRE } from '../../../textes/fenetre';
  import type { Degre } from './disposition';
  import type { VerrouDuPas } from './pas';

  interface Props {
    degre: Degre;
    /** La largeur du panneau : une macro en prend le quart, marges ôtées. */
    largeur: number;
    verrous: readonly VerrouDuPas[];
  }
  let { degre: leDegre, largeur, verrous }: Props = $props();
  const laDisposition = pose(() => leDegre, memesChamps);
  const degre = $derived(laDisposition.v);

  const T = FENETRE.dock;
  const MARGE = 16;
  const case_ = $derived(Math.floor((largeur - 2 * MARGE) / 4));
  const tranche = $derived(atelier.piste);
  const repere = $derived(lieux.manettes.minilab && lieux.manettes.reperes);
  const tournees = $derived(lieux.manettes.molettes ?? []);

  const macros = poseListe(() =>
    Array.from({ length: NOMBRES.macros }, (_, rang) => {
      const verrou = verrous.find((v) => v.cible.r.id === 'macro.valeur' && v.cible.rang === rang);
      return {
        nom: atelier.projet.pistes[tranche]?.son.macros[rang]?.nom || CADRE.dock.macro(rang + 1),
        valeur: atelier.valeur({ tranche, rang, id: 'macro.valeur' }),
        mod: verrou === undefined ? undefined : versNorme(reglage('macro.valeur'), verrou.valeur),
      };
    }),
  );
</script>

<div
  class={['macros', { repere }]}
  role="group"
  aria-label={T.macros}
  style:grid-template-columns="repeat(4, {case_}px)"
  style:row-gap="{degre.rangees}px"
  style:padding="{degre.haut}px 8px {degre.bas}px"
>
  {#each macros.v as m, rang (rang)}
    <Molette
      id="macro.valeur"
      nom={m.nom}
      etiquette={T.macro(rang + 1, m.nom)}
      numero={rang + 1}
      valeur={m.valeur}
      taille={degre.molette}
      largeur={case_}
      mod={m.mod}
      tenue={tournees.includes(rang)}
      changer={(valeur, geste) => atelier.regler({ tranche, rang, id: 'macro.valeur' }, valeur, geste)}
    />
  {/each}
  {#if repere}<Etiquette gauche={12}>{T.molettes}</Etiquette>{/if}
</div>

<style>
  .macros {
    position: relative;
    display: grid;
    flex: none;
    margin: 0 -8px;
    border-radius: 12px;
  }
  /* Le plus long nom des sons d'usine (« Frémissement ») dépasse d'une case de 4 pixels : il les prend à ses voisines. */
  .macros :global(.nom) {
    max-width: calc(100% + 8px);
  }
  .repere {
    box-shadow: inset 0 0 0 1.5px var(--bord);
  }
</style>

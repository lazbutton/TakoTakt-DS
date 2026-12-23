<script lang="ts">
  // Des cellules d'un fût, quatre par rangée. Une cellule d'une couche tournée sur un son de la DS tel quel
  // le fait d'abord passer en couches, une cellule de la couleur la lui donne : le même geste, une seule annulation.
  import type { IdReglage } from '../../../gen/registre';
  import { BATTERIE } from '../../../modele';
  import { Cellule, Rang } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { BATTERIE_TEXTES } from '../../textes/batterie';
  import { batterieDe, COUCHES, couleurMuette, donnerLaCouleur, passerEnCouches, telQuel, valeurMontree } from './fut';

  interface Props {
    fut: number;
    ids: readonly IdReglage[];
  }
  let { fut, ids }: Props = $props();

  const reglages = $derived(batterieDe(atelier.projet).futs[fut]?.reglages ?? {});
  const rangees = $derived(
    [0, 4].map((debut) => Array.from({ length: 4 }, (_, i) => ids[debut + i] as IdReglage | undefined)),
  );
  const couche = (id: IdReglage): boolean => COUCHES.some((m) => id.startsWith(`${m}.`));
  const citron = (id: IdReglage): boolean => id === 'fut_corps.chute' || id === 'fut_corps.vitesse';

  const pourquoi = (id: IdReglage): string | undefined => {
    const muette = couleurMuette(reglages, id);
    return muette === null ? undefined : BATTERIE_TEXTES.muette[muette];
  };

  function changer(id: IdReglage, v: number, geste: number): void {
    const avant = couche(id) && telQuel(reglages) ? passerEnCouches(fut, reglages) : donnerLaCouleur(fut, reglages, id);
    if (avant !== null) atelier.faire(avant, geste);
    atelier.regler({ tranche: BATTERIE, rang: fut, id }, v, geste);
  }
</script>

{#each rangees as rangee, i (i)}
  <Rang>
    {#each rangee as id, k (id ?? k)}
      {#if id === undefined}
        <span></span>
      {:else}
        <Cellule
          {id}
          valeur={valeurMontree(fut, reglages, id)}
          changer={(v, geste) => changer(id, v, geste)}
          sansEffet={couche(id) && telQuel(reglages)}
          pourquoi={pourquoi(id)}
          premiere={k === 0}
          teinte={citron(id) ? 'citron' : undefined}
        />
      {/if}
    {/each}
  </Rang>
{/each}

<style>
  span {
    flex: 1 1 18px;
    min-width: 0;
  }
</style>

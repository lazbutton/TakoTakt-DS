<script lang="ts">
  // La ligne de titre du rouleau, à droite : les mesures qu'on voit, quand il y en a d'autres, et les pistes
  // qu'on voit derrière.
  import { TRANCHES } from '../../../gen/registre';
  import { BATTERIE } from '../../../modele';
  import { BoutonNu, Voyant } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { nomDePiste } from '../../etat/vues';
  import { PAS } from '../../textes/pas';
  import { edition } from './edition.svelte';
  import { MESURE } from './partition';

  const vue = $derived(edition.vue);
  const duree = $derived(vue.mesures * MESURE);
  const autres = $derived(Array.from({ length: BATTERIE }, (_, t) => t).filter((t) => t !== atelier.piste));

  function basculer(t: number): void {
    vue.derriere = vue.derriere.map((on, i) => (i === t ? !on : on));
  }
</script>

<div class="outils">
  {#if edition.periode > duree}
    <span class="pages">
      <BoutonNu
        icone="gauche"
        taille={13}
        etiquette={PAS.mesuresAvant}
        disabled={vue.debut <= 0}
        onclick={() => edition.tourner(-1)}
      />
      <span>{PAS.mesures(vue.debut / MESURE + 1, vue.debut / MESURE + vue.mesures)}</span>
      <BoutonNu
        icone="droite"
        taille={13}
        etiquette={PAS.mesuresApres}
        disabled={vue.debut + duree >= edition.periode}
        onclick={() => edition.tourner(1)}
      />
    </span>
  {/if}
  <span class="mot">{PAS.derriere}</span>
  {#each autres as t (t)}
    {const on = $derived(vue.derriere[t] === true)}
    <button type="button" class={{ on }} aria-pressed={on} onclick={() => basculer(t)}>
      <Voyant allume={on} teinte={TRANCHES[t]?.teinte} />{nomDePiste(t)}
    </button>
  {/each}
</div>

<style>
  .outils {
    margin-right: 4px;
    height: 22px;
    display: flex;
    align-items: center;
    gap: 14px;
    font-size: 12px;
    font-weight: 550;
    white-space: nowrap;
    color: var(--legende);
  }
  .mot {
    font-weight: 500;
  }
  .pages {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--second);
  }
  .outils button {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 22px;
    border-radius: 5px;
  }
  .outils button:hover,
  .outils .on {
    color: var(--texte);
  }
</style>

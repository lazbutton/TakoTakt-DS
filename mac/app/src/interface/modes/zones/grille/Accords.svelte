<script lang="ts">
  // Au-dessus de la grille, l'accord sous lequel on écrit (accords2() des maquettes). Le toucher ouvre le tiroir des
  // accords, sur lui.
  import { MESURE } from '../../../ecrans/pas/partition';
  import { lieux } from '../../../etat/lieux.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { lettresDe } from '../../../lieux/composer/grille';
  import { COMPOSER } from '../../../textes/composer';
  import { ecriture } from './ecriture.svelte';
  import { xDe } from './geometrie';

  const v = $derived(ecriture.vue);
  const d = $derived(ecriture.disposition);
  const bandes = $derived.by(() => {
    const pas = ecriture.grille.partition.d;
    const [debut, fin] = [v.premiere * MESURE, (v.premiere + v.mesures) * MESURE];
    return v.accords.map((a) => {
      const x0 = xDe(d, Math.floor((Math.max(a.debut, debut) - debut) / pas));
      const derniere = Math.ceil((Math.min(a.fin, fin) - debut) / pas) - 1;
      // En rouleau, rien ne sépare les colonnes : l'accord s'arrête un peu avant le suivant.
      const x1 = xDe(d, derniere) + d.pw - (d.rouleau ? 4 : 0);
      return { a, x0, largeur: Math.max(x1 - x0, 0), notes: [...new Set(a.notes.map(lettresDe))].join(' ') };
    });
  });

  function ouvrir(rang: number): void {
    lieux.choisirAccord(rang);
    modes.ouvrirTiroir('accords');
  }
</script>

<div class="accords" style:width="{d.largeur}px">
  {#each bandes as b (b.a.debut)}
    <button
      type="button"
      style:left="{b.x0}px"
      style:width="{b.largeur}px"
      aria-label={COMPOSER.accord(b.a.nom)}
      title={COMPOSER.accord(b.a.nom)}
      onclick={() => ouvrir(b.a.rang)}
    >
      <span class="nom">{b.a.nom}</span><span class="notes">{b.notes}</span>
    </button>
  {/each}
</div>

<style>
  .accords {
    position: relative;
    height: 22px;
  }
  button {
    position: absolute;
    top: 0;
    height: 22px;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 0 9px;
    border-radius: 7px;
    overflow: hidden;
    white-space: nowrap;
    background: color-mix(in srgb, var(--rose) 20%, var(--facade));
  }
  button:hover {
    background: color-mix(in srgb, var(--rose) 30%, var(--facade));
  }
  .nom {
    font-size: 12px;
    font-weight: 700;
    color: color-mix(in srgb, var(--blanc) 50%, var(--rose));
  }
  .notes {
    font-size: 11px;
    font-weight: 500;
    color: color-mix(in srgb, var(--blanc) 20%, var(--rose));
  }
</style>

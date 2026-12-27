<script lang="ts">
  // La grille de Compo (editeur2() d'outils/maquettes_compo.py) : la piste choisie et ses outils, l'accord sous lequel
  // on écrit, les pas des mesures montrées en pads (ou en rouleau quand elles n'y tiennent pas), leurs numéros, la
  // force des pas dans une grande fenêtre, puis les mesures du motif et ce qu'on veut voir. Les gestes et l'état :
  // ecriture.svelte.ts. Le mode d'emploi : LISEZMOI.md.
  import { Carte } from '../../../composants/grille';
  import { modes } from '../../../etat/modes.svelte';
  import { COMPO_GRILLE } from '../../../textes/compo-grille';
  import Accords from './Accords.svelte';
  import { ecriture } from './ecriture.svelte';
  import Force from './Force.svelte';
  import Noms from './Noms.svelte';
  import Numeros from './Numeros.svelte';
  import Octaves from './Octaves.svelte';
  import Pied from './Pied.svelte';
  import Surface from './Surface.svelte';
  import Tete from './Tete.svelte';

  const t = $derived(modes.taille);
</script>

<Carte souple marge="16px 20px 14px 16px">
  {#if ecriture.presente}
    <div class="tout" style:--noms="{t.nomsDesRangees}px">
      <Tete />
      <div class="corps">
        <div class="rang"><Octaves /><Accords /></div>
        <div class="rang"><Noms /><Surface /></div>
        <div class="rang"><span class="vide"></span><Numeros /></div>
        {#if t.voieDeLaForce && !ecriture.rouleau}<div class="rang"><Force /></div>{/if}
        <span class="trait"></span>
        <div class="rang bas"><span class="vide"></span><Pied /></div>
      </div>
    </div>
  {:else}
    <p>{COMPO_GRILLE.aucune}</p>
  {/if}
</Carte>

<style>
  .tout {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .corps {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .rang {
    display: flex;
    gap: 8px;
  }
  .vide {
    width: var(--noms);
    flex: none;
  }
  .trait {
    height: 4px;
  }
  .bas {
    align-items: center;
  }
  p {
    height: 100%;
    margin: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    font-weight: 560;
    color: var(--discret);
  }
</style>

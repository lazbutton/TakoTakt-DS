<script lang="ts">
  // Les huit lignes d'un kit, toujours à la même place : le pad du fût, ses pas, son niveau ; dessous, les numéros des pas
  // et la colonne qui joue. Tassées (« Shape »), les mêmes sans les niveaux. Les gestes des pas sont ceux de la grille
  // (zones/grille/Surface.svelte et son état, « ecriture ») : poser, peindre, mener, la force, choisir, copier.
  // Le mode d'emploi : LISEZMOI.md.
  import { NOMBRES } from '../../../../../gen/registre';
  import { enTeinte } from '../../../../composants/grille';
  import { futs } from '../../../../etat/futs.svelte';
  import { modes } from '../../../../etat/modes.svelte';
  import { ecriture } from '../../grille/ecriture.svelte';
  import { xDe } from '../../grille/geometrie';
  import Numeros from '../../grille/Numeros.svelte';
  import { pose } from '../../grille/pose.svelte';
  import Surface from '../../grille/Surface.svelte';
  import Boucles from './Boucles.svelte';
  import Cases from './Cases.svelte';
  import Depot from './Depot.svelte';
  import Niveau from './Niveau.svelte';
  import Tuile from './Tuile.svelte';

  const t = $derived(modes.taille.futs);
  const pas = $derived(t.pad[1] + t.ecartDesLignes);
  const joue = pose(() => ecriture.joue);
  const d = $derived(ecriture.disposition);
</script>

{#each { length: NOMBRES.futs }, f (f)}
  <div class="tuile" style={enTeinte(futs.teinte(f))} style:top="{f * pas}px">
    <Tuile fut={f} largeur={t.padsDesFuts} hauteur={t.pad[1]} forme={t.forme} grand={modes.taille.grand} />
  </div>
  {#if !t.forme}
    <div class="niveau" style={enTeinte(futs.teinte(f))} style:top="{f * pas}px" style:left="{t.niveaux.x}px">
      <Niveau fut={f} largeur={t.niveaux.largeur} hauteur={t.pad[1]} />
    </div>
  {/if}
{/each}
<div class="pas" style:left="{t.pas.x}px">
  {#if joue.v >= 0}
    <span
      class="lecture"
      style:width="{d.pw + 4}px"
      style:height="{d.hauteur + 4}px"
      style:transform="translateX({xDe(d, joue.v) - 2}px)"
    ></span>
  {/if}
  <Surface>
    {#snippet dessin()}<Cases />{/snippet}
  </Surface>
  {#if !t.forme}<Boucles />{/if}
</div>
<Depot {pas} hauteur={t.pad[1]} largeur={t.forme ? t.pas.x + d.largeur : t.niveaux.x + t.niveaux.largeur} />
<div class="numeros" style:left="{t.pas.x}px" style:top="{t.numerosY - t.pas.y - 1}px"><Numeros /></div>

<style>
  .tuile,
  .niveau,
  .pas,
  .numeros {
    position: absolute;
  }
  .tuile {
    left: 0;
  }
  .pas {
    top: 0;
  }
  /* La colonne qui joue, d'un trait derrière les pas : seule elle bouge. */
  .lecture {
    position: absolute;
    z-index: 1;
    left: 0;
    top: -2px;
    border-radius: 8px;
    background: color-mix(in srgb, var(--blanc) 9%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--blanc) 10%, transparent);
    pointer-events: none;
    will-change: transform;
  }
</style>

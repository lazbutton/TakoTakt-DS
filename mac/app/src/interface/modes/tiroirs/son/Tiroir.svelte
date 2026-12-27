<script lang="ts">
  // Le son en grand : ce que déplie « Sculpter » (S108). Le fil du son et les pages (sculpter/) sont posés dans la place du tiroir (modes.taille.tiroirs.son). Il suit la piste
  // choisie, qu'on change encore dans la bande sous lui. Sans piste (un projet vide, une tranche libre), il n'a que son
  // « Sculpter » pour se replier. Le mode d'emploi : LISEZMOI.md.
  import { untrack } from 'svelte';

  import { atelier } from '../../../etat/atelier.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import Dedans from './Dedans.svelte';
  import Tete from './Tete.svelte';
  import { sculpter } from './sculpter/etat.svelte';
  import { macros } from '../../zones/son/macros.svelte';
  import VoletDesMacros from '../../zones/son/VoletDesMacros.svelte';

  const laPiste = $derived(atelier.projet.pistes[atelier.piste] !== undefined);

  // Quitter « Expert » lâche ce qu'il cache : le volet des macros, une source qu'on tenait. Un volet ouvert du panneau
  // du son sans lui (jusqu'à S220) garde son attente.
  let avant = modes.expert;
  $effect(() => {
    const expert = modes.expert;
    if (avant && !expert)
      untrack(() => {
        macros.fermer();
        sculpter.lacher();
      });
    avant = expert;
  });
</script>

<!-- « sculpter » et « data-page » : les règles de la page Mouvement les lisent. -->
<div class="sculpter grand" data-page={laPiste ? sculpter.page : undefined}>
  <Tete {laPiste} />
  {#if laPiste}<Dedans />{/if}
</div>
{#if laPiste && macros.montree !== null}<VoletDesMacros enGrand />{/if}

<style>
  .grand {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px 0 0;
  }
</style>

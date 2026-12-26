<script lang="ts">
  // Le mixage, déplié par-dessus la grille (tiroir_mixage() d'outils/maquettes_compo.py) : la tête de la bande, puis
  // chaque place devient sa tranche, les places libres restent, et au bout les deux retours et le général. Il recouvre la
  // bande en places ; dans une grande fenêtre, la bande porte elle-même ces tranches et il ne s'ouvre pas.
  import { tick } from 'svelte';

  import { atelier } from '../../../etat/atelier.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { PLACES } from '../../zones/pistes/bande.svelte';
  import { ECART, MARGE, SOUS_LES_TRANCHES, TETE } from '../../zones/pistes/geometrie';
  import { deplacer } from '../../zones/pistes/gestes';
  import PlaceLibre from '../../zones/pistes/PlaceLibre.svelte';
  import Tete from '../../zones/pistes/Tete.svelte';
  import LesFuts from './futs/LesFuts.svelte';
  import { laPlusLongue, lignesDuBus, mesurerEnColonne } from './mesures';
  import Piste from './Piste.svelte';
  import Sorties from './Sorties.svelte';

  /** Une tranche du tiroir et un retour (TIROIR et les 78 de la planche) : une grande fenêtre les élargit. */
  const TRANCHE = 132;
  const RETOUR = 78;

  const places = $derived(atelier.places);
  const libres = $derived(Array.from({ length: PLACES - places.length }, (_, i) => places.length + 1 + i));
  const large = $derived(Math.max(modes.taille.tranche, TRANCHE));
  const hauteur = $derived(modes.taille.tiroirs.mixage.hauteur);
  // Les chaînes ne se montrent qu'en Expert (S214) : sans elles, le fader prend leur place.
  const chaine = $derived(modes.expert ? laPlusLongue(atelier.projet, places) : null);
  /** La forme d’une tranche : sa hauteur est celle du tiroir moins ses marges et sa tête. */
  const tranche = $derived(hauteur - 2 * MARGE[0] - SOUS_LES_TRANCHES - TETE - ECART);
  const forme = $derived(mesurerEnColonne(tranche, chaine));

  let rangee: HTMLElement | undefined = $state();
  /** ← et → vont à la tranche d'à côté ; avec Option, ils y mènent la piste. Les mêmes gestes que sur une place. */
  async function toucher(e: KeyboardEvent, tranche: number, place: number): Promise<void> {
    if (e.metaKey || e.ctrlKey) return;
    const sens = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (sens === 0) return;
    e.preventDefault();
    let vers = tranche;
    if (e.altKey) deplacer(tranche, place + sens);
    else {
      const voisine = atelier.trancheDe(place + sens);
      if (voisine === null) return;
      vers = voisine;
      if (modes.mode === 'compo') lieux.choisirPiste(voisine);
    }
    await tick();
    rangee?.querySelector<HTMLElement>(`[data-tranche="${vers}"] .choisir`)?.focus();
  }
</script>

<div class="mixage" style:padding="{MARGE[0]}px {MARGE[1]}px {MARGE[0] + SOUS_LES_TRANCHES}px" style:gap="{ECART}px">
  <Tete tiroir />
  {#if modes.mixeLesFuts}<LesFuts largeur={null} hauteur={tranche} />{:else}
    <div class="rangee" style:gap="{ECART}px" bind:this={rangee}>
      {#each places as tranche, i (tranche)}
        <div class="case" style:flex-basis="{large}px">
          <Piste {tranche} place={i + 1} large={null} {...forme} toucher={(e) => void toucher(e, tranche, i + 1)} />
        </div>
      {/each}
      {#each libres as place (place)}
        <div class="case" style:flex-basis="{large}px"><PlaceLibre {place} /></div>
      {/each}
      <Sorties large={false} course={forme.course} lignes={lignesDuBus(tranche, forme.course)} retour={RETOUR} />
    </div>
  {/if}
</div>

<style>
  .mixage {
    flex: 1;
    min-height: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
  }
  .rangee {
    flex: 1;
    min-height: 0;
    display: flex;
  }
  /* Une place, au plus large comme sur la planche : les huit se resserrent ensemble dans une petite fenêtre. */
  .case {
    flex: 0 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .case > :global(*) {
    flex: 1;
  }
</style>

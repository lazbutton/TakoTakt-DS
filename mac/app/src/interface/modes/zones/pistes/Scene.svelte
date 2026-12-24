<script lang="ts">
  // La scène sur laquelle tourne la boucle, et de quoi en prendre une autre. À l'arrêt elle change tout de suite ; en
  // lecture elle attend sa mesure (« morceau.depart »), et son nom le dit. Elle n'est pas au projet : rien à annuler.
  import { Icone, Menu } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { magasin } from '../../../etat/magasin.svelte';
  import { nombreDeScenes, nomDeScene } from '../../../lieux/jouer/gestes';
  import { COMPO_PISTES as T } from '../../../textes/compo-pistes';

  let bouton: HTMLElement | undefined = $state();
  let ouvert = $state(false);

  const combien = $derived(nombreDeScenes());
  // Celle du moteur, et non « lecture », qui ne se redit que quand le pas change : à l'arrêt, il ne change pas.
  const scene = $derived(Math.min(magasin.position?.scene ?? 0, combien - 1));
  const demandee = $derived(atelier.demandee);
  const dite = $derived(demandee === null ? nomDeScene(scene) : T.sceneAttend(nomDeScene(demandee)));
  const etiquette = $derived(
    demandee === null ? T.sceneDit(nomDeScene(scene)) : T.sceneAttendDit(nomDeScene(demandee)),
  );
  const noms = $derived(Array.from({ length: combien }, (_, i) => T.uneScene(i + 1, nomDeScene(i))));

  /** Une scène qui attend, redemandée, s'annule : c'est le moteur qui le fait. */
  function choisir(rang: number): void {
    if (rang !== scene || demandee !== null) magasin.envoyer({ type: 'scene', scene: rang });
  }
</script>

<button
  type="button"
  bind:this={bouton}
  aria-label={etiquette}
  aria-haspopup="listbox"
  aria-expanded={ouvert}
  disabled={!magasin.pret || atelier.ecoute !== null}
  onclick={() => (ouvert = !ouvert)}
>
  <span class="quoi">{T.scene}</span><span class={['nom', { attend: demandee !== null }]}>{dite}</span>
  <Icone nom="bas" taille={11} />
</button>
{#if ouvert && bouton !== undefined}
  <Menu
    etiquette={T.scenes}
    options={noms}
    choisi={demandee ?? scene}
    ancre={bouton}
    {choisir}
    fermer={(rendre) => {
      ouvert = false;
      if (rendre) bouton?.focus();
    }}
  />
{/if}

<style>
  button {
    height: 26px;
    padding: 0 9px;
    flex: none;
    display: flex;
    align-items: center;
    gap: 6px;
    border-radius: 8px;
    background: var(--releve);
    color: var(--legende);
  }
  button:hover:not(:disabled) {
    background: var(--survol);
  }
  .quoi {
    font-size: 11px;
    font-weight: 560;
  }
  .nom {
    max-width: 120px;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 11.5px;
    font-weight: 680;
    color: var(--texte);
    white-space: nowrap;
  }
  .attend {
    color: var(--citron);
  }
</style>

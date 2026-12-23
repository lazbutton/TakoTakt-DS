<script lang="ts">
  // Composer, en mode complet (composer_complet de outils/maquettes_grille.py) : la boucle entière dans un rouleau de
  // notes, ses voies, tout le pas, tout le motif. Les raccourcis qui valent où que soit le focus sont ici ; ceux du
  // rouleau, dans le sien. Le mode d'emploi : LISEZMOI.md.
  import { untrack } from 'svelte';

  import { Carte } from '../../composants/grille';
  import { atelier } from '../../etat/atelier.svelte';
  import { lieux } from '../../etat/lieux.svelte';
  import Panneau from './Panneau.svelte';
  import RouleauDeNotes from './RouleauDeNotes.svelte';
  import { rouleau } from './rouleau.svelte';
  import Tete from './Tete.svelte';

  /** Ce qui n'est pas aux rangées dans la hauteur du rouleau : les accords, les voies, les temps. */
  const AUTOUR = 110;
  const RANGEES_MIN = 120;
  let hauteur = $state(0);
  const rangees = $derived(Math.max(hauteur - AUTOUR, RANGEES_MIN));

  $effect(() => {
    const t = rouleau.tete;
    untrack(() => rouleau.suivreLaLecture(t));
  });
  $effect.pre(() => {
    void [rouleau.e.periode, rouleau.e.d];
    untrack(() => rouleau.revenir());
  });
  // La boucle dit quelle mesure regarder ; un contrôleur, quel pas il tient.
  $effect(() => {
    const m = lieux.mesure;
    untrack(() => rouleau.montrerLaMesure(m));
  });
  $effect(() => {
    const tenu = lieux.pasTenu;
    if (tenu !== null) untrack(() => rouleau.prendre(tenu.pas, tenu.rangee));
  });

  function touche(e: KeyboardEvent): void {
    if (e.defaultPrevented || lieux.feuille !== null || atelier.ecoute !== null || e.ctrlKey || e.altKey) return;
    if (e.target instanceof HTMLElement && e.target.matches('input, textarea')) return;
    const { e: editeur } = rouleau;
    if (!e.metaKey) {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      e.preventDefault();
      if (!e.repeat) editeur.effacer();
      return;
    }
    if (e.shiftKey) return;
    const faire = {
      c: () => editeur.copier(),
      x: () => editeur.couper(),
      v: () => editeur.coller(),
      d: () => editeur.dupliquer(),
      a: () => editeur.toutChoisir(),
    }[e.key.toLowerCase()];
    if (faire === undefined) return;
    e.preventDefault();
    if (e.repeat) return;
    faire();
    rouleau.montrer(editeur.ici);
  }
</script>

<svelte:window onkeydown={touche} />

<Carte souple marge="14px 16px 12px">
  <div class="lieu">
    <Tete />
    <div class="corps" bind:clientHeight={hauteur}>
      {#if hauteur > 0}
        <RouleauDeNotes hauteur={rangees} />
        <Panneau hauteur={rangees + AUTOUR - 2} />
      {/if}
    </div>
  </div>
</Carte>

<style>
  .lieu {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .corps {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: flex-start;
    gap: 18px;
  }
</style>

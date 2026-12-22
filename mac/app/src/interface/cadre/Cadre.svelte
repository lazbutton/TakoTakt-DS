<script lang="ts">
  // Le cadre de la fenêtre : la barre, la colonne des pistes, l'écran choisi, le dock (fenetre() des
  // maquettes) ; et les touches du Mac, qui jouent et commandent partout.
  import { TRANCHES } from '../../gen/registre';
  import { BATTERIE } from '../../modele';
  import { enTeinte } from '../composants';
  import { atelier } from '../etat/atelier.svelte';
  import { CADRE } from '../textes/cadre';
  import Annonces from './Annonces.svelte';
  import Barre from './Barre.svelte';
  import { DO_DU_DEPART, futDeLaTouche, noteDeLaTouche, octaveDeLaTouche } from './clavierMac';
  import Colonne from './Colonne.svelte';
  import DockPiste from './DockPiste.svelte';
  import { ecran, ecranDe } from './ecrans';
  import EntetePage from './EntetePage.svelte';
  import EntetePiste from './EntetePiste.svelte';
  import Vide from './Vide.svelte';

  const piste = $derived(atelier.page === 'piste');
  const nom = $derived(ecranDe(atelier.page, atelier.piste, atelier.onglet));
  const Ecran = $derived(ecran(nom));
  /** Une page sans piste est à la teinte de l'app. */
  const teinte = $derived(piste ? TRANCHES[atelier.piste]?.teinte : 'rose');

  const VELOCITE = 100;
  let premier = DO_DU_DEPART;
  /** Ce que joue chaque touche enfoncée : on a pu changer d'octave ou de piste depuis. */
  const tenues = new Map<string, () => void>(); // eslint-disable-line svelte/prefer-svelte-reactivity

  const COMMANDES: Readonly<Record<string, () => unknown>> = {
    n: () => atelier.nouveau(),
    o: () => atelier.ouvrir(),
    s: () => atelier.enregistrer(),
    S: () => atelier.enregistrerSous(),
    e: () => atelier.exporter(),
    z: () => atelier.annuler(),
    Z: () => atelier.refaire(),
  };

  const ecrit = (e: Event): boolean => e.target instanceof HTMLElement && e.target.matches('input, textarea');

  function enfoncer(e: KeyboardEvent): void {
    if (e.defaultPrevented || ecrit(e)) return;
    if (e.metaKey && !e.ctrlKey && !e.altKey) {
      const lettre = e.shiftKey ? e.key.toUpperCase() : e.key.toLowerCase();
      const commande = Object.hasOwn(COMMANDES, lettre) ? COMMANDES[lettre] : undefined;
      if (commande === undefined) return;
      e.preventDefault();
      if (!e.repeat || lettre.toLowerCase() === 'z') void commande();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === ' ') {
      // Un bouton ou un onglet où l'on est venu au clavier garde sa barre d'espace.
      if (e.target instanceof HTMLElement && e.target.closest('button') !== null) return;
      e.preventDefault();
      if (!e.repeat) atelier.basculerLecture();
      return;
    }
    if (jouer(e.code, e.repeat)) e.preventDefault();
  }

  /** Une touche qui joue ; rend vrai si c'en est une. */
  function jouer(code: string, repetee: boolean): boolean {
    const octave = octaveDeLaTouche(code, premier);
    if (octave !== null) {
      premier = octave;
      return true;
    }
    const tranche = atelier.piste;
    if (tranche === BATTERIE) {
      const fut = futDeLaTouche(code);
      if (fut === null) return false;
      if (repetee || tenues.has(code)) return true;
      atelier.jeu.frapper(fut, VELOCITE);
      tenues.set(code, () => atelier.jeu.lever(fut));
      return true;
    }
    const note = noteDeLaTouche(code, premier);
    if (note === null) return false;
    if (repetee || tenues.has(code)) return true;
    atelier.jeu.jouer(tranche, note, VELOCITE);
    tenues.set(code, () => atelier.jeu.relacher(note));
    return true;
  }

  function lever(e: KeyboardEvent): void {
    tenues.get(e.code)?.();
    tenues.delete(e.code);
    // macOS ne dit pas qu'une touche se lève tant que ⌘ est tenue : on lâche tout avec elle.
    if (e.key === 'Meta') toutLacher();
  }
  /** Touché à la souris, un bouton ne garde pas le focus : la barre d'espace reste à la lecture. Un menu
   * qu'il vient d'ouvrir garde le sien ; un choix fait dans ce menu ne le rend pas au bouton. */
  function rendreLeFocus(e: MouseEvent): void {
    const b = document.activeElement;
    if (e.detail === 0 || !(b instanceof HTMLButtonElement) || !(e.target instanceof Element)) return;
    if (b.contains(e.target) || (e.target.closest('[role=option]') !== null && b.role !== 'option')) b.blur();
  }

  function toutLacher(): void {
    tenues.clear();
    atelier.jeu.toutLacher();
  }
</script>

<svelte:window onkeydown={enfoncer} onkeyup={lever} onblur={toutLacher} onclick={rendreLeFocus} />

<div class="fenetre" style={enTeinte(teinte)}>
  <Barre />
  <div class="corps">
    <Colonne />
    <main>
      {#if piste}<EntetePiste />{/if}
      {#if Ecran}<Ecran />{:else}
        {#if !piste}<EntetePage titre={CADRE.pistes.mixage} />{/if}
        <Vide mot={CADRE.vides[nom as keyof typeof CADRE.vides]} />
      {/if}
    </main>
  </div>
  {#if piste}<DockPiste />{/if}
  <Annonces />
</div>

<style>
  .fenetre {
    position: relative;
    height: 100%;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: var(--facade);
  }
  .corps {
    flex: 1;
    min-height: 0;
    display: flex;
  }
  main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    padding: 0 14px 12px;
  }
</style>

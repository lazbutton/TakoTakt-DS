<script lang="ts">
  // La nouvelle fenêtre (fenetre() de outils/maquettes_grille_base.py) : la barre ; sous elle le lieu choisi, entre
  // la boucle et le dock quand c'est Composer, seul sinon ; les feuilles par-dessus, devant leur voile ; les
  // annonces ; et les touches du Mac, qui jouent et commandent partout, comme dans cadre/Cadre.svelte (recopiées :
  // l'ancien cadre ne se modifie pas).
  //
  // Un lieu est lieux/<nom>/Lieu.svelte, une feuille feuilles/<nom>/Feuille.svelte : ils se trouvent seuls
  // (trouver.ts). Le mode d'emploi : LISEZMOI.md.
  import { untrack } from 'svelte';

  import { BATTERIE } from '../../modele';
  import { DO_DU_DEPART, futDeLaTouche, noteDeLaTouche, octaveDeLaTouche } from '../cadre/clavierMac';
  import { enTeinte } from '../composants/grille';
  import { atelier } from '../etat/atelier.svelte';
  import { lieux } from '../etat/lieux.svelte';
  import { magasin } from '../etat/magasin.svelte';
  import { FENETRE } from '../textes/fenetre';
  import { exporter, importer } from './actions';
  import Annonces from './Annonces.svelte';
  import Barre from './Barre.svelte';
  import Boucle from './Boucle.svelte';
  import Dock from './Dock.svelte';
  import { Silences } from './silences';
  import { feuilleNommee, feuillePleine, lieuNomme } from './trouver';
  import Vide from './Vide.svelte';

  const Lieu = $derived(lieuNomme(lieux.montre));
  const feuille = $derived(lieux.feuille);
  const Feuille = $derived(feuille === null ? undefined : feuilleNommee(feuille.nom));
  const pleine = $derived(feuille !== null && feuillePleine(feuille.nom));

  // Ce que le menu de macOS demande, quand c'est cette fenêtre qui est montrée (ecrans/reglages/commandes.ts).
  $effect(() => {
    lieux.commande = (commande) => {
      switch (commande) {
        case 'importer':
          importer();
          return true;
        case 'exporter':
          exporter();
          return true;
        case 'reglages':
          lieux.ouvrirPardessus('reglages', { page: 'son' });
          return true;
        case 'apropos':
          lieux.ouvrirPardessus('reglages', { page: 'apropos' });
          return true;
        case 'controleurs':
          lieux.ouvrir('manettes');
          return true;
        case 'composer':
        case 'jouer':
        case 'sculpter':
        case 'mixer':
          lieux.aller(commande);
          return true;
        case 'mode':
          lieux.choisirMode(lieux.mode === 'simple' ? 'complet' : 'simple');
          return true;
        // Les écrans de l'ancienne interface n'existent pas ici : son menu les a, pas celui-ci.
        case 'son':
        case 'modulation':
        case 'effets':
        case 'pas':
        case 'sonotheque':
        case 'mixage':
          return true;
        default:
          return false;
      }
    };
    return () => (lieux.commande = null);
  });

  // Une feuille qui s'ouvre prend le focus : ses touches sont à elle, et Échap la ferme.
  let voile: HTMLElement | undefined = $state();
  $effect(() => {
    if (feuille !== null) untrack(() => voile?.focus());
  });

  // Revenu au projet sans rien choisir au départ : ce qu'on avait dit abandonner se redemandera.
  $effect(() => {
    if (feuille === null) atelier.reprendreLaPlace();
  });
  $effect(() => () => atelier.reprendreLaPlace());

  // Une note jouée sur une piste coupée se dit.
  const silences = new Silences(atelier);
  $effect(() => magasin.entendre(silences.prendre));
  $effect(() => silences.revenues(atelier.entendues));

  const VELOCITE = 100;
  let premier = DO_DU_DEPART;
  /** Ce que joue chaque touche enfoncée : on a pu changer d'octave ou de piste depuis. */
  const tenues = new Map<string, () => void>(); // eslint-disable-line svelte/prefer-svelte-reactivity

  const COMMANDES: Readonly<Record<string, () => unknown>> = {
    n: () => atelier.nouveau(),
    o: () => atelier.ouvrir(),
    s: () => atelier.enregistrer(),
    S: () => atelier.enregistrerSous(),
    e: () => exporter(),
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
    if (e.key === 'Escape' && lieux.feuille !== null) {
      e.preventDefault();
      lieux.fermer();
      return;
    }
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

<div class="grille fenetre" data-lieu={lieux.montre} data-mode={lieux.mode} style={enTeinte(lieux.teinte)}>
  <Barre reduite={pleine} />
  <main inert={feuille !== null}>
    {#if lieux.entoure}<Boucle />{/if}
    <div class="lieu">
      {#if Lieu}<Lieu />{:else}<Vide mot={FENETRE.vides.lieux[lieux.montre]} />{/if}
    </div>
    {#if lieux.entoure}<Dock />{/if}
  </main>
  {#if feuille !== null}
    <!-- Un clic sur le voile, hors de la feuille, la ferme ; au clavier, c'est Échap. -->
    <div
      class={['voile', { pleine }]}
      role="presentation"
      tabindex="-1"
      data-feuille={feuille.nom}
      bind:this={voile}
      onclick={(e) => {
        if (e.target === e.currentTarget && !pleine) lieux.fermer();
      }}
    >
      {#if Feuille}<Feuille />{:else}<div class="attente"><Vide mot={FENETRE.vides.feuille(feuille.nom)} /></div>{/if}
    </div>
  {/if}
  <Annonces />
</div>

<style>
  .fenetre {
    position: relative;
    height: 100%;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: var(--ecran);
  }
  main {
    flex: 1;
    min-height: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 14px 16px 16px;
  }
  .lieu {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .voile {
    position: absolute;
    z-index: 3;
    left: 0;
    right: 0;
    top: 52px;
    bottom: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: color-mix(in srgb, var(--nuit) 62%, transparent);
  }
  .voile:focus {
    outline: none;
  }
  /* Une feuille qui prend toute la fenêtre : pas de voile, l'écran lui-même. */
  .voile.pleine {
    align-items: stretch;
    justify-content: stretch;
    background: var(--ecran);
  }
  .attente {
    width: 560px;
    height: 240px;
    max-width: calc(100% - 24px);
    display: flex;
    border-radius: 18px;
    box-shadow: inset 0 0 0 1px var(--bord);
    overflow: hidden;
  }
  @media (max-height: 820px) {
    main {
      gap: 8px;
      padding: 10px 12px 12px;
    }
  }
</style>

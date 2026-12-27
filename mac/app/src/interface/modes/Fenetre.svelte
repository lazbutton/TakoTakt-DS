<script lang="ts">
  // La fenêtre à deux modes (fenetre2() d'outils/maquettes_compo.py) : la barre ; sous elle les zones du mode, chacune
  // à la place que dit la taille de la fenêtre (taille.ts) : la grille et le son côte à côte, les pistes dessous
  // (Compo) ; les scènes et le live, les mêmes pistes dessous (Live). Un tiroir se déplie par-dessus : ce qu'il
  // recouvre s'assombrit et ne se touche plus, le reste vit. Les feuilles s'ouvrent devant leur voile.
  //
  // Une zone est zones/<nom>/Zone.svelte, un tiroir tiroirs/<nom>/Tiroir.svelte, une feuille
  // feuilles/<nom>/Feuille.svelte : ils se trouvent seuls. Le mode d'emploi : LISEZMOI.md.
  import './teintes.css';

  import { untrack } from 'svelte';

  import { enTeinte } from '../composants/grille';
  import { atelier } from '../etat/atelier.svelte';
  import { futs } from '../etat/futs.svelte';
  import { lieux } from '../etat/lieux.svelte';
  import { magasin } from '../etat/magasin.svelte';
  import { modes, type Mode } from '../etat/modes.svelte';
  import { exporter, importer } from './actions';
  import Annonces from './Annonces.svelte';
  import { DO_DU_DEPART, futDeLaTouche, noteDeLaTouche, octaveDeLaTouche } from '../ecrans/morceau/clavierMac';
  import { Silences } from '../ecrans/morceau/silences';
  import { feuilleExperte, feuilleNommee, feuillePleine } from './feuilles';
  import Vide from './Vide.svelte';
  import { ouvrirLeDepart } from '../feuilles/depart/ouvrir';
  import { FENETRE } from '../textes/fenetre';
  import { MODES_TEXTES } from '../textes/modes';
  import Barre from './Barre.svelte';
  import { changerDePartie, entrerDansLeTiroir, noterLeFocus, Retour } from './clavier';
  import { BARRE } from './taille';
  import { tiroirExpert, tiroirNomme, zoneNommee, zonesPosees } from './trouver';
  import { ecriture } from './zones/grille/ecriture.svelte';

  const T = MODES_TEXTES;

  // La taille : dès l'arrivée, puis chaque fois qu'on tire la fenêtre. Le changement se dessine dans l'image même où
  // il arrive : rien ne saute.
  modes.mesurer(window.innerWidth, window.innerHeight);
  // Ce qui a de quoi se montrer : une zone d'un kit qui manque laisse celle de tous.
  modes.posees = zonesPosees();

  const zones = $derived(
    modes.zones.map((nom) => ({
      nom,
      Zone: zoneNommee(nom),
      place: modes.taille.zones[nom],
      couverte: modes.couverte(nom),
    })),
  );
  const tiroir = $derived(modes.tiroir);
  const Tiroir = $derived(tiroir === null ? undefined : tiroirNomme(tiroir));
  const place = $derived(modes.placeDuTiroir);
  const feuille = $derived(lieux.feuille);
  const Feuille = $derived(feuille === null ? undefined : feuilleNommee(feuille.nom));
  const pleine = $derived(feuille !== null && feuillePleine(feuille.nom));

  // Ce que le menu de macOS demande de ce que cette fenêtre montre ; le reste : modes/commandes.ts. Le menu montre ce
  // qu'on lui demande : une feuille ouverte se referme.
  function toutFermer(): void {
    atelier.finirEssai();
    // Une feuille peut en avoir une autre dessous (Réglages, ouvert du départ).
    lieux.fermer();
    lieux.fermer();
    modes.fermerTiroir();
  }
  function montrer(mode: Mode): void {
    toutFermer();
    modes.aller(mode);
  }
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
        case 'ipad':
          lieux.ouvrirPardessus('reglages', { page: 'ipad' });
          return true;
        case 'apropos':
          lieux.ouvrirPardessus('reglages', { page: 'apropos' });
          return true;
        case 'controleurs':
          lieux.ouvrir('manettes');
          return true;
        case 'composer':
          montrer('compo');
          return true;
        case 'jouer':
          montrer('live');
          return true;
        case 'sculpter':
          montrer('compo');
          // Le son d'un kit en grand, c'est la forme de la frappe ; le tiroir et tous ses réglages restent à Expert.
          if (atelier.kit && !modes.expert) futs.vue = 'forme';
          else modes.ouvrirTiroir('son');
          return true;
        case 'accords':
          montrer('compo');
          modes.ouvrirTiroir('accords');
          return true;
        case 'mixer':
          toutFermer();
          modes.deplierLeMixage();
          return true;
        case 'dupliquer':
          if (modes.mode === 'compo' && lieux.feuille === null && !modes.couverte('grille')) ecriture.dupliquer();
          return true;
        default:
          return false;
      }
    };
    return () => (lieux.commande = null);
  });

  // Une feuille qui s'ouvre prend le focus : ses touches sont à elle, et Échap la ferme. Ouverts au clavier, elle et un
  // tiroir le rendent en se fermant à ce qui les a ouverts.
  let boite: HTMLElement | undefined = $state();
  let voile: HTMLElement | undefined = $state();
  const [duTiroir, deLaFeuille] = [new Retour(), new Retour()];
  $effect.pre(() => {
    if (tiroir !== null) duTiroir.noter();
  });
  $effect.pre(() => {
    if (feuille !== null) deLaFeuille.noter();
  });
  $effect(() => {
    if (tiroir === null) duTiroir.rendre();
    else if (duTiroir.duClavier && boite !== undefined && untrack(() => feuille) === null) entrerDansLeTiroir(boite);
  });
  $effect(() => {
    if (feuille !== null) untrack(() => voile?.focus());
    else deLaFeuille.rendre();
  });

  // « Expert » (S200). Un tiroir ou une feuille qui ne sont qu'à lui se referment quand on le quitte, et ne s'ouvrent
  // pas sans lui. Ce qu'il cache part de la page ({#if modes.expert}) : si le focus y était venu au clavier, il
  // revient à l'interrupteur plutôt que de se perdre.
  $effect(() => {
    if (modes.expert) return;
    if (feuille !== null && feuilleExperte(feuille.nom)) lieux.fermer();
    if (tiroir !== null && tiroirExpert(tiroir)) modes.fermerTiroir();
  });
  let tenait: { quoi: Element; auClavier: boolean } | null = null;
  $effect.pre(() => {
    void modes.expert;
    const quoi = document.activeElement;
    tenait = quoi === null || quoi === document.body ? null : { quoi, auClavier: quoi.matches(':focus-visible') };
  });
  $effect(() => {
    void modes.expert;
    const perdu = tenait !== null && tenait.auClavier && !tenait.quoi.isConnected;
    tenait = null;
    if (perdu)
      untrack(() => boite)
        ?.querySelector<HTMLElement>('header [role=switch]')
        ?.focus();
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
    n: () => ouvrirLeDepart(),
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
    // ⌃Tab : d'une partie de la fenêtre à l'autre (clavier.ts). ⌥Tab et ⇧Tab vont d'un élément à l'autre, sans nous.
    if (e.key === 'Tab' && e.ctrlKey && !e.metaKey && !e.altKey && lieux.feuille === null && boite !== undefined) {
      e.preventDefault();
      changerDePartie(boite, e.shiftKey ? -1 : 1);
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && lieux.feuille !== null) {
      e.preventDefault();
      lieux.fermer();
      return;
    }
    if (e.key === 'Escape' && modes.tiroir !== null) {
      e.preventDefault();
      modes.fermerTiroir();
      return;
    }
    // Tab passe de Compo à Live, comme la gâchette de la DS. Dans une feuille, il reste au focus ; Maj + Tab aussi.
    if (e.key === 'Tab' && !e.shiftKey && lieux.feuille === null) {
      e.preventDefault();
      if (!e.repeat) modes.basculer();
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
    if (atelier.kit) {
      const fut = futDeLaTouche(code);
      if (fut === null) return false;
      if (repetee || tenues.has(code)) return true;
      atelier.jeu.frapper(tranche, fut, VELOCITE);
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

<svelte:window
  onkeydown={enfoncer}
  onkeyup={lever}
  onblur={toutLacher}
  onclick={rendreLeFocus}
  onresize={() => modes.mesurer(window.innerWidth, window.innerHeight)}
  onstorage={(e) => modes.relireExpert(e.key)}
/>

<div
  class="grille fenetre modes"
  data-fenetre="modes"
  data-mode={modes.mode}
  data-bande={modes.taille.bande}
  data-mesures={modes.taille.mesures}
  data-expert={modes.expert ? 'oui' : 'non'}
  data-fut-choisi={futs.choisi}
  style={enTeinte(modes.teinte)}
  bind:this={boite}
  onfocusin={(e) => noterLeFocus(e.currentTarget, e)}
>
  <Barre reduite={pleine} />
  <main inert={feuille !== null}>
    {#each zones as z (z.nom)}
      <section
        class={['zone', { libre: tiroir !== null && !z.couverte }]}
        data-zone={z.nom}
        aria-label={T.zones[z.nom]}
        inert={z.couverte}
        style:left="{z.place.x}px"
        style:top="{z.place.y}px"
        style:width="{z.place.largeur}px"
        style:height="{z.place.hauteur}px"
      >
        {#if z.Zone}<z.Zone />{:else}<Vide mot={T.vides[z.nom]} />{/if}
      </section>
    {/each}
    {#if tiroir !== null && place !== null}
      <!-- Sous la barre, que son ombre ne touche pas. Un clic hors du tiroir, sur ce qu'il assombrit, le replie ; au
           clavier, c'est Échap. -->
      <div class="dessous">
        <div class="ombre" role="presentation" onclick={() => modes.fermerTiroir()}></div>
        <section
          class="tiroir"
          data-tiroir={tiroir}
          aria-label={T.tiroirs.nom(tiroir)}
          style:left="{place.x}px"
          style:top="{place.y - BARRE}px"
          style:width="{place.largeur}px"
          style:height="{place.hauteur}px"
        >
          {#if Tiroir}<Tiroir />{:else}<Vide mot={T.tiroirs.vide(tiroir)} />{/if}
        </section>
      </div>
    {/if}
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
  }
  /* Chaque zone à sa place, comptée du coin de la fenêtre : elle s'y dessine, sans rien recalculer. */
  .zone,
  .tiroir {
    position: absolute;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
  }
  /* Chaque zone a son calque : ce qui change dans l'une, ou dans la barre, ne fait pas relire les autres. Sans lui, une
     couleur changée dans la barre d'une fenêtre de 2560 × 1440 coûtait 2 ms de dessin. */
  .zone {
    will-change: transform;
  }
  /* Ce qu'un tiroir ne recouvre pas reste devant ce qu'il assombrit. */
  .zone.libre {
    z-index: 2;
  }
  /* Tout ce qui est sous la barre : l'ombre du tiroir s'y arrête. */
  .dessous {
    position: absolute;
    z-index: 1;
    left: 0;
    right: 0;
    top: 52px;
    bottom: 0;
    overflow: hidden;
  }
  .ombre {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--nuit) 50%, transparent);
  }
  .tiroir {
    border-radius: 14px;
    background: var(--facade);
    box-shadow:
      0 -24px 60px color-mix(in srgb, var(--nuit) 70%, transparent),
      inset 0 0 0 1px var(--bord);
    overflow: hidden;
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
</style>

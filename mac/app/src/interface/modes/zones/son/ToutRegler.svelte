<script lang="ts">
  // Tout du pas et du motif, dans un volet à gauche du panneau du son : ce que le panneau n'a pas la place de montrer
  // (répéter une note, l'élan, le décalage, la glisse, la note elle-même, verrouiller n'importe quel réglage ; la
  // longueur au pas près, ce que joue la piste, si elle suit les accords, sa transposition). C'est le panneau de Composer
  // complet (lieux/composer-complet/Panneau.svelte), tel quel : il règle les pas choisis dans la grille, tous d'autant.
  //
  // Un popover : un calque de zone ne laisse rien passer devant la grille. Il ne prend rien au reste, qui vit dessous.
  import { onMount, untrack } from 'svelte';

  import { BATTERIE } from '../../../../modele';
  import { NOMBRES } from '../../../../gen/registre';
  import { BoutonNu, Cap } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import Panneau from '../../../lieux/composer-complet/Panneau.svelte';
  import { rouleau } from '../../../lieux/composer-complet/rouleau.svelte';
  import { COMPO_SON as T } from '../../../textes/compo-son';
  import { ecriture } from '../grille/ecriture.svelte';
  import { detail } from './detail.svelte';

  /** Assez pour toutes ses rangées, huit pour le pas et dix pour le motif (cinq et cinq pour un fût) : aucune page à
   * tourner. */
  const hauteur = $derived(atelier.piste === BATTERIE ? 400 : 604);
  const LARGEUR = 288 + 2 * 8;
  const ECART = 8;

  const la = $derived(modes.taille.zones.son);
  let boite: HTMLElement | undefined = $state();
  let duClavier = false;

  onMount(() => {
    const e = document.activeElement;
    // Ouvert au clavier, il prend le focus et le rendra.
    duClavier = e instanceof HTMLElement && e.matches('button:focus-visible');
    boite?.showPopover();
    if (duClavier) boite?.querySelector<HTMLElement>('button')?.focus();
    return () => (detail.ouvert = false);
  });
  function fermer(): void {
    detail.ouvert = false;
    // Le bouton du motif a pu laisser sa place à celui du pas.
    if (duClavier) boite?.closest('section')?.querySelector<HTMLElement>('[data-tout-regler] button')?.focus();
  }

  // Les pas choisis dans la grille sont ceux qu'on règle ici. On n'en tient aucun : le premier qui joue.
  $effect(() => {
    const { choisis, presente } = ecriture;
    void atelier.piste;
    untrack(() => {
      if (!presente) return void (detail.ouvert = false);
      if (choisis.length === 0) {
        const { grille } = ecriture;
        const premier = grille.pas.findIndex((p, i) => i % NOMBRES.pas < grille.longueur && grille.actif(p));
        ecriture.choisirCeux([Math.max(premier, 0)]);
        return;
      }
      const { e } = rouleau;
      const ids = choisis.map((rang) =>
        atelier.piste === BATTERIE ? e.idA(rang % NOMBRES.pas, Math.floor(rang / NOMBRES.pas)) : e.idA(rang, 0),
      );
      if (ids.join() !== e.choisis.join()) e.choisirCeux(ids);
    });
  });
  // Un tiroir le recouvrirait à moitié.
  $effect(() => {
    if (modes.couverte('son') || modes.couverte('grille')) detail.ouvert = false;
  });

  /** Échap ferme le volet avant de lâcher le pas. Une saisie, un menu ou une feuille ouverts gardent la leur. */
  function toucher(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || lieux.feuille !== null) return;
    if (
      e.target instanceof Element &&
      (e.target.matches('input') || (e.target.closest('[popover]') ?? boite) !== boite)
    )
      return;
    e.preventDefault();
    e.stopPropagation();
    fermer();
  }
</script>

<svelte:window onkeydowncapture={toucher} />

<div
  class="detail"
  popover="manual"
  role="group"
  aria-label={T.detail.titre}
  data-detail
  bind:this={boite}
  style:left="{la.x - LARGEUR - ECART}px"
  style:top="{la.y}px"
  style:width="{LARGEUR}px"
>
  <div class="tete">
    <Cap>{T.detail.titre}</Cap>
    <span class="ressort"></span>
    <BoutonNu icone="croix" etiquette={T.detail.fermer} cote={22} taille={13} onclick={fermer} />
  </div>
  <Panneau {hauteur} />
</div>

<style>
  .detail {
    position: fixed;
    inset: auto;
    margin: 0;
    padding: 8px;
    border: 0;
    box-sizing: border-box;
    border-radius: 14px;
    background: var(--survol);
    color: inherit;
    box-shadow:
      0 12px 34px color-mix(in srgb, var(--nuit) 65%, transparent),
      inset 0 0 0 1px var(--creux);
  }
  .tete {
    height: 24px;
    padding: 0 4px 6px 6px;
    display: flex;
    align-items: center;
  }
  .ressort {
    flex: 1;
  }
</style>

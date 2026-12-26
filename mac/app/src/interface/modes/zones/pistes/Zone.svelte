<script lang="ts">
  // La bande des pistes (pistes2() d'outils/maquettes_compo.py) : huit places, comme les huit boutons du bas et les huit
  // faders de l'APC mini, puis le général. On y choisit une piste (en Live, on la coupe), on l'écoute seule, on règle ce
  // que disent « Les faders », on en ajoute une, on la déplace en la glissant ; un clic droit ouvre son menu. Dans une
  // grande fenêtre (modes.taille.bande), chaque place porte sa tranche, et les retours et le général suivent
  // (bande_tranches()) : ce sont les tranches du tiroir du mixage (tiroirs/mixage/). Le mode d'emploi : LISEZMOI.md.
  import { tick } from 'svelte';

  import { SEUIL } from '../../../composants/gestes';
  import { Carte, Repere } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { regarder } from '../../../etat/regarder.svelte';
  import { COMPO_PISTES as T } from '../../../textes/compo-pistes';
  import LesFuts from '../../tiroirs/mixage/futs/LesFuts.svelte';
  import { BUS_PLUS_HAUTS, DEUX_COLONNES, laPlusLongue, mesurer, mesurerEnColonne } from '../../tiroirs/mixage/mesures';
  import Piste from '../../tiroirs/mixage/Piste.svelte';
  import Sorties from '../../tiroirs/mixage/Sorties.svelte';
  import { bande, PLACES } from './bande.svelte';
  import General from './General.svelte';
  import { disposer, ECART, ecartee, MARGE, pasDesPlaces, placeGlissee, SOUS_LES_TRANCHES } from './geometrie';
  import { deplacer } from './gestes';
  import Menu from './Menu.svelte';
  import Place from './Place.svelte';
  import PlaceLibre from './PlaceLibre.svelte';
  import Tete from './Tete.svelte';

  const t = $derived(modes.taille);
  const d = $derived(disposer(t));
  const pas = $derived(pasDesPlaces(t));
  const places = $derived(atelier.places);
  const libres = $derived(Array.from({ length: PLACES - places.length }, (_, i) => places.length + 1 + i));
  const reperes = $derived(lieux.manettes.apc && lieux.manettes.reperes && lieux.manettes.basAuxFuts !== true);
  const bas = $derived(lieux.manettes.bas);
  const repere = $derived(bas === undefined || bas.role === 'choisir' ? T.reperes : T.reperesBas(bas.role, bas.garde));
  const enTranches = $derived(t.bande === 'tranches');
  // Les chaînes ne se montrent qu'en Expert (S214) : sans elles, null, et rien ne se calcule d'elles.
  const chaine = $derived(enTranches && modes.expert ? laPlusLongue(atelier.projet, places) : null);
  const hauteurDesTranches = $derived(d.hauteur - SOUS_LES_TRANCHES);
  /** Une fenêtre étroite et haute donne des tranches sans place pour deux colonnes. */
  const deuxColonnes = $derived(enTranches && d.largeur >= DEUX_COLONNES);
  const large = $derived(deuxColonnes ? mesurer(d.largeur, hauteurDesTranches, chaine) : null);
  const colonne = $derived(enTranches && !deuxColonnes ? mesurerEnColonne(hauteurDesTranches, chaine) : null);
  // Le moteur ne calcule les spectres que le temps où des tranches en montrent.
  const voitLesSpectres = $derived(!modes.mixeLesFuts && (large?.spectre ?? 0) > 0);
  regarder(() => ({ spectres: voitLesSpectres }));
  /** La piste du menu a pu s'en aller sous lui (⌘Z). */
  const menu = $derived(bande.menu !== null && places.includes(bande.menu) ? bande.menu : null);

  // --- Glisser une place -------------------------------------------------------------------------------

  /** L'appui, tant qu'il n'a pas bougé : on ne sait pas encore si c'est un clic. */
  let appui: { readonly tranche: number; readonly x: number } | null = null;
  let glisse = $state.raw<{ readonly tranche: number; readonly de: number; readonly dx: number } | null>(null);
  const vers = $derived(glisse === null ? 0 : placeGlissee(glisse.de, glisse.dx, pas, places.length));
  /** Le clic qui suit un glissé n'en est pas un. */
  let vientDeGlisser = false;

  function prendre(e: PointerEvent, tranche: number): void {
    vientDeGlisser = false;
    if (e.button !== 0 || e.ctrlKey) return;
    appui = { tranche, x: e.clientX };
  }
  function mener(e: PointerEvent): void {
    if (appui === null) return;
    const dx = e.clientX - appui.x;
    const de = atelier.placeDe(appui.tranche);
    // La piste s'en est allée pendant qu'on la tenait, ou le bouton s'est levé hors de la fenêtre.
    if (de === null || (e.buttons & 1) === 0) return renoncer();
    if (glisse === null && Math.abs(dx) < 2 * SEUIL) return;
    glisse = { tranche: appui.tranche, de, dx };
  }
  function lacher(): void {
    if (glisse !== null) {
      deplacer(glisse.tranche, vers);
      vientDeGlisser = true;
    }
    renoncer();
  }
  function renoncer(): void {
    appui = null;
    glisse = null;
  }
  function pendant(e: KeyboardEvent): void {
    if (glisse === null || e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    vientDeGlisser = true;
    renoncer();
  }
  /** Où se dessine cette place pendant qu'on en glisse une. */
  function decalage(tranche: number, place: number): string | undefined {
    if (glisse === null) return undefined;
    const x = tranche === glisse.tranche ? glisse.dx : ecartee(place, glisse.de, vers) * pas;
    return `translateX(${x}px)`;
  }

  // --- Au clavier ------------------------------------------------------------------------------------------

  let rangee: HTMLElement | undefined = $state();
  const viser = async (tranche: number): Promise<void> => {
    await tick();
    rangee?.querySelector<HTMLElement>(`[data-tranche="${tranche}"] .choisir`)?.focus();
  };
  /** ← et → vont à la place d'à côté ; avec Option, ils y mènent la piste ; Maj + F10 ouvre son menu. */
  function toucher(e: KeyboardEvent, tranche: number, place: number): void {
    if (e.metaKey || e.ctrlKey) return;
    if (e.key === 'F10' && e.shiftKey) {
      e.preventDefault();
      bande.menu = tranche;
      return;
    }
    const sens = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (sens === 0) return;
    e.preventDefault();
    if (e.altKey) {
      deplacer(tranche, place + sens);
      void viser(tranche);
      return;
    }
    const voisine = atelier.trancheDe(place + sens);
    if (voisine === null) return;
    if (modes.mode === 'compo') lieux.choisirPiste(voisine);
    void viser(voisine);
  }
</script>

<svelte:window
  onpointermove={mener}
  onpointerup={lacher}
  onpointercancel={renoncer}
  onblur={renoncer}
  onkeydowncapture={pendant}
/>

<Carte souple marge="{MARGE[0]}px {MARGE[1]}px {MARGE[0] + (enTranches ? SOUS_LES_TRANCHES : 0)}px">
  <div class="bande" style:gap="{ECART}px">
    <Tete />
    {#if modes.mixeLesFuts && enTranches}
      <LesFuts largeur={t.fenetre[0] - 2 * t.marge - 2 * MARGE[1]} hauteur={hauteurDesTranches} />
    {:else}
      <div class="rangee" style:gap="{ECART}px">
        <div class={['places', { glisse: glisse !== null }]} style:gap="{ECART}px" bind:this={rangee}>
          {#each places as tranche, i (tranche)}
            <div class={['porte', { menee: glisse?.tranche === tranche }]} style:transform={decalage(tranche, i + 1)}>
              {#if !enTranches}
                <Place
                  {tranche}
                  place={i + 1}
                  {d}
                  prendre={(e) => prendre(e, tranche)}
                  toucher={(e) => toucher(e, tranche, i + 1)}
                  glissee={() => vientDeGlisser}
                />
              {:else}
                <Piste
                  {tranche}
                  place={i + 1}
                  {large}
                  {...colonne}
                  largeur={d.largeur}
                  hauteur={hauteurDesTranches}
                  prendre={(e) => prendre(e, tranche)}
                  toucher={(e) => toucher(e, tranche, i + 1)}
                  glissee={() => vientDeGlisser}
                  ouvrirLeMenu={() => (bande.menu = tranche)}
                />
              {/if}
            </div>
          {/each}
          {#each libres as place (place)}
            <PlaceLibre {place} d={enTranches ? { largeur: d.largeur, hauteur: hauteurDesTranches } : d} />
          {/each}
          {#if reperes}<Repere texte={repere} bas />{/if}
        </div>
        {#if !enTranches}
          <General {d} />
        {:else}
          <Sorties large hauteur={hauteurDesTranches + BUS_PLUS_HAUTS} retour={t.retour} />
        {/if}
      </div>
    {/if}
  </div>
</Carte>
{#if menu !== null}{#key menu}<Menu tranche={menu} fermer={() => (bande.menu = null)} />{/key}{/if}

<style>
  .bande {
    height: 100%;
    display: flex;
    flex-direction: column;
  }
  .rangee,
  .places {
    display: flex;
  }
  .rangee {
    min-height: 0;
  }
  .places {
    position: relative;
    flex: none;
  }
  .porte {
    flex: none;
    border-radius: 12px;
  }
  .glisse .porte {
    transition: transform 0.12s ease-out;
  }
  .glisse .menee {
    z-index: 1;
    transition: none;
    box-shadow: 0 10px 28px color-mix(in srgb, var(--nuit) 70%, transparent);
  }
</style>

<script lang="ts" module>
  export const expert = true;
</script>

<script lang="ts">
  // La feuille des sons en grand (grille/SonsComplet.png, sons_complet() des maquettes) : en Expert seulement, par
  // « The map » de la petite feuille, et par « Vary » à huit et « Cross » du son en grand. Les familles et les caractères, les tuiles, la carte des sons, Varier et
  // Croiser sur le même écran. Elle prend toute la place sous la barre, qui reste entière : la boucle se lance et
  // s'arrête d'ici. Les gestes (écouter sans charger, choisir, annuler) sont ceux de la petite feuille (ChoixDeSon),
  // Varier, Croiser et « Garder » ceux de la Sonothèque. Le mode d'emploi : LISEZMOI.md.
  import { onDestroy, onMount, tick, untrack } from 'svelte';

  import { CARACTERES, sorteDe, type Sorte } from '../../../modele';
  import { Bouton, Cap, Carte, enTeinte, Icone, Touche, type NomIcone } from '../../composants/grille';
  import { RAYON, sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
  import { atelier } from '../../etat/atelier.svelte';
  import { lieux } from '../../etat/lieux.svelte';
  import { nomDuSon } from '../../etat/vues';
  import { SONOTHEQUE } from '../../textes/sonotheque';
  import { SONS_COMPLET as T } from '../../textes/sons-complet';
  import { SONS_FEUILLE } from '../../textes/sons-feuille';
  import { ChoixDeSon, COLONNES } from '../sons/choix.svelte';
  import Familles from '../sons/Familles.svelte';
  import Tuiles from '../sons/Tuiles.svelte';
  import CarteDesSons from './CarteDesSons.svelte';
  import Croiser from './Croiser.svelte';
  import Curseur from './Curseur.svelte';
  import LeSon from './LeSon.svelte';
  import Varier from './Varier.svelte';

  const choix = new ChoixDeSon();
  const ICONES_DES_SORTES: Readonly<Record<Sorte, NomIcone>> = {
    accords: 'clavier',
    basse: 'vague',
    arpege: 'haut',
    melodie: 'note',
    batterie: 'grille',
  };

  const tranche = $derived(atelier.piste);
  const aLaPlace = $derived(T.pour(tranche, nomDuSon(atelier.projet, tranche), atelier.nomDe(tranche)));
  const vide = $derived(
    choix.rayon === 'miens' && choix.comptes.miens === 0 ? SONS_FEUILLE.rienAMoi : SONS_FEUILLE.rien,
  );

  let champ = $state<HTMLInputElement>();
  let feuille = $state<HTMLElement>();
  /** La largeur de la colonne de droite : étroite, « Garder » perd ses mots. */
  let droite = $state(662);
  const nbSons = $derived(
    sonotheque.entrees.filter(
      (e) => (e.son.famille === 'kits') === sonotheque.kits && sonotheque.placesCarte.has(e.son.id),
    ).length,
  );

  // « Mes sons » ont pu changer depuis que l'app est ouverte.
  sonotheque.relire();
  /** Ce pour quoi on l'a ouverte : « varier » (le dé), « croiser » (Sculpter), ou rien. */
  const pour = untrack(() => lieux.feuille?.pour);
  let arriveeCroiser = $state(pour === 'croiser');
  let arriveeVarier = $state(pour === 'varier');
  choix.commencer(pour);

  let pisteVue = untrack(() => atelier.piste);
  $effect(() => {
    const t = atelier.piste;
    untrack(() => {
      if (t === pisteVue) return;
      pisteVue = t;
      sonotheque.rendre();
      arriveeCroiser = false;
      arriveeVarier = false;
      choix.commencer(null);
    });
  });

  // Ouverte pour croiser, c'est le point qui prend la main (Croiser.svelte) ; sinon la recherche.
  onMount(
    () =>
      void tick().then(() => {
        if (pour !== 'croiser') champ?.focus();
      }),
  );
  onDestroy(() => sonotheque.rendre());

  /** Le nombre de tuiles par rangée, tel que la feuille les range : les flèches haut et bas en sautent autant. */
  function parRangee(): number {
    const grille = feuille?.querySelector<HTMLElement>('.milieu .tout [role="group"]');
    return grille ? getComputedStyle(grille).gridTemplateColumns.split(' ').length : 3;
  }

  /** La feuille entière, recherche comprise : ses touches. La barre, hors d'elle, garde les siennes. */
  function touche(e: KeyboardEvent): void {
    if (e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    const cible = e.target;
    if (cible instanceof Element && cible !== document.body && cible.closest('[data-feuille]') === null) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      choix.annuler();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const rangee = choix.cible === 'variations' ? COLONNES : parRangee();
      choix.deplacer(e.key === 'ArrowDown' ? rangee : -rangee);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      // Une recherche commencée garde ses flèches, sauf « droite » au bout du texte.
      if (cible instanceof HTMLInputElement && cible.value !== '' && !auBout(cible, e.key)) return;
      e.preventDefault();
      choix.deplacer(e.key === 'ArrowRight' ? 1 : -1);
    } else if (e.key === 'Enter') {
      // « Fermer », une famille gardent leur Entrée ; partout ailleurs elle choisit.
      if (cible instanceof HTMLButtonElement && !cible.matches('[data-son], [data-variation]')) return;
      e.preventDefault();
      if (!e.repeat) void choix.choisir();
    }
  }
  const auBout = (c: HTMLInputElement, touche: string): boolean =>
    touche === 'ArrowRight' && c.selectionStart === c.value.length && c.selectionEnd === c.value.length;

  /** La recherche garde le focus, clics compris ; la carte, le point et les réglettes le prennent. La barre de
   * défilement des tuiles reste à la souris. */
  function garderLeFocus(e: MouseEvent): void {
    const cible = e.target;
    if (!(cible instanceof Element) || cible === champ) return;
    if (cible.closest('[data-garde-focus]') !== null || cible.classList.contains('tout')) return;
    e.preventDefault();
    champ?.focus();
  }
</script>

<svelte:window onkeydown={touche} />

<!-- Le geste à la souris ne fait que laisser le focus à la recherche. -->
<div
  class="complet"
  role="dialog"
  aria-label={T.nom}
  tabindex="-1"
  style={enTeinte(atelier.teinteDe(tranche) ?? undefined)}
  bind:this={feuille}
  onmousedown={garderLeFocus}
>
  <header>
    <span class="piste">
      <Icone nom={ICONES_DES_SORTES[sorteDe(atelier.projet, tranche) ?? 'melodie']} taille={16} epaisseur={1.8} />
    </span>
    <h2>{T.titre}</h2>
    <span class="place">{aLaPlace}</span>
    <span class="ressort"></span>
    <Touche>{T.fleches.haut}</Touche>
    <Touche>{T.fleches.bas}</Touche>
    <span class="legende">{T.ecouter}</span>
    <Touche largeur={26}>{T.fleches.entree}</Touche>
    <span class="legende">{T.choisirDit}</span>
    <Bouton hauteur={34} onclick={() => choix.annuler()}>{T.fermer}</Bouton>
  </header>

  <div class="corps">
    <Carte marge="12px 8px">
      <div class="gauche">
        <Familles
          rayon={choix.rayon}
          comptes={choix.comptes}
          kits={choix.kits}
          choisir={(r) => choix.choisirRayon(r)}
        />
        <span class="cap"><Cap>{T.sonCaractere}</Cap></span>
        <div class="caracteres" role="group" aria-label={T.caracteres}>
          {#each CARACTERES as c (c)}
            {const allume = $derived(choix.caracteres.includes(c))}
            <button
              type="button"
              class={{ allume }}
              data-caractere={c}
              aria-pressed={allume}
              onclick={() => choix.basculerCaractere(c)}
            >
              {SONOTHEQUE.caractere.noms[c]}
            </button>
          {/each}
        </div>
      </div>
    </Carte>

    <Carte marge="12px">
      <div class="milieu">
        <label class="cherche">
          <Icone nom="chercher" taille={15} />
          <span class="cache">{T.recherche}</span>
          <input
            type="text"
            bind:this={champ}
            value={choix.recherche}
            placeholder={T.exemple}
            spellcheck="false"
            autocomplete="off"
            oninput={(e) => choix.chercher(e.currentTarget.value)}
          />
        </label>
        <Tuiles
          liste={choix.liste}
          tenue={choix.tenue}
          ecoutee={choix.ecoutee?.son.id ?? null}
          viser={choix.courante?.son.id ?? null}
          {vide}
          ecouter={(e) => void choix.ecouter(e)}
          choisir={(e) => void choix.ecouter(e).then(() => choix.choisir())}
        />
      </div>
    </Carte>

    <Carte souple marge="14px">
      <div class="droite" bind:clientWidth={droite}>
        <LeSon {choix} largeur={droite} />
        <div class="titre-carte">
          <Cap>{T.carte}</Cap>
          <span class="legende">{T.voisins(nbSons)}</span>
          <span class="ressort"></span>
          <span class="legende">{T.autour}</span>
          <Curseur
            nom="rayon"
            etiquette={T.rayon}
            texte={T.pourcent(sonotheque.rayon)}
            valeur={sonotheque.rayon}
            min={RAYON.min}
            max={RAYON.max}
            largeur={90}
            changer={(v) => (sonotheque.rayon = v)}
          />
        </div>
        <div class="carte-hote"><CarteDesSons {choix} /></div>
        <div class="melanges">
          <Varier {choix} arrivee={arriveeVarier} />
          <Croiser {choix} arrivee={arriveeCroiser} />
        </div>
      </div>
    </Carte>
  </div>
</div>

<style>
  /* Elle couvre tout ce que le voile de la fenêtre laisse sous la barre. */
  .complet {
    flex: 1;
    align-self: stretch;
    min-width: 0;
    box-sizing: border-box;
    padding: 14px 16px 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    background: var(--ecran);
    outline: none;
  }
  header {
    flex: none;
    height: 40px;
    display: flex;
    align-items: center;
    gap: 14px;
    white-space: nowrap;
  }
  .piste {
    width: 30px;
    height: 30px;
    flex: none;
    border-radius: 9px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--piste);
    color: var(--encre);
  }
  h2 {
    margin: 0;
    font-size: 22px;
    font-weight: 740;
    letter-spacing: -0.01em;
    color: var(--blanc);
  }
  .place {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    font-weight: 500;
    color: var(--legende);
  }
  .ressort {
    flex: 1;
  }
  .legende {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .corps {
    flex: 1;
    min-height: 0;
    display: flex;
    gap: 12px;
  }
  .gauche {
    width: 180px;
    height: 100%;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  /* La colonne des familles est celle de la petite feuille, aux mesures de cette planche. */
  .gauche :global(nav) {
    width: auto;
    flex: 0 1 auto;
  }
  .gauche :global(nav button) {
    height: 30px;
  }
  .cap {
    margin: 21px 6px 0;
    display: flex;
    flex: none;
  }
  .caracteres {
    margin: 11px 4px 0;
    display: flex;
    flex-wrap: wrap;
    flex: none;
    gap: 6px;
  }
  .caracteres button {
    height: 26px;
    flex: none;
    padding: 0 10px;
    border-radius: 13px;
    display: flex;
    align-items: center;
    background: var(--panneau);
    color: var(--second);
    font-size: 12px;
    font-weight: 620;
  }
  .caracteres button:hover:not(.allume) {
    background: var(--releve);
  }
  .caracteres button.allume {
    background: var(--piste);
    color: var(--encre);
  }
  .milieu {
    width: 502px;
    height: 100%;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  /* Les tuiles de la petite feuille, trois par rangée et un peu plus basses, comme sur la planche. */
  .milieu :global(.tout [role='group']) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .milieu :global(.tout .tuile) {
    height: 88px;
    contain-intrinsic-size: auto 88px;
  }
  .cherche {
    height: 36px;
    flex: none;
    box-sizing: border-box;
    padding: 0 12px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    gap: 9px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
    color: var(--legende);
  }
  .cache {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  input {
    flex: 1;
    min-width: 0;
    background: none;
    border: 0;
    outline: 0;
    font: inherit;
    font-size: 13px;
    color: var(--texte);
  }
  input::placeholder {
    color: var(--discret);
  }
  .droite {
    height: 100%;
    min-height: 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .titre-carte {
    flex: none;
    height: 18px;
    display: flex;
    align-items: center;
    gap: 8px;
    white-space: nowrap;
  }
  /* La carte a la hauteur de la planche, et se tasse dans une fenêtre basse. */
  .carte-hote {
    flex: 0 1 424px;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .melanges {
    flex: none;
    display: flex;
    gap: 10px;
    min-width: 0;
  }
  /* Une grande fenêtre donne ce qui reste à la carte. */
  @media (min-height: 920px) {
    .carte-hote {
      flex-grow: 1;
    }
  }
  @media (max-height: 820px) {
    .complet {
      gap: 8px;
      padding: 10px 12px 12px;
    }
  }
  /* Plus étroite que la planche : les colonnes de gauche se resserrent, la droite garde sa place. */
  @media (max-width: 1399px) {
    .gauche {
      width: 164px;
    }
    .milieu {
      width: 462px;
    }
    .corps {
      gap: 10px;
    }
  }
  @media (max-width: 1299px) {
    .milieu {
      width: 316px;
    }
    .milieu :global(.tout [role='group']) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .droite :global(.croiser) {
      width: 236px;
    }
  }
</style>

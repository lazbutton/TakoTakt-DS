<script lang="ts">
  // L'écran Effets d'une piste : ses huit emplacements reliés par le fil, chaque effet en module, et la
  // bibliothèque des effets par familles. Tout vient du registre : facade.ts, chaine.ts, dessins.ts.
  import { tick } from 'svelte';

  import { NOMBRES } from '../../../gen/registre';
  import { lireCible } from '../../../modele';
  import { nouveauGeste } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { regarder } from '../../etat/regarder.svelte';
  import { EFFETS as T } from '../../textes/effets';
  import { deplacer, poser, premierLibre, retirer, type Chaine } from './chaine';
  import { moduleDe } from './facade';
  import { Glisser, type Cible, type Tenu } from './glisser.svelte';
  import Libre from './Libre.svelte';
  import Module from './Module.svelte';
  import Rayon from './Rayon.svelte';

  const EMPLACEMENTS = Array.from({ length: NOMBRES.emplacements }, (_, i) => i);
  const tranche = $derived(atelier.piste);
  const piste = $derived(atelier.projet.pistes[tranche]);
  const chaine = $derived<Chaine>(piste?.effets ?? []);
  const coteDs = $derived(atelier.valeur({ tranche, rang: 0, id: 'piste.cote' }) < 0.5);
  const nomDe = (sorte: string): string => moduleDe(sorte)?.nom ?? sorte;

  // Le spectre ne se calcule que pour un Égaliseur, les LFO que pour un fil qui mène un effet.
  const egalise = $derived(chaine.some((e) => e?.sorte === 'egaliseur'));
  const menes = $derived(
    (piste?.son.fils ?? []).some(
      (f) => f !== null && moduleDe(lireCible(f.cible).id.split('.')[0] ?? '') !== undefined,
    ),
  );
  regarder(() => ({ spectres: egalise, sondes: menes ? tranche : undefined }));

  // --- La taille -------------------------------------------------------------------------------------------

  // La grille prend ce que la bibliothèque laisse ; ses deux rangées se partagent le reste. La façade d'un
  // module prend ses 134 points (plus 5 de charnière), son écran le reste : 125 dans la maquette.
  const FACADE = 139;
  // Dans une fenêtre basse, les cellules et la bibliothèque se serrent, et ce qu'elles rendent va aux dessins : la
  // façade ne garde que ses deux rangées de 55.
  const FACADE_BASSE = 118;
  const BASSE = 560;
  const ECART = 10;
  let entier = $state(642);
  let largeur = $state(0);
  let haut = $state(0);
  const basse = $derived(entier < BASSE);
  const rangee = $derived((haut - ECART) / 2);
  const hauteur = $derived(Math.max(44, rangee - (basse ? FACADE_BASSE : FACADE)));

  // Le fil : d'un écran au suivant, puis il revient au début de la rangée du dessous.
  const cellule = $derived((largeur - 3 * ECART) / 4);
  const milieu = $derived(hauteur / 2);
  const retour = $derived(`M${largeur - 6} ${milieu}H${largeur + 5}V${rangee + 5}H-6V${rangee + ECART + milieu}H6`);

  // --- Les pages -------------------------------------------------------------------------------------------

  let pages = $state.raw<Readonly<Record<string, number>>>({});
  const cle = (rang: number, sorte: string): string => `${tranche}:${rang}:${sorte}`;

  // --- Les gestes ------------------------------------------------------------------------------------------

  /** Le focus suit ce qu'on a déplacé ou retiré, quand il était dans la chaîne. */
  async function suivre(selecteur: string, fait: () => void): Promise<void> {
    const avec = document.activeElement?.closest('[data-emplacement]') !== null;
    fait();
    if (!avec) return;
    await tick();
    document.querySelector<HTMLElement>(selecteur)?.focus();
  }

  function deplacerDe(de: number, vers: number): void {
    const o = deplacer(tranche, chaine, de, vers);
    if (o !== null) void suivre(`[data-poignee="${vers}"]`, () => atelier.faire(o, nouveauGeste()));
  }

  function retirerDe(rang: number): void {
    void suivre(`[data-emplacement="${rang}"] button`, () => atelier.faire(retirer(tranche, rang), nouveauGeste()));
  }

  /** Poser un effet de la bibliothèque : à cette place, à la place de ce qui y est. */
  function poserIci(rang: number, sorte: string): void {
    const avant = chaine[rang];
    atelier.faire(poser(tranche, rang, sorte), nouveauGeste());
    if (avant) atelier.annoncer(T.remplace(nomDe(avant.sorte), nomDe(sorte)));
  }

  function ajouter(sorte: string): void {
    const libre = premierLibre(chaine);
    if (libre === null) atelier.annoncer(T.plein, true);
    else poserIci(libre, sorte);
  }

  function lacher(t: Tenu, cible: Cible): void {
    if (cible === null) return;
    if (t.depuis === null) {
      if (typeof cible === 'number') poserIci(cible, t.sorte);
    } else if (cible === 'bibliotheque') retirerDe(t.depuis);
    else deplacerDe(t.depuis, cible);
  }

  const glisser = new Glisser(lacher);

  function touche(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || glisser.tenu === null) return;
    e.preventDefault();
    glisser.annuler();
  }
</script>

<svelte:window
  onpointermove={glisser.bouger}
  onpointerup={glisser.lever}
  onpointercancel={() => glisser.annuler()}
  onblur={() => glisser.annuler()}
  onkeydown={touche}
/>

<div class={['effets', { basse }]} role="region" aria-label={T.ecran} bind:clientHeight={entier}>
  <div class="grille" role="group" aria-label={T.chaine} bind:clientWidth={largeur} bind:clientHeight={haut}>
    {#if largeur > 0 && haut > 0}
      <svg class="fil" width={largeur + 20} height={haut} viewBox="-10 0 {largeur + 20} {haut}" aria-hidden="true">
        {#each [0, 1] as r (r)}
          {#each [1, 2, 3] as k (k)}
            <rect x={k * (cellule + ECART) - 15} y={r * (rangee + ECART) + milieu - 1} width="20" height="2" rx="1" />
          {/each}
        {/each}
        <path d={retour} />
      </svg>
      {#each EMPLACEMENTS as rang (`${tranche}:${rang}`)}
        {const effet = $derived(chaine[rang])}
        <div
          class={['place', { vise: glisser.cible === rang, tire: glisser.tenu?.depuis === rang }]}
          data-emplacement={rang}
          role="group"
          aria-label={T.emplacement(rang + 1)}
        >
          {#if effet}
            <Module
              {tranche}
              {rang}
              {effet}
              son={piste?.son}
              {hauteur}
              page={pages[cle(rang, effet.sorte)] ?? 0}
              choisirPage={(p) => (pages = { ...pages, [cle(rang, effet.sorte)]: p })}
              {glisser}
              deplacer={(vers) => deplacerDe(rang, vers)}
              retirerIci={() => retirerDe(rang)}
            />
          {:else}
            <Libre {rang} vise={glisser.cible === rang} choisir={(s) => poserIci(rang, s)} />
          {/if}
        </div>
      {/each}
    {/if}
  </div>
  <Rayon {glisser} {ajouter} {coteDs} serre={basse} />
  {#if glisser.tenu}
    <div class="porte" style:left="{glisser.tenu.x + 12}px" style:top="{glisser.tenu.y + 10}px" aria-hidden="true">
      {nomDe(glisser.tenu.sorte)}
    </div>
  {/if}
</div>

<style>
  .effets {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .basse :global(.plaque) {
    padding-block: 4px 5px;
  }
  .grille {
    position: relative;
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    grid-template-rows: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .fil {
    position: absolute;
    left: -10px;
    top: 0;
    overflow: visible;
    pointer-events: none;
  }
  .fil rect {
    fill: color-mix(in srgb, var(--piste) 80%, var(--ecran));
  }
  .fil path {
    fill: none;
    stroke: color-mix(in srgb, var(--piste) 80%, var(--ecran));
    stroke-width: 2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .place {
    position: relative;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    border-radius: 11px;
  }
  /* Là où l'effet tomberait. */
  .vise {
    outline: 1.5px dashed var(--piste);
    outline-offset: 2px;
  }
  .tire {
    opacity: 0.55;
  }
  .porte {
    position: fixed;
    z-index: 10;
    padding: 4px 10px;
    border-radius: 7px;
    background: var(--releve);
    box-shadow:
      inset 0 0 0 1.5px var(--piste),
      0 8px 24px var(--nuit);
    font-size: 12px;
    font-weight: 600;
    pointer-events: none;
  }
</style>

<script lang="ts">
  // Le déroulé (deroule() des maquettes) : le morceau d'un bout à l'autre, ses scènes à leur durée, où l'on en est.
  // Toucher une scène la choisit (sa carte est à droite) ; la glisser la déplace, et l'ordre qu'on entend suit. Au
  // clavier : les flèches vont de scène en scène, Maj et une flèche déplacent celle qui a le focus ; Échap rend le
  // glissé. Lancer une scène se fait dans la matrice.
  //
  // Déplacée pendant qu'elle joue, une scène ne fait pas suivre la lecture : le moteur ne connaît que son rang, et ce
  // qui prend ce rang se met à jouer, à la même mesure.
  import { Cap, enTeinte } from '../../composants/grille';
  import { atelier } from '../../etat/atelier.svelte';
  import { dureeDuMorceau, live, mesuresDuMorceau } from '../../etat/live.svelte';
  import { auMorceau, valeurDe } from '../../../modele';
  import { JOUER } from '../../textes/jouer';
  import { JOUER_COMPLET } from '../../textes/jouer-complet';
  import { COLONNES, joueDansLaScene } from '../jouer/colonnes';
  import { deplacerLaScene, nombreDeScenes, nomDeScene } from '../jouer/gestes';
  import { blocs, destination, ordreApres } from './scene';

  interface Props {
    /** La scène choisie, et si on l'a choisie soi-même (elle se voit alors). */
    choisie: number;
    choisieVue: boolean;
    choisir: (rang: number) => void;
    /** Une scène a été déplacée à ce rang. */
    deplacee: (vers: number) => void;
  }
  let { choisie, choisieVue, choisir, deplacee }: Props = $props();

  const T = JOUER_COMPLET.deroule;
  /** Au-dessous, on ne glisse pas : on choisit. */
  const SEUIL = 4;
  const PISTES = COLONNES.slice(0, 5);

  const n = $derived(nombreDeScenes());
  const total = $derived(mesuresDuMorceau(atelier.projet));
  const tempo = $derived(valeurDe(atelier.projet, auMorceau('morceau.tempo')));
  const moment = $derived(live.moment);
  const joue = $derived(moment.quoi !== 'arret');
  const mesuresParRang = $derived(Array.from({ length: n }, (_, k) => blocs(atelier.projet, [k])[0]?.mesures ?? 0));

  let bande: HTMLElement | undefined = $state();
  let glisse = $state<{ de: number; x0: number; dx: number; pris: boolean; pointeur: number } | null>(null);
  /** Un clic suit la levée d'un glissé : il ne doit pas choisir. */
  let avale = false;

  /** Les mesures parcourues par le glissé, et le rang où il mène. */
  const parcouru = $derived.by(() => {
    if (glisse === null || bande === undefined) return 0;
    return (glisse.dx / Math.max(bande.clientWidth, 1)) * total;
  });
  const vers = $derived(glisse === null || !glisse.pris ? null : destination(mesuresParRang, glisse.de, parcouru));
  const ordre = $derived(
    glisse !== null && vers !== null ? ordreApres(n, glisse.de, vers) : Array.from({ length: n }, (_, k) => k),
  );
  /** Dans l'ordre qu'on aurait en lâchant ; rangés par leur rang, pour que le bouton d'une scène ne change pas. */
  const places = $derived(blocs(atelier.projet, ordre).sort((a, b) => a.rang - b.rang));
  /** Celui qu'on tient suit la souris, depuis sa place d'avant. */
  const depart = $derived(
    glisse === null
      ? 0
      : (blocs(
          atelier.projet,
          Array.from({ length: n }, (_, k) => k),
        )[glisse.de]?.debut ?? 0),
  );

  const pc = (mesures: number): string => `${((mesures / Math.max(total, 1)) * 100).toFixed(4)}%`;
  const secondes = (debut: number): number => (debut * 240) / tempo;

  function prendre(e: PointerEvent & { currentTarget: HTMLElement }, rang: number): void {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    avale = false;
    glisse = { de: rang, x0: e.clientX, dx: 0, pris: false, pointeur: e.pointerId };
  }
  function bouger(e: PointerEvent): void {
    if (glisse === null || e.pointerId !== glisse.pointeur) return;
    const dx = e.clientX - glisse.x0;
    glisse = { ...glisse, dx, pris: glisse.pris || Math.abs(dx) >= SEUIL };
  }
  function lever(e: PointerEvent): void {
    if (glisse === null || e.pointerId !== glisse.pointeur) return;
    const g = glisse;
    const v = vers;
    glisse = null;
    if (!g.pris) return;
    avale = true;
    if (v !== null && v !== g.de) deplacer(g.de, v);
    else choisir(g.de);
  }
  function rendre(): void {
    if (glisse === null) return;
    avale = glisse.pris;
    glisse = null;
  }
  function deplacer(de: number, v: number): void {
    deplacerLaScene(de, v);
    deplacee(v);
  }

  function touche(e: KeyboardEvent & { currentTarget: HTMLElement }, rang: number): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const sens = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (sens === 0) return;
    e.preventDefault();
    const v = rang + sens;
    if (v < 0 || v >= n) return;
    if (e.shiftKey) deplacer(rang, v);
    // La scène déplacée porte le même bouton, à son nouveau rang ; sinon on passe à la voisine.
    const ici = bande;
    void Promise.resolve().then(() => {
      const b = ici?.querySelector(`[data-bloc="${v}"]`);
      if (b instanceof HTMLElement) b.focus();
    });
  }
</script>

<svelte:window
  onkeydown={(e) => {
    if (e.key === 'Escape' && glisse !== null) {
      e.preventDefault();
      rendre();
    }
  }}
  onblur={rendre}
/>

<div class="deroule">
  <div class="titre">
    <Cap>{T.titre}</Cap>
    <span class="mot" data-compte>{T.compte(n, total, JOUER.morceau.duree(dureeDuMorceau(atelier.projet)))}</span>
    <span class="ressort"></span>
    <span class="mot">{T.aide}</span>
  </div>
  <div class="bande" role="group" aria-label={T.nom} bind:this={bande}>
    {#each places as b (b.rang)}
      {const nom = $derived(nomDeScene(b.rang))}
      {const tenu = $derived(glisse !== null && glisse.pris && glisse.de === b.rang)}
      {const ici = $derived(joue && moment.scene === b.rang && glisse === null)}
      <button
        type="button"
        class={['bloc', { ici, tenu, choisi: choisieVue && choisie === b.rang }]}
        data-bloc={b.rang}
        data-nom={nom}
        aria-label={T.scene(b.rang + 1, nom, b.mesures, T.temps(secondes(b.debut)))}
        aria-pressed={choisie === b.rang}
        style:left={tenu ? `calc(${pc(depart)} + ${glisse?.dx ?? 0}px)` : pc(b.debut)}
        style:width="calc({pc(b.mesures)} - 4px)"
        onpointerdown={(e) => prendre(e, b.rang)}
        onpointermove={bouger}
        onpointerup={lever}
        onpointercancel={rendre}
        onlostpointercapture={rendre}
        onclick={(e) => {
          // Une touche (Entrée, Espace) donne un clic sans appui.
          if (avale && e.detail !== 0) avale = false;
          else choisir(b.rang);
        }}
        onkeydown={(e) => touche(e, b.rang)}
      >
        <span class="haut">
          <span class="nom">{nom}</span>
          <span class="temps">{T.temps(secondes(b.debut))}</span>
        </span>
        <span class="pistes">
          {#each PISTES as c (c.rang)}
            <span class={['trait', { joue: joueDansLaScene(atelier.projet, c, b.rang) }]} style={enTeinte(c.teinte)}
            ></span>
          {/each}
        </span>
      </button>
      {#if (joue || moment.mesure > 1 || moment.scene > 0) && moment.scene === b.rang && glisse === null}
        <span
          class={['curseur', { arret: !joue }]}
          style:left="calc({pc(b.debut)} + ({pc(b.mesures)} - 4px) * {moment.avance.toFixed(4)})"
        ></span>
      {/if}
    {/each}
  </div>
</div>

<style>
  .deroule {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .titre {
    height: 14px;
    display: flex;
    align-items: center;
    gap: 10px;
    white-space: nowrap;
  }
  .ressort {
    flex: 1;
  }
  .mot {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .bande {
    position: relative;
    height: 48px;
  }
  .bloc {
    position: absolute;
    top: 0;
    height: 48px;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 7px 10px 8px;
    overflow: hidden;
    border-radius: 9px;
    background: var(--panneau);
    text-align: left;
    container-type: inline-size;
    touch-action: none;
    cursor: grab;
  }
  .bloc:hover {
    background: var(--releve);
  }
  .ici,
  .ici:hover {
    background: color-mix(in srgb, var(--vert) 28%, var(--panneau));
  }
  .choisi {
    box-shadow: inset 0 0 0 1.5px var(--bord);
  }
  .tenu {
    z-index: 1;
    cursor: grabbing;
    outline: 2px solid var(--blanc);
    outline-offset: -2px;
  }
  .haut {
    width: 100%;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 6px;
    white-space: nowrap;
  }
  .nom {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12.5px;
    font-weight: 700;
    color: var(--blanc);
  }
  .temps {
    font-size: 10.5px;
    font-weight: 550;
    color: var(--legende);
  }
  /* Une scène courte dans un long morceau : le nom d'abord. */
  @container (max-width: 88px) {
    .temps {
      display: none;
    }
  }
  .pistes {
    width: 100%;
    display: flex;
    gap: 3px;
  }
  .trait {
    flex: 1;
    height: 3px;
    border-radius: 1.5px;
    background: var(--releve);
  }
  .trait.joue {
    background: var(--piste);
  }
  .curseur {
    position: absolute;
    z-index: 2;
    top: -3px;
    width: 2px;
    height: 54px;
    border-radius: 1px;
    background: var(--vert);
    pointer-events: none;
  }
  .curseur.arret {
    background: var(--eteint);
  }
</style>

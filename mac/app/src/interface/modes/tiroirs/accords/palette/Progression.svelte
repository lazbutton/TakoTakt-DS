<script lang="ts">
  // La progression, un accord après l'autre. Un clic le choisit et le fait entendre ; glisser le déplace (une barre
  // blanche dit où il tombera) ; tirer son bord droit l'allonge, et la boucle suit. Au clavier : les flèches
  // choisissent, avec Option elles déplacent, avec Maj elles allongent d'un temps ; Suppr retire.
  import { NOMBRES } from '../../../../../gen/registre';
  import type { Reglages } from '../../../../../modele';
  import { Bouton, nouveauGeste } from '../../../../composants/grille';
  import { SEUIL } from '../../../../composants/gestes';
  import { nomDeLAccord } from '../../../../etat/accords';
  import { ACCORDS } from '../../../../textes/accords';
  import { ajouter, choisir, deplacer, durer, dureeDe, ecouterLeChoisi, prochain, retirer } from './actions';
  import { dureeTiree, rangDuDepot } from './gestes';

  let { accords, choisi }: { accords: readonly Reglages[]; choisi: number } = $props();

  const T = ACCORDS.progression;
  /** Au-delà, les accords se serrent : ils peuvent être seize. */
  const serre = $derived(accords.length > 8);
  const pleine = $derived(accords.length >= NOMBRES.accords);
  const enClair = (temps: number): string => (temps % 4 === 0 ? T.mesures(temps / 4) : T.temps(temps));

  let rangee: HTMLElement | undefined = $state();
  const pads = (): HTMLElement[] => [...(rangee?.querySelectorAll<HTMLElement>('[data-accord]') ?? [])];

  interface Glisse {
    readonly rang: number;
    readonly x: number;
    /** Le bord : on allonge ; sinon on déplace. */
    readonly bord: boolean;
    readonly geste: number;
    readonly duree: number;
    readonly largeur: number;
    readonly milieux: readonly number[];
    /** Ce qu'on a bougé ; null : pas encore assez pour que ce soit un glissé. */
    readonly dx: number | null;
  }
  let glisse = $state.raw<Glisse | null>(null);
  const deplace = $derived(glisse !== null && !glisse.bord && glisse.dx !== null ? glisse : null);
  const tire = $derived(glisse !== null && glisse.bord && glisse.dx !== null ? glisse : null);
  const vers = $derived(
    deplace === null ? null : rangDuDepot(deplace.milieux, deplace.rang, deplace.x + (deplace.dx ?? 0)),
  );
  /** Où se dessine la barre : au bord de l'accord dont celui-ci prendrait la place. */
  const barre = $derived.by(() => {
    if (deplace === null || vers === null || vers === deplace.rang) return null;
    const la = pads()[vers];
    return la === undefined ? null : vers < deplace.rang ? la.offsetLeft - 5 : la.offsetLeft + la.offsetWidth + 3;
  });

  function appuyer(e: PointerEvent & { currentTarget: HTMLElement }, rang: number): void {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    glisse = {
      rang,
      x: e.clientX,
      bord: e.target instanceof Element && e.target.closest('.bord') !== null,
      geste: nouveauGeste(),
      duree: dureeDe(accords[rang] ?? {}),
      largeur: e.currentTarget.offsetWidth,
      milieux: pads().map((p) => {
        const r = p.getBoundingClientRect();
        return r.x + r.width / 2;
      }),
      dx: null,
    };
    if (rang !== choisi) choisir(rang);
  }
  function bouger(e: PointerEvent): void {
    if (glisse === null) return;
    const dx = e.clientX - glisse.x;
    if (glisse.dx === null && Math.abs(dx) < SEUIL) return;
    glisse = { ...glisse, dx };
    if (glisse.bord) durer(glisse.rang, dureeTiree(glisse.duree, dx), glisse.geste);
  }
  function lever(): void {
    const g = glisse;
    const ou = vers;
    glisse = null;
    if (g === null) return;
    if (g.dx === null) ecouterLeChoisi();
    else if (!g.bord && ou !== null) deplacer(g.rang, ou);
  }

  /** L'accord choisi garde le focus : la touche suivante est pour lui. */
  function suivre(): void {
    requestAnimationFrame(() => pads()[choisi]?.focus());
  }
  function touche(e: KeyboardEvent, rang: number): void {
    if (e.metaKey || e.ctrlKey) return;
    const sens = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (sens !== undefined) {
      const place = rang + sens;
      if (e.shiftKey) durer(rang, dureeDe(accords[rang] ?? {}) + sens);
      else if (e.altKey) deplacer(rang, place);
      else if (place >= 0 && place < accords.length) {
        choisir(place);
        ecouterLeChoisi();
      }
    } else if (e.key === 'Delete' || e.key === 'Backspace') retirer(rang);
    else if (e.key === 'Enter') {
      choisir(rang);
      ecouterLeChoisi();
    } else return;
    e.preventDefault();
    suivre();
  }
</script>

<div class={['progression', { serre }]} role="group" aria-label={T.titre} bind:this={rangee}>
  {#each accords as a, rang (rang)}
    {const nom = $derived(nomDeLAccord(a))}
    {const duree = $derived(enClair(dureeDe(a)))}
    <!-- Un div, pas un bouton : il garde le focus après un clic, et ses touches avec. -->
    <div
      role="button"
      tabindex={rang === choisi ? 0 : -1}
      data-accord={rang}
      class={{ accord: true, choisi: rang === choisi, deplace: deplace?.rang === rang }}
      style:transform={deplace?.rang === rang ? `translateX(${deplace.dx ?? 0}px)` : undefined}
      style:width={tire?.rang === rang ? `${Math.max(tire.largeur + (tire.dx ?? 0), 40)}px` : undefined}
      aria-label={T.accord(rang + 1, nom, duree)}
      aria-pressed={rang === choisi}
      onpointerdown={(e) => appuyer(e, rang)}
      onpointermove={bouger}
      onpointerup={lever}
      onpointercancel={() => (glisse = null)}
      onkeydown={(e) => touche(e, rang)}
    >
      <span class="nom">{nom}</span><span class="duree">{duree}</span>
      <span class="bord"></span>
    </div>
  {/each}
  {#if barre !== null}<span class="barre" style:left="{barre}px"></span>{/if}
  <Bouton
    icone="plus"
    hauteur={36}
    corps={13}
    disabled={pleine}
    etiquette={pleine ? T.pleine(NOMBRES.accords) : T.ajouterQuoi(prochain().nom)}
    title={pleine ? T.pleine(NOMBRES.accords) : T.ajouterQuoi(prochain().nom)}
    onclick={(e) => ajouter(e.altKey)}
  >
    {T.ajouter}
  </Bouton>
</div>

<style>
  .progression {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .accord {
    position: relative;
    height: 36px;
    box-sizing: border-box;
    flex: 0 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 14px;
    border-radius: 10px;
    background: color-mix(in srgb, var(--piste) 22%, var(--panneau));
    white-space: nowrap;
    cursor: grab;
    touch-action: none;
  }
  .accord:hover {
    background: color-mix(in srgb, var(--piste) 32%, var(--panneau));
  }
  .nom {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 15px;
    font-weight: 720;
    color: color-mix(in srgb, var(--blanc) 50%, var(--piste));
  }
  .duree {
    font-size: 11px;
    font-weight: 600;
    color: color-mix(in srgb, var(--blanc) 20%, var(--piste));
  }
  .choisi,
  .choisi:hover {
    background: var(--piste);
  }
  .choisi span {
    color: var(--encre);
  }
  .deplace {
    z-index: 1;
    opacity: 0.85;
    cursor: grabbing;
  }
  .bord {
    position: absolute;
    right: 0;
    top: 0;
    bottom: 0;
    width: 12px;
    cursor: ew-resize;
  }
  .bord::after {
    content: '';
    position: absolute;
    right: 4px;
    top: 10px;
    bottom: 10px;
    width: 2px;
    border-radius: 1px;
    background: currentColor;
    opacity: 0;
  }
  .accord:hover .bord::after {
    opacity: 0.6;
  }
  .barre {
    position: absolute;
    top: -3px;
    bottom: -3px;
    width: 2px;
    border-radius: 1px;
    background: var(--blanc);
    pointer-events: none;
  }
  .serre {
    gap: 4px;
  }
  .serre .accord {
    padding: 0 9px;
  }
  .serre .nom {
    font-size: 13px;
  }
  .serre .duree {
    display: none;
  }
</style>

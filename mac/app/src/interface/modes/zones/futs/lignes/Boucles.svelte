<script lang="ts">
  // La fin de la boucle de chaque fût, quand elle tombe dans ce qu'on voit : une poignée blanche, avec son compte. Tirée,
  // elle allonge ou raccourcit au pas près ; allonger redit ce qu'on entendait (bouclerLeFut, zones/grille/gestes.ts).
  import { NOMBRES } from '../../../../../gen/registre';
  import { nouveauGeste } from '../../../../composants/grille';
  import type { Motif } from '../../../../ecrans/pas/motifs';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { futs } from '../../../../etat/futs.svelte';
  import { FUTS } from '../../../../textes/futs';
  import { FUTS_LIGNES as T } from '../../../../textes/futs-lignes';
  import { ecriture } from '../../grille/ecriture.svelte';
  import { ecartAvant, sousLaMain, xDe, yDe } from '../../grille/geometrie';
  import { bouclerLeFut } from '../../grille/gestes';
  import { poseListe } from '../../grille/pose.svelte';
  import { PAS_A_L_ECRAN } from '../../../../etendue';

  /** De chaque côté de son trait, en points. */
  const COTE = 12;
  const d = $derived(ecriture.disposition);
  /** Celles qu'on voit. Au bord droit de ce qu'on voit, une poignée ne se montre que sous la main. */
  const poignees = poseListe(() => {
    const { xs, pw } = ecriture.disposition;
    return Array.from({ length: NOMBRES.futs }, (_, f) => f).flatMap((f) => {
      const pas = ecriture.grille.longueurDe(f);
      const c = pas - ecriture.debut;
      if (c <= 0 || c > xs.length) return [];
      const auBord = c === xs.length;
      const x = auBord ? xDe(ecriture.disposition, c - 1) + pw + 4 : xDe(d, c) - ecartAvant(d, c) / 2;
      // Ce qu'elle prend de chaque côté : jamais plus du quart d'un pas, qui doit toujours se toucher.
      const cote = Math.min((auBord ? 4 : ecartAvant(d, c) / 2) + pw / 4, COTE);
      // Celle du motif, comme les autres fûts : un trait suffit, le compte vient sous la main.
      return [{ f, pas, x, auBord, propre: pas !== ecriture.grille.longueur, cote }];
    });
  });

  let tenue: { f: number; geste: number; avant: Motif; depuis: number; gauche: number } | null = $state.raw(null);

  function boucler(f: number, longueur: number, geste: number, avant?: Motif, depuis?: number): void {
    const o = bouclerLeFut(ecriture.grille, f, longueur, avant, depuis);
    if (o !== null) atelier.faire(o, geste);
  }
  function prendre(e: PointerEvent & { currentTarget: HTMLElement }, f: number): void {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    futs.choisir(f);
    const g = ecriture.grille;
    const gauche = e.currentTarget.parentElement?.getBoundingClientRect().left ?? 0;
    tenue = { f, geste: nouveauGeste(), avant: g.pas, depuis: g.longueurDe(f), gauche };
  }
  function bouger(e: PointerEvent): void {
    if (tenue === null) return;
    const x = e.clientX - tenue.gauche;
    // La fin la plus proche : avant la moitié d'un pas, la fin est à sa gauche.
    const { c } = sousLaMain(d, NOMBRES.futs, x, 0);
    const fin = c + (x > xDe(d, c) + d.pw / 2 ? 1 : 0);
    boucler(tenue.f, Math.max(ecriture.debut + fin, 1), tenue.geste, tenue.avant, tenue.depuis);
  }
  const lacher = (): void => void (tenue = null);

  let geste = 0;
  function touche(e: KeyboardEvent, f: number, pas: number): void {
    const dp = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (dp === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) geste = nouveauGeste();
    boucler(f, pas + dp, geste);
  }
</script>

{#each poignees.v as p (p.f)}
  <div
    class={['poignee', { auBord: p.auBord, propre: p.propre, tient: tenue?.f === p.f }]}
    role="slider"
    tabindex="0"
    aria-label={T.boucle(FUTS.nom(p.f), p.pas)}
    aria-valuemin="1"
    aria-valuemax={PAS_A_L_ECRAN}
    aria-valuenow={p.pas}
    aria-valuetext={T.pas(p.pas)}
    aria-orientation="horizontal"
    data-boucle={p.f}
    data-aide="futs-lignes-boucle"
    style:left="{p.x - p.cote}px"
    style:width="{p.cote + (p.auBord ? COTE : p.cote)}px"
    style:--cote="{p.cote}px"
    style:top="{yDe(d, p.f) - 1}px"
    style:height="{d.ph + 2}px"
    onpointerdown={(e) => prendre(e, p.f)}
    onpointermove={bouger}
    onpointerup={lacher}
    onpointercancel={lacher}
    onlostpointercapture={lacher}
    onkeydown={(e) => touche(e, p.f, p.pas)}
  >
    <span class="trait"></span>
    <span class="compte">{p.pas}</span>
  </div>
{/each}

<style>
  .poignee {
    position: absolute;
    cursor: ew-resize;
    touch-action: none;
    z-index: 3;
  }
  .poignee:focus {
    outline: none;
  }
  .trait {
    position: absolute;
    left: calc(var(--cote) - 1.5px);
    top: 0;
    width: 3px;
    height: 100%;
    border-radius: 2px;
    background: var(--blanc);
  }
  .compte {
    position: absolute;
    left: calc(var(--cote) + 5px);
    top: 50%;
    /* Son compte est posé sur le pas d'après, qui se touche toujours. */
    pointer-events: none;
    height: 16px;
    padding: 0 5px;
    display: flex;
    align-items: center;
    transform: translateY(-50%);
    border-radius: 5px;
    background: var(--blanc);
    color: var(--nuit);
    font-size: 10px;
    font-weight: 780;
  }
  .poignee:focus-visible .compte {
    outline: 2px solid var(--piste);
    outline-offset: 2px;
  }
  /* La boucle finit là où finit ce qu'on voit : rien à dire, mais de quoi la raccourcir. */
  .auBord:not(.tient, :hover, :focus-visible) .trait {
    background: var(--creux);
    width: 2px;
  }
  .auBord:not(.tient, :hover, :focus-visible) .compte,
  .poignee:not(.propre, .tient, :hover, :focus-visible) .compte {
    display: none;
  }
</style>

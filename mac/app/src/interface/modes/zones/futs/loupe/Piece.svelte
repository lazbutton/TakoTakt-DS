<script lang="ts">
  // La loupe (S311 ; loupe() d'outils/maquettes_batterie/ecrans.js) : à gauche, le fût et ses cinq voies ; au milieu, ses
  // frappes en grand, une toile ; à droite, Shape, Idea et Clear. Ce qu'elle montre et ses gestes : loupe.svelte.ts.
  import { enTeinte, Icone, Toile } from '../../../../composants/grille';
  import { choixParTouche } from '../../../../composants/gestes';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { futs, VOIES_DES_FUTS } from '../../../../etat/futs.svelte';
  import { modeleDe } from '../../../../ecrans/batterie/fut';
  import { NOMS_MODELES, reglage } from '../../../../../gen/registre';
  import { FUTS } from '../../../../textes/futs';
  import { FUTS_LOUPE as T } from '../../../../textes/futs-loupe';
  import { dessinerLaLoupe, type DonneesDeLoupe } from './dessin';
  import { loupe } from './loupe.svelte';
  import Tete from './Tete.svelte';

  const t = $derived(loupe.taille);
  const h = $derived(t.pieces.loupe.hauteur);
  const grande = $derived(h > 128);
  const fut = $derived(loupe.fut);
  const nomDuSon = $derived(NOMS_MODELES[FUTS.nom(fut)]?.[modeleDe(loupe.de)] ?? '');
  const donnees = $derived.by((): DonneesDeLoupe => ({
    xs: loupe.disposition.xs,
    pw: loupe.disposition.pw,
    parTemps: loupe.disposition.parTemps,
    hauteurs: loupe.hauteurs,
    colonnes: loupe.colonnes,
    coups: loupe.coups,
    voie: futs.voie,
    ou: loupe.ou,
    muet: loupe.muet,
    barres: loupe.colonnes.map((x) => (x.joue ? loupe.yDe(x.pas) : null)),
  }));
  const declin = reglage('fut_huit.declin');

  let surface: HTMLElement | undefined = $state();
  const place = (e: MouseEvent): readonly [number, number] => {
    const r = surface?.getBoundingClientRect();
    return [e.clientX - (r?.left ?? 0), e.clientY - (r?.top ?? 0)];
  };

  function prendre(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (e.button !== 0 || e.ctrlKey) return;
    e.preventDefault();
    surface?.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    loupe.prendre(...place(e));
  }
  function touche(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (loupe.touche(e.key, { fin: e.shiftKey, repetee: e.repeat })) e.preventDefault();
  }
  function rouler(e: WheelEvent): void {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (loupe.rouler(place(e)[0], e.deltaY, e.timeStamp)) e.preventDefault();
  }
  function prendreLaQueue(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    loupe.prendreLaQueue(place(e)[0]);
  }
  function toucheDeLaQueue(e: KeyboardEvent): void {
    e.stopPropagation();
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (loupe.toucheDeLaQueue(e.key, e.shiftKey)) e.preventDefault();
  }
  function toucheDesVoies(e: KeyboardEvent): void {
    const i = choixParTouche(VOIES_DES_FUTS.indexOf(futs.voie), VOIES_DES_FUTS.length, e.key);
    const voie = i === null ? undefined : VOIES_DES_FUTS[i];
    if (voie === undefined) return;
    e.preventDefault();
    futs.voie = voie;
    (e.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-voie="${voie}"]`)?.focus();
  }
  // Un autre fût, une autre piste, la main dessus : le geste finit là.
  $effect(() => {
    void [atelier.piste, fut];
    return () => loupe.quitter();
  });
</script>

<div class="loupe" style={enTeinte(futs.teinte(fut))} data-loupe={fut}>
  <div class={['gauche', { grande, large: t.padsDesFuts > 170 }]} style:width="{t.padsDesFuts}px">
    {#if grande}<p><b>{FUTS.nom(fut)}</b><span>{nomDuSon}</span></p>{/if}
    <div class="voies" role="radiogroup" aria-label={T.voies} tabindex="-1" onkeydown={toucheDesVoies}>
      {#each VOIES_DES_FUTS as voie (voie)}
        <button
          type="button"
          role="radio"
          aria-checked={futs.voie === voie}
          tabindex={futs.voie === voie ? 0 : -1}
          data-voie={voie}
          data-aide="futs-loupe-voie"
          onclick={() => (futs.voie = voie)}
        >
          <i></i>{FUTS.voies[voie]}
        </button>
      {/each}
    </div>
  </div>

  <div
    class="surface"
    role="slider"
    tabindex="0"
    aria-orientation="vertical"
    aria-label={T.onde(fut, FUTS.voies[futs.voie])}
    aria-valuemin={loupe.tenue?.min ?? 0}
    aria-valuemax={loupe.tenue?.max ?? 0}
    aria-valuenow={loupe.tenue?.valeur ?? 0}
    aria-valuetext={loupe.tenue === null
      ? T.aucune
      : T.frappe(loupe.grille.partition.nom(loupe.tenue.k), loupe.tenue.texte)}
    data-aide="futs-loupe-onde"
    bind:this={surface}
    style:left="{t.pas.x}px"
    style:width="{t.pas.largeur}px"
    onpointerdown={prendre}
    onpointermove={(e) => loupe.glisser(...place(e), e.shiftKey)}
    onpointerup={() => loupe.lacher()}
    onpointercancel={() => loupe.lacher()}
    onlostpointercapture={() => loupe.lacher()}
    onkeydown={touche}
    onwheel={rouler}
  >
    <Toile dessin={dessinerLaLoupe} {donnees} />
    <Tete />
  </div>
  {#if loupe.queue}
    <!-- À côté de l'onde, pas dedans : une réglette n'en contient pas une autre. -->
    <div
      class={['queue', { tiree: loupe.tiree }]}
      role="slider"
      tabindex="0"
      aria-label={T.declin}
      aria-valuemin={declin.min}
      aria-valuemax={declin.max}
      aria-valuenow={loupe.declin}
      aria-valuetext={loupe.queue.texte}
      data-aide="futs-loupe-queue"
      style:left="{t.pas.x + loupe.queue.x - 12}px"
      style:top="{loupe.hauteurs.milieu - 17}px"
      onpointerdown={prendreLaQueue}
      onpointermove={(e) => loupe.tirerLaQueue(place(e)[0])}
      onpointerup={() => loupe.lacherLaQueue()}
      onpointercancel={() => loupe.lacherLaQueue()}
      onlostpointercapture={() => loupe.lacherLaQueue()}
      onkeydown={toucheDeLaQueue}
    >
      <i></i>{#if loupe.queue.place || loupe.tiree}<span>{loupe.queue.texte}</span>{/if}
    </div>
  {/if}

  <div class="droite" style:left="{t.niveaux.x}px" style:width="{t.niveaux.largeur}px">
    <button type="button" aria-label={T.formeDit} data-aide="futs-loupe-forme" onclick={() => (futs.vue = 'forme')}>
      <!-- « ouvrir » d'outils/maquettes_batterie/base.js -->
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
        <path d="M9.5 2.8h3.7v3.7M13 3 9.2 6.8M6.5 13.2H2.8V9.5M3 13l3.8-3.8" />
      </svg>{T.forme}
    </button>
    <button type="button" aria-label={T.ideeDit(fut)} data-aide="futs-loupe-idee" onclick={() => loupe.proposer()}>
      <Icone nom="de" taille={15} />{T.idee}
    </button>
    {#if h >= 118}
      <button
        type="button"
        aria-label={T.viderDit(fut)}
        data-aide="futs-loupe-vider"
        disabled={loupe.vide}
        onclick={() => loupe.vider()}
      >
        <Icone nom="corbeille" taille={15} />{T.vider}
      </button>
    {/if}
  </div>
</div>

<style>
  .loupe {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .gauche {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    box-sizing: border-box;
    padding: 0 8px;
    border-radius: 12px;
    background: var(--panneau);
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .grande {
    padding: 8px;
    justify-content: space-between;
  }
  p {
    margin: 0;
    padding-left: 9px;
    height: 19px;
    display: flex;
    align-items: baseline;
    gap: 7px;
    white-space: nowrap;
    overflow: hidden;
  }
  b {
    font-size: 15px;
    font-weight: 740;
    color: var(--blanc);
  }
  .large b {
    font-size: 18px;
  }
  p span {
    font-size: 11px;
    font-weight: 550;
    color: color-mix(in srgb, var(--blanc) 40%, var(--piste));
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .voies {
    display: flex;
    flex-direction: column;
    outline: none;
  }
  .voies button {
    height: 18px;
    padding: 0 9px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    font-weight: 560;
    color: var(--legende);
    background: none;
  }
  .grande .voies button {
    height: 21px;
  }
  .large .voies button {
    font-size: 13px;
  }
  .voies i {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--creux);
  }
  .voies button:hover {
    color: var(--texte);
  }
  .voies button[aria-checked='true'] {
    font-weight: 700;
    color: var(--blanc);
    background: color-mix(in srgb, var(--piste) 36%, var(--panneau));
  }
  .voies button[aria-checked='true'] i {
    background: var(--piste);
  }
  .surface {
    position: absolute;
    top: 0;
    bottom: 0;
    border-radius: 7px;
    cursor: ns-resize;
    touch-action: none;
  }
  .queue {
    position: absolute;
    width: 24px;
    height: 34px;
    cursor: ew-resize;
    touch-action: none;
    border-radius: 6px;
  }
  .queue i {
    position: absolute;
    left: 8px;
    top: 0;
    width: 8px;
    height: 34px;
    border-radius: 4px;
    background: linear-gradient(var(--creux), var(--creux)) center / 1px 12px no-repeat var(--texte);
    box-shadow: 0 0 0 2.5px color-mix(in srgb, var(--ecran) 80%, transparent);
  }
  .queue:hover i,
  .tiree i {
    background-color: var(--blanc);
  }
  .queue span {
    position: absolute;
    left: 23px;
    top: 8px;
    height: 18px;
    padding: 0 6px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    white-space: nowrap;
    pointer-events: none;
    font-size: 10.5px;
    font-weight: 650;
    color: var(--second);
    background: color-mix(in srgb, var(--ecran) 82%, transparent);
  }
  .tiree {
    z-index: 1;
  }
  .droite {
    position: absolute;
    top: 0;
    bottom: 0;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .droite button {
    flex: 1 1 0;
    min-height: 0;
    border-radius: 9px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    font-size: 10.5px;
    font-weight: 640;
    color: var(--second);
    background: var(--panneau);
    box-shadow: inset 0 1px 0 var(--bord);
  }
  .droite button:hover:not(:disabled) {
    color: var(--blanc);
    background: var(--survol);
  }
  .droite button:disabled {
    color: var(--eteint);
  }
  svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>

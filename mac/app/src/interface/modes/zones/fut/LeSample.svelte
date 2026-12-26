<script lang="ts">
  // Le sample du fût, à la place de la carte (S322) : tout ce qu'on en a gardé, tel que le moteur le lit ; ce qu'on en
  // entend est entre deux bords, qui se tirent. « Reverse » le joue à l'envers. Un glissé vaut une annulation ; au clavier,
  // ← et → d'un pour cent, Maj d'un dixième, Début et Fin.
  import { reglage } from '../../../../gen/registre';
  import type { Echantillon, Reglages } from '../../../../modele';
  import { nouveauGeste, Toile } from '../../../composants/grille';
  import type { Pinceau } from '../../../composants/dessins';
  import { dureeDuSample } from '../../../ecrans/batterie/sample';
  import { atelier } from '../../../etat/atelier.svelte';
  import { futs } from '../../../etat/futs.svelte';
  import { cleDuSample, ondes, type Onde } from '../../../etat/ondes.svelte';
  import { FUTS_SAMPLE as T } from '../../../textes/futs-sample';
  import { panneau } from './panneau.svelte';

  let { sample }: { sample: Echantillon } = $props();

  /** Son onde nue : ni bords, ni molettes. Un seul objet, que la mémoire des ondes reconnaît. */
  const NU: Reglages = { 'fut.couches': 1, 'fut_echantillon.actif': 1 };
  /** Ce qui reste de chaque côté de l'onde : un bord tout au bout se prend encore. */
  const COTE = 8;
  /** Les deux bords ne se touchent pas : il en reste toujours de quoi faire un bruit. */
  const RESTE = 1;
  const BORDS = ['debut', 'fin'] as const;
  type Bord = (typeof BORDS)[number];

  let l = $state(0);
  let tenu: { readonly bord: Bord; readonly geste: number } | null = $state.raw(null);
  let duClavier = 0;

  const duree = $derived(dureeDuSample(sample));
  const adresse = (id: 'debut' | 'fin' | 'sens') =>
    ({ tranche: atelier.piste, rang: futs.choisi, id: `fut_echantillon.${id}` }) as const;
  const lu = (id: 'debut' | 'fin' | 'sens'): number =>
    Number(panneau.fut.reglages[`fut_echantillon.${id}`] ?? reglage(`fut_echantillon.${id}`).defaut);
  const bords = $derived({ debut: lu('debut'), fin: lu('fin') });
  const envers = $derived(lu('sens') === 1);

  const onde = $derived(
    l < 32
      ? null
      : ondes.de(futs.choisi, NU, {
          force: 127,
          couche: 'corps',
          colonnes: Math.round(l - 2 * COTE),
          ms: duree,
          place: 'panneau sample',
          tranche: atelier.piste,
          echantillon: cleDuSample(sample),
        }),
  );
  const donnees = $derived({ onde, de: bords.debut / 100, a: bords.fin / 100 });

  function poser(bord: Bord, v: number, geste: number): void {
    const [bas, haut] = bord === 'debut' ? [0, bords.fin - RESTE] : [bords.debut + RESTE, 100];
    atelier.regler(adresse(bord), Math.min(Math.max(v, bas), haut), geste);
  }
  function aller(e: PointerEvent): void {
    if (tenu === null || !(e.currentTarget instanceof HTMLElement)) return;
    const r = e.currentTarget.parentElement?.getBoundingClientRect();
    if (r !== undefined)
      poser(tenu.bord, (100 * (e.clientX - r.left - COTE)) / Math.max(r.width - 2 * COTE, 1), tenu.geste);
  }
  function lever(): void {
    if (tenu === null) return;
    tenu = null;
    if (!atelier.joue) futs.toucher(futs.choisi, { entendre: true });
  }
  function touche(e: KeyboardEvent, bord: Bord): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const pas = e.shiftKey ? 0.1 : 1;
    const vers = { ArrowLeft: bords[bord] - pas, ArrowRight: bords[bord] + pas, Home: 0, End: 100 }[e.key];
    if (vers === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat || duClavier === 0) duClavier = nouveauGeste();
    poser(bord, vers, duClavier);
  }

  function dessin({ ctx, l, h, teintes }: Pinceau, d: { onde: Onde | null; de: number; a: number }): void {
    const [y, demi] = [h / 2, h / 2 - 14];
    ctx.fillStyle = teintes.piste;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(COTE, y - 0.5, l - 2 * COTE, 1);
    if (d.onde !== null && d.onde.colonnes > 1) {
      const { colonnes, points } = d.onde;
      const pas = (l - 2 * COTE) / colonnes;
      for (let c = 0; c < colonnes; c++) {
        const [bas, haut] = [points[2 * c] ?? 0, points[2 * c + 1] ?? 0];
        const x = (c + 0.5) / colonnes;
        ctx.globalAlpha = x < d.de || x > d.a ? 0.28 : 1;
        ctx.fillRect(COTE + c * pas, y - (haut / 127) * demi - 0.5, pas + 0.3, ((haut - bas) / 127) * demi + 1);
      }
    }
    ctx.globalAlpha = 1;
  }
</script>

<div class="sample" role="group" aria-label={T.onde} data-sample data-aide="futs-sample" bind:clientWidth={l}>
  <Toile {dessin} {donnees} />
  {#each BORDS as bord (bord)}
    <div
      class={['bord', { tenu: tenu?.bord === bord }]}
      role="slider"
      tabindex="0"
      aria-label={T[bord]}
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow={Math.round(bords[bord])}
      aria-valuetext={T.borne(bords[bord], (bords[bord] / 100) * duree)}
      data-bord={bord}
      style:left="{COTE + (bords[bord] / 100) * (l - 2 * COTE)}px"
      onpointerdown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.focus({ preventScroll: true });
        e.currentTarget.setPointerCapture(e.pointerId);
        tenu = { bord, geste: nouveauGeste() };
      }}
      onpointermove={aller}
      onpointerup={lever}
      onpointercancel={lever}
      onlostpointercapture={lever}
      onkeydown={(e) => touche(e, bord)}
    ></div>
  {/each}
  <button
    type="button"
    class={{ envers }}
    aria-pressed={envers}
    title={T.enversDit}
    data-aide="futs-sample-envers"
    onclick={() => {
      atelier.regler(adresse('sens'), envers ? 0 : 1);
      if (!atelier.joue) futs.toucher(futs.choisi, { entendre: true });
    }}
  >
    {T.envers}
  </button>
  <span class="duree">{T.ms(((bords.fin - bords.debut) / 100) * duree)}</span>
</div>

<style>
  .sample {
    position: relative;
    flex: 1 1 0;
    min-height: 40px;
    max-height: 200px;
    border-radius: 12px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
    overflow: hidden;
  }
  .sample > :global(canvas) {
    position: absolute;
    inset: 0;
  }
  /* Un trait blanc et sa poignée ; on le prend sur vingt-quatre points de large. */
  .bord {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 24px;
    margin-left: -12px;
    cursor: ew-resize;
    touch-action: none;
  }
  .bord:focus-visible {
    outline: none;
  }
  .bord::before {
    content: '';
    position: absolute;
    left: 11px;
    top: 0;
    bottom: 0;
    width: 2px;
    background: var(--ivoire);
  }
  .bord::after {
    content: '';
    position: absolute;
    left: 7px;
    top: calc(50% - 11px);
    width: 10px;
    height: 22px;
    border-radius: 4px;
    background: var(--ivoire);
  }
  .bord:focus-visible::after,
  .tenu::after {
    box-shadow: 0 0 0 2px var(--piste);
  }
  button {
    position: absolute;
    left: 14px;
    top: 5px;
    height: 24px;
    padding: 0 7px;
    border-radius: 6px;
    background: color-mix(in srgb, var(--ecran) 78%, transparent);
    font-size: 10px;
    font-weight: 640;
    color: var(--legende);
  }
  button:hover {
    color: var(--blanc);
  }
  .envers {
    background: color-mix(in srgb, var(--piste) 34%, var(--panneau));
    color: var(--blanc);
  }
  .duree {
    position: absolute;
    right: 14px;
    top: 10px;
    font-size: 10px;
    font-weight: 640;
    color: var(--legende);
    pointer-events: none;
  }
</style>

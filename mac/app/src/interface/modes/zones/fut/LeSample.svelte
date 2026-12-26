<script lang="ts">
  // L'onde du sample d'un fût, à la place de la carte (S322) : le fichier entier, tel que le moteur le rend ; son début et
  // sa fin se tirent, ce qu'on n'entend pas s'efface. Un geste vaut une annulation. Au clavier : les flèches, d'un
  // centième ; Maj, d'un dixième de cela ; un double-clic rend le bord du fichier.
  import { reglage, type IdReglage } from '../../../../gen/registre';
  import { dureeDuSample, valeurParmi, type Echantillon } from '../../../../modele';
  import { nouveauGeste, Toile } from '../../../composants/grille';
  import type { Pinceau } from '../../../composants/dessins';
  import { atelier } from '../../../etat/atelier.svelte';
  import { futs } from '../../../etat/futs.svelte';
  import { ondes, type Onde } from '../../../etat/ondes.svelte';
  import { FUTS_SAMPLE as T } from '../../../textes/futs-sample';
  import { panneau } from './panneau.svelte';

  let { echantillon }: { echantillon: Echantillon } = $props();

  type Bord = 'debut' | 'fin';
  const ID: Readonly<Record<Bord, IdReglage>> = { debut: 'fut_echantillon.debut', fin: 'fut_echantillon.fin' };
  const SENS: IdReglage = 'fut_echantillon.sens';
  /** Le sample nu : ni molettes, ni bords. */
  const NU = { 'fut.couches': 1, 'fut_echantillon.actif': 1 };
  /** Ce qu'il reste au moins entre les deux bords, en %. */
  const MIN = 1;
  /** Ce qu'on peut prendre d'une poignée, en points. */
  const PRISE = 24;

  let l = $state(0);

  const vaut = (id: IdReglage): number => valeurParmi(panneau.fut.reglages, reglage(id));
  const debut = $derived(vaut(ID.debut));
  const fin = $derived(vaut(ID.fin));
  const envers = $derived(vaut(SENS) === 1);
  const duree = $derived(dureeDuSample(echantillon));
  const onde = $derived(
    l === 0
      ? null
      : ondes.de(futs.choisi, NU, { force: 127, colonnes: Math.round(l), ms: duree, place: 'panneau sample' }),
  );
  const donnees = $derived({ onde, debut, fin });

  function dessin(p: Pinceau, d: { onde: Onde | null; debut: number; fin: number }): void {
    const { ctx } = p;
    const y = p.h / 2;
    ctx.fillStyle = p.teintes.piste;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, y - 0.5, p.l, 1);
    if (d.onde === null || d.onde.colonnes < 2) return;
    const { colonnes, points } = d.onde;
    const pas = p.l / colonnes;
    for (let c = 0; c < colonnes; c++) {
      const la = (100 * (c + 0.5)) / colonnes;
      ctx.globalAlpha = la >= d.debut && la <= d.fin ? 0.95 : 0.22;
      const [bas, haut] = [(points[2 * c] ?? 0) / 127, (points[2 * c + 1] ?? 0) / 127];
      ctx.fillRect(c * pas, y - haut * (y - 8) - 0.5, pas + 0.3, (haut - bas) * (y - 8) + 1);
    }
    ctx.globalAlpha = 1;
  }

  function regler(quoi: Bord, v: number, geste: number): void {
    const x = quoi === 'debut' ? Math.min(Math.max(v, 0), fin - MIN) : Math.max(Math.min(v, 100), debut + MIN);
    atelier.regler({ tranche: atelier.piste, rang: futs.choisi, id: ID[quoi] }, x, geste);
  }
  /** À l'arrêt, on entend ce qu'on vient de tailler. */
  const entendre = (): void => futs.toucher(futs.choisi, { entendre: !atelier.joue });

  let tenu: { quoi: Bord; geste: number; ecart: number } | null = null;
  function prendre(e: PointerEvent & { currentTarget: HTMLElement }, quoi: Bord): void {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    tenu = { quoi, geste: nouveauGeste(), ecart: e.clientX - (quoi === 'debut' ? debut : fin) * parPourcent(e) };
  }
  /** Des points de l'écran pour un centième : la fenêtre peut être agrandie. */
  const parPourcent = (e: PointerEvent & { currentTarget: HTMLElement }): number =>
    (e.currentTarget.parentElement?.getBoundingClientRect().width ?? 100) / 100;
  function tirer(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (tenu !== null) regler(tenu.quoi, (e.clientX - tenu.ecart) / parPourcent(e), tenu.geste);
  }
  function lever(): void {
    if (tenu === null) return;
    tenu = null;
    entendre();
  }
  let duClavier = 0;
  function touche(e: KeyboardEvent, quoi: Bord): void {
    const sens = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (sens === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat || duClavier === 0) duClavier = nouveauGeste();
    regler(quoi, (quoi === 'debut' ? debut : fin) + sens * (e.shiftKey ? 0.1 : 1), duClavier);
  }
</script>

{#snippet bord(quoi: Bord, valeur: number)}
  <div
    class="bord"
    role="slider"
    tabindex="0"
    aria-label={T[quoi]}
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow={Math.round(valeur)}
    aria-valuetext={T.ms((valeur * duree) / 100)}
    data-bord={quoi}
    data-aide="futs-sample-bord"
    style:width="{PRISE}px"
    style:left="{(valeur * l) / 100 - PRISE / 2}px"
    onpointerdown={(e) => prendre(e, quoi)}
    onpointermove={tirer}
    onpointerup={lever}
    onpointercancel={lever}
    onlostpointercapture={lever}
    ondblclick={() => regler(quoi, quoi === 'debut' ? 0 : 100, nouveauGeste())}
    onkeydown={(e) => touche(e, quoi)}
  >
    <span class="trait"></span>
    <span class="poignee"></span>
  </div>
{/snippet}

<div class="sample" role="group" aria-label={T.onde} data-sample-du-fut bind:clientWidth={l}>
  <Toile {dessin} {donnees} />
  {@render bord('debut', debut)}
  {@render bord('fin', fin)}
  <span class="mot">{T.ms(((fin - debut) * duree) / 100)}</span>
  <button
    type="button"
    class="retourner"
    title={T.enversDit}
    aria-pressed={envers}
    data-aide="futs-sample-envers"
    onclick={() => {
      atelier.regler({ tranche: atelier.piste, rang: futs.choisi, id: SENS }, envers ? 0 : 1, nouveauGeste());
      entendre();
    }}
  >
    {T.envers}
  </button>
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
  }
  .bord {
    position: absolute;
    top: 0;
    bottom: 0;
    touch-action: none;
    cursor: ew-resize;
  }
  .bord:focus-visible {
    outline: none;
  }
  .trait {
    position: absolute;
    left: calc(50% - 0.75px);
    top: 0;
    bottom: 0;
    width: 1.5px;
    background: var(--blanc);
  }
  .poignee {
    position: absolute;
    left: calc(50% - 5px);
    top: calc(50% - 11px);
    width: 10px;
    height: 22px;
    border-radius: 4px;
    background: var(--blanc);
  }
  .bord:focus-visible .poignee {
    box-shadow: 0 0 0 2.5px color-mix(in srgb, var(--piste) 80%, transparent);
  }
  .mot {
    position: absolute;
    right: 9px;
    top: 6px;
    pointer-events: none;
    font-size: 10.5px;
    font-weight: 640;
    color: var(--second);
  }
  .retourner {
    position: absolute;
    left: 50%;
    bottom: 5px;
    height: 24px;
    padding: 0 9px;
    transform: translateX(-50%);
    border-radius: 7px;
    background: color-mix(in srgb, var(--releve) 80%, transparent);
    font-size: 10.5px;
    font-weight: 640;
    color: var(--legende);
  }
  .retourner[aria-pressed='true'] {
    background: color-mix(in srgb, var(--piste) 45%, var(--panneau));
    color: var(--blanc);
  }
</style>

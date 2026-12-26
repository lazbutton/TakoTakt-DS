<script lang="ts">
  // Le pad d'un fût, au bout gauche de sa ligne : son nom, son son, sa petite onde ; M et S à la place de l'onde quand il
  // est choisi. Le toucher le choisit et le fait entendre, plus fort en haut ; le tenir, morceau lancé, le roule, et
  // glisser à droite serre les coups.
  import { untrack } from 'svelte';

  import { sonDuFut, VIDE } from '../../../../../modele';
  import { BoutonMS, Icone } from '../../../../composants/grille';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { futs } from '../../../../etat/futs.svelte';
  import { live } from '../../../../etat/live.svelte';
  import { MODES_TEXTES } from '../../../../textes/modes';
  import { FUTS } from '../../../../textes/futs';
  import { FUTS_LIGNES as T } from '../../../../textes/futs-lignes';
  import { ecriture } from '../../grille/ecriture.svelte';
  import { pose } from '../../grille/pose.svelte';
  import PetiteOnde from '../PetiteOnde.svelte';

  interface Props {
    fut: number;
    largeur: number;
    hauteur: number;
    /** Tassée : le nom seul. */
    forme: boolean;
    grand: boolean;
  }
  let { fut, largeur, hauteur, forme, grand }: Props = $props();

  /** Tenu plus longtemps (ms), morceau lancé, il roule. */
  const LONGTEMPS = 180;
  /** Ce qu'il faut glisser pour serrer les coups d'un cran, et combien il y en a : 1/16, 1/24, 1/32, 1/64. */
  const CRAN = 36;
  const SERRES = 4;

  const nom = $derived(FUTS.nom(fut));
  const lesReglages = pose(() => atelier.projet.pistes[atelier.piste]?.futs[fut]?.reglages ?? VIDE);
  const reglages = $derived(lesReglages.v);
  const saMarque = pose(() => atelier.projet.pistes[atelier.piste]?.futs[fut]?.son);
  const sonSample = pose(() => atelier.projet.pistes[atelier.piste]?.futs[fut]?.echantillon);
  /** Son nom ne se recherche que si le son change, pas à chaque frappe. */
  const son = $derived.by(() => {
    void reglages;
    void saMarque.v;
    return untrack(() => sonDuFut(atelier.projet, atelier.piste, fut).nom);
  });
  const ici = $derived(futs.choisi === fut);
  const leMuet = pose(() => ecriture.estCoupe(fut));
  const leSeul = pose(() => atelier.valeur({ tranche: atelier.piste, rang: fut, id: 'fut_jeu.solo' }) !== 0);
  const seTait = pose(() => ecriture.eteintes[fut] === true);
  const onde = $derived([grand ? 74 : 56, Math.max(14, hauteur - 12)] as const);
  const eclat = $derived(atelier.jeu.futs.includes(fut));

  let tenue: {
    tranche: number;
    x: number;
    force: number;
    minuterie: ReturnType<typeof setTimeout> | undefined;
    roule: number;
  } | null = null;

  function prendre(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (e.button !== 0 || e.ctrlKey) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const cadre = e.currentTarget.getBoundingClientRect();
    const haut = 1 - (e.clientY - cadre.top) / Math.max(cadre.height, 1);
    const force = Math.round(52 + 75 * Math.min(Math.max(haut, 0), 1));
    futs.toucher(fut, { entendre: true, force });
    const minuterie = atelier.joue ? setTimeout(() => serrer(1), LONGTEMPS) : undefined;
    tenue = { tranche: atelier.piste, x: e.clientX, force, minuterie, roule: 0 };
  }
  function serrer(pas: number): void {
    if (tenue === null || tenue.roule === pas) return;
    tenue.roule = pas;
    live.rouler(tenue.tranche, fut, pas, tenue.force);
  }
  function bouger(e: PointerEvent): void {
    if (tenue === null || tenue.roule === 0) return;
    serrer(Math.min(1 + Math.max(Math.floor((e.clientX - tenue.x) / CRAN), 0), SERRES));
  }
  function lacher(): void {
    if (tenue === null) return;
    clearTimeout(tenue.minuterie);
    if (tenue.roule > 0) live.rouler(tenue.tranche, fut, 0);
    tenue = null;
  }
  // La ligne s'en va, la fenêtre n'a plus la main : rien ne roule encore.
  $effect(() => lacher);
</script>

<svelte:window onblur={lacher} />

<div
  class={['tuile', { ici, tait: seTait.v, forme, grand, eclat }]}
  data-fut={fut}
  style:width="{largeur}px"
  style:height="{hauteur}px"
>
  <button
    type="button"
    class="pad-du-fut"
    aria-label={T.fut(nom, son)}
    aria-pressed={ici}
    data-aide="futs-pad"
    onpointerdown={prendre}
    onpointermove={bouger}
    onpointerup={lacher}
    onpointercancel={lacher}
    onlostpointercapture={lacher}
    onclick={(e) => {
      if (e.detail === 0) futs.toucher(fut, { entendre: true });
    }}
  ></button>
  <span class="mots">
    <span class="nom">{nom}</span>
    {#if !forme && hauteur >= 24}<span class="son">{son}</span>{/if}
  </span>
  {#if forme}
    {#if leMuet.v}<span class="coupe"><Icone nom="coupe" taille={11} /></span>{/if}
  {:else if ici || leMuet.v || leSeul.v}
    <span class="ms">
      <BoutonMS
        sorte="couper"
        lettre={MODES_TEXTES.couper}
        etiquette={T.couper(nom)}
        actif={leMuet.v}
        onclick={() => ecriture.couperLeFut(fut)}
      />
      {#if ici || leSeul.v}
        <BoutonMS
          sorte="seule"
          lettre={MODES_TEXTES.seule}
          etiquette={T.seul(nom)}
          actif={leSeul.v}
          onclick={() => ecriture.isolerLeFut(fut)}
        />
      {/if}
    </span>
  {:else}
    <span class="onde" style:width="{onde[0]}px" style:height="{onde[1]}px">
      <PetiteOnde
        {fut}
        {reglages}
        tranche={atelier.piste}
        place="ligne {fut}"
        largeur={onde[0]}
        eteinte={seTait.v}
        echantillon={sonSample.v}
      />
    </span>
  {/if}
</div>

<style>
  .tuile {
    --fond: var(--panneau);
    position: relative;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 9px 0 12px;
    border-radius: 10px;
    background: var(--fond);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--blanc) 7%, var(--fond));
  }
  .tuile:hover {
    --fond: color-mix(in srgb, var(--blanc) 3%, var(--panneau));
  }
  .tuile.ici {
    --fond: color-mix(in srgb, var(--piste) 24%, var(--panneau));
    box-shadow:
      inset 0 1px 0 color-mix(in srgb, var(--blanc) 7%, var(--fond)),
      inset 0 0 0 1.5px color-mix(in srgb, var(--piste) 75%, var(--panneau));
  }
  .tuile.eclat {
    --fond: color-mix(in srgb, var(--piste) 46%, var(--panneau));
  }
  .tuile.forme {
    padding: 0 8px 0 9px;
    border-radius: 5px;
  }
  .pad-du-fut {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: none;
    touch-action: none;
  }
  .mots {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    pointer-events: none;
    white-space: nowrap;
  }
  .nom {
    font-size: 13.5px;
    font-weight: 640;
    line-height: 1.2;
    color: var(--texte);
  }
  .son {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 10.5px;
    font-weight: 520;
    line-height: 1.25;
    color: var(--legende);
  }
  .grand .nom {
    font-size: 15px;
  }
  .grand .son {
    font-size: 11.5px;
  }
  .forme .nom {
    font-size: 11px;
    line-height: 13px;
  }
  .ici .nom {
    font-weight: 720;
    color: var(--blanc);
  }
  .ici .son {
    color: color-mix(in srgb, var(--blanc) 45%, var(--piste));
  }
  .tait .nom {
    color: var(--discret);
  }
  .tait .son {
    color: var(--eteint);
  }
  .onde {
    position: relative;
    flex: none;
    pointer-events: none;
  }
  .ms {
    position: relative;
    display: flex;
    gap: 4px;
    flex: none;
  }
  .coupe {
    display: flex;
    color: var(--rouge);
    pointer-events: none;
  }
</style>

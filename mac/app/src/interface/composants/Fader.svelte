<script lang="ts">
  // Le curseur ivoire d'une tranche, sa réglette en dB et son niveau. C'est un réglage comme un autre :
  // les mêmes gestes qu'une cellule, le long de sa course.
  import { ecrireEnLigne, reglage, versNorme, type IdReglage } from '../../gen/registre';
  import { placeDb } from './courbes';
  import type { Changer } from './gestes';
  import { Manette } from './manette.svelte';
  import Niveau from './Niveau.svelte';
  import Saisie from './Saisie.svelte';

  interface Props {
    id?: IdReglage;
    valeur: number;
    changer: Changer;
    /** Le nom de la tranche, pour les lecteurs d'écran. */
    nom?: string | undefined;
    /** Les niveaux de gauche et de droite, en dB, et leurs crêtes tenues. */
    niveaux?: readonly number[];
    cretes?: readonly number[] | undefined;
    hauteur?: number;
    largeur?: number;
    prendre?: (() => void) | undefined;
  }
  let {
    id = 'tranche.volume',
    valeur,
    changer,
    nom,
    niveaux = [],
    cretes,
    hauteur = 212,
    largeur = 121,
    prendre,
  }: Props = $props();

  const REPERES = [6, 0, -6, -12, -24, -48];
  const HAUT = 13;
  const X = 52;
  const DIODES = 44;
  const r = $derived(reglage(id));
  const course = $derived(hauteur - 2 * HAUT);
  const y = (place: number): number => HAUT + course * (1 - place);
  const ici = $derived(y(versNorme(r, valeur)));
  const pas = $derived((hauteur - 8) / DIODES);
  const repere = (v: number): string => ecrireEnLigne({ ...reglage('tranche.volume'), decimales: 0, unite: '' }, v);

  const manette = new Manette(() => ({
    id,
    valeur,
    changer,
    prendre,
    pixels: course,
    vertical: true,
    nom: nom === undefined ? undefined : `${r.nomLong}, ${nom}`,
  }));
  let bouton: HTMLElement | undefined = $state();
</script>

<div class="fader" style:width="{largeur}px" style:height="{hauteur}px" {...manette.focus}>
  <svg width={largeur} height={hauteur} aria-hidden="true">
    {#each REPERES as v (v)}
      {const yr = $derived(y(placeDb(v)))}
      <text x="20" y={yr + 4} class={{ zero: v === 0 }}>{repere(v)}</text>
      <path d="M26 {yr}h12M{X + 14} {yr}h10" class={{ zero: v === 0 }} />
    {/each}
    <rect class="fond" x={X - 3} y="4" width="6" height={hauteur - 8} rx="3" />
    <rect class="course" x={X - 3} y={ici} width="6" height={hauteur - 4 - ici} rx="3" />
  </svg>
  {#if niveaux.length > 0}
    <span class="niveau" style:left="{largeur - 26}px">
      <Niveau
        valeurs={niveaux.map(placeDb)}
        cretes={cretes?.map(placeDb)}
        diodes={DIODES}
        longueur={pas - 1.4}
        largeur={9}
        ecart={1.4}
        entre={2}
        rayon={1}
        vertical
        citron={0.7}
        rouge={placeDb(0)}
      />
    </span>
  {/if}
  <div class="piste" bind:this={bouton} style:left="{X - 16}px" {...manette.attributs} {...manette.evenements}>
    <svg class={{ tenu: manette.prise }} width="32" height={hauteur} aria-hidden="true">
      <rect class="ivoire" x="0" y={ici - 12} width="32" height="24" rx="5" />
      <rect class="ombre" x="0" y={ici + 7} width="32" height="5" rx="2.5" />
      <rect class="fente" x="4" y={ici - 1} width="24" height="2" rx="1" />
    </svg>
  </div>
  {#if manette.ouverte}
    <div class="saisie" style:top="{Math.min(Math.max(ici - 13, 0), hauteur - 26)}px">
      <Saisie
        {r}
        {valeur}
        poser={manette.poser}
        fermer={(rendre) => {
          manette.ouverte = false;
          if (rendre) bouton?.focus();
        }}
      />
    </div>
  {/if}
</div>

<style>
  .fader {
    position: relative;
    flex: none;
    touch-action: none;
  }
  svg {
    display: block;
    position: absolute;
    left: 0;
    top: 0;
    overflow: visible;
  }
  text {
    fill: var(--legende);
    font-size: 11px;
    font-weight: 500;
    text-anchor: end;
  }
  text.zero {
    fill: var(--texte);
    font-weight: 600;
  }
  path {
    stroke: var(--bord);
  }
  path.zero {
    stroke: var(--eteint);
  }
  .fond {
    fill: var(--ecran);
  }
  .course {
    fill: color-mix(in srgb, var(--piste) 75%, var(--ecran));
  }
  .niveau {
    position: absolute;
    top: 4px;
  }
  .piste {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 32px;
    cursor: grab;
  }
  .piste:focus-visible {
    outline: none;
  }
  .ivoire {
    fill: var(--ivoire);
  }
  .tenu .ivoire {
    stroke: var(--piste);
    stroke-width: 2.5;
  }
  .ombre {
    fill: var(--ivoire_ombre);
  }
  .fente {
    fill: var(--encre_ivoire);
  }
  .saisie {
    position: absolute;
    left: 16px;
    width: 76px;
    height: 26px;
  }
</style>

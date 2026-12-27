<script lang="ts" module>
  import type { IdReglage } from '../../gen/registre';
  import type { Changer } from './gestes';

  /** Un filtre sur la courbe : sa pastille numérotée, qu'on attrape. */
  export interface PointFiltre {
    numero: string;
    nom: string;
    /** Où est la pastille : sa fréquence (Hz) et son niveau (dB). */
    frequence: number;
    db: number;
    /** Pleine : celui qu'on règle, avec sa ligne de coupure. */
    plein?: boolean;
    /** Ce que règle le mouvement de côté : une fréquence en Hz suit le doigt, le reste va comme une cellule. */
    horizontal?: { id: IdReglage; valeur: number; changer: Changer } | undefined;
    vertical?: { id: IdReglage; valeur: number; changer: Changer } | undefined;
  }
</script>

<script lang="ts">
  // La réponse des filtres sur le spectre du son. Le dessin est sur une toile : le spectre bouge avec la
  // musique. Les réponses sont données en dB, à intervalles égaux sur l'axe (des octaves).
  import { reglage } from '../../gen/registre';
  import { TEXTES_COMPOSANTS } from '../textes/composants';
  import { frequenceALaPlace, placeFrequence, type AxeFrequence } from './courbes';
  import { dessinerFiltre, FILTRE_DB, FILTRE_MARGES, type Points } from './dessins';
  import Poignee from './Poignee.svelte';
  import Toile from './Toile.svelte';

  interface Props {
    /** La réponse des filtres ensemble, et celle du premier seul. */
    reponse: Points;
    seule?: Points | undefined;
    /** Les raies du son : leur fréquence et leur niveau en dB. */
    raies?: readonly (readonly [number, number])[];
    points?: readonly PointFiltre[];
    /** Jusqu'où la modulation pousse la coupure, en Hz. */
    balayage?: readonly [number, number] | undefined;
    axe?: AxeFrequence;
  }
  let { reponse, seule, raies = [], points = [], balayage, axe = { min: 60, max: 16000 } }: Props = $props();

  let l = $state(0);
  let h = $state(0);
  const M = FILTRE_MARGES;
  const x = (f: number): number => M.cote + (l - 2 * M.cote) * placeFrequence(axe, f);
  const y = (db: number): number =>
    M.haut + (h - M.haut - M.bas) * Math.min(Math.max((FILTRE_DB.haut - db) / FILTRE_DB.etendue, 0), 1);
  const reperes = $derived(Object.entries(TEXTES_COMPOSANTS.filtre.reperes).map(([f, t]) => ({ f: Number(f), t })));
  const suit = (id: IdReglage) =>
    reglage(id).unite === 'Hz' ? (px: number) => frequenceALaPlace(axe, (px - M.cote) / (l - 2 * M.cote)) : undefined;
</script>

<div role="group" aria-label={TEXTES_COMPOSANTS.filtre.nom} bind:clientWidth={l} bind:clientHeight={h}>
  <Toile
    dessin={dessinerFiltre}
    donnees={{ reponse, seule, raies, balayage, axe, reperes: reperes.map((r) => r.f), points }}
  />
  {#if l > 0}
    {#each reperes as r (r.f)}<span class="repere" style:left="{x(r.f)}px">{r.t}</span>{/each}
    {#each points as p (p.numero)}
      <Poignee
        x={x(p.frequence)}
        y={y(p.db)}
        nom={p.nom}
        horizontal={p.horizontal && { ...p.horizontal, aLaPlace: suit(p.horizontal.id) }}
        vertical={p.vertical}
      >
        <span class={['numero', { plein: p.plein }]}>{p.numero}</span>
      </Poignee>
    {/each}
  {/if}
</div>

<style>
  div {
    position: absolute;
    inset: 0;
  }
  .repere {
    position: absolute;
    bottom: 3px;
    transform: translateX(-50%);
    font-size: 11px;
    line-height: 13px;
    font-weight: 500;
    color: var(--legende);
    pointer-events: none;
  }
  .numero {
    line-height: 13px;
    color: var(--blanc);
  }
  .plein {
    font-weight: 750;
    color: var(--encre);
  }
</style>

<script lang="ts">
  // La force des pas, sous la grille d'une grande fenêtre (voie2() des maquettes) : une barre par pas ; à la batterie,
  // celles d'un fût, le dernier touché. Un trait les règle l'une après l'autre ; avec Option, chacune revient à la force
  // d'une note neuve.
  import { FUTS } from '../../../../gen/registre';
  import { atelier } from '../../../etat/atelier.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { FORCES, forceDe } from '../../../ecrans/morceau/force';
  import { COMPO_GRILLE } from '../../../textes/compo-grille';
  import { ecriture } from './ecriture.svelte';
  import { forceA, hautDeForce, sousLaMain, VOIE, xDe } from './geometrie';
  import { pose, poseListe } from './pose.svelte';

  const T = COMPO_GRILLE;
  const v = $derived(ecriture.vue);
  const d = pose(() => ecriture.disposition);
  /** Le premier pas redit ; après lui, tous le sont. */
  const redites = pose(() => v.colonnes.findIndex((x) => x.redite));
  const leNom = pose(() => (ecriture.grille.genre === 'batterie' ? (FUTS[ecriture.fut]?.[0] ?? '') : T.chaqueNote));
  const quoi = $derived(leNom.v);
  // La barre d'un pas reste là quand la note s'en va, cachée, à sa dernière force : ôter et remettre un élément refait
  // la mise en page, et l'assemblage de toute la zone.
  let dernieres: readonly number[] = [];
  const barres = poseListe(() => {
    const l = v.colonnes.map((_, c) => {
      const f = ecriture.forceDans(c);
      return { f: f ?? dernieres[c] ?? 0, muette: f === null };
    });
    dernieres = l.map((x) => x.f);
    return l;
  });
  const part = (velocite: number): number => {
    const f = forceDe(velocite);
    return f >= 1 ? 100 : 28 + 72 * f;
  };

  let trait: { geste: number; c: number } | null = null;
  function tracer(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (trait === null) return;
    const cadre = e.currentTarget.getBoundingClientRect();
    const { c } = sousLaMain(d.v, 1, e.clientX - cadre.left, 0);
    const de = trait.c;
    trait.c = c;
    // Toutes les colonnes entre deux places de la souris.
    const l = Array.from({ length: Math.abs(c - de) + 1 }, (_, i) => de + Math.sign(c - de) * i);
    const passees = l.length > 1 ? l.slice(1) : l;
    ecriture.forcerLesColonnes(passees, e.altKey ? null : forceA(e.clientY - cadre.top), trait.geste);
  }
  function prendre(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const cadre = e.currentTarget.getBoundingClientRect();
    trait = { geste: ecriture.prendreLaForce(), c: sousLaMain(d.v, 1, e.clientX - cadre.left, 0).c };
    tracer(e);
  }
  function lacher(): void {
    if (trait === null) return;
    trait = null;
    ecriture.lacher(true);
  }
  $effect(() => {
    void atelier.piste;
    return lacher;
  });
</script>

<div class="nom" style:width="{modes.taille.nomsDesRangees}px" aria-hidden="true">
  <b>{T.force}</b><span>{quoi}</span>
</div>
<div
  class="voie"
  role="group"
  aria-label={T.voie(quoi)}
  style:width="{d.v.largeur}px"
  style:height="{VOIE}px"
  onpointerdown={prendre}
  onpointermove={tracer}
  onpointerup={lacher}
  onpointercancel={lacher}
  onlostpointercapture={lacher}
>
  {#each barres.v as { f, muette }, c (c)}
    <span
      class={['pas', { redite: redites.v >= 0 && c >= redites.v }]}
      style:left="{xDe(d.v, c)}px"
      style:width="{d.v.pw}px"
    >
      <span
        class={['barre', { accent: f > FORCES.fort, muette }]}
        style:height="{hautDeForce(f)}px"
        style:--part="{part(f)}%"
      ></span>
    </span>
  {/each}
</div>

<style>
  .nom {
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    justify-content: center;
    line-height: 1.25;
    white-space: nowrap;
  }
  b {
    font-size: 13px;
    font-weight: 650;
    color: var(--second);
  }
  .nom span {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .voie {
    position: relative;
    touch-action: none;
    cursor: ns-resize;
  }
  .pas {
    position: absolute;
    top: 0;
    bottom: 0;
    border-radius: 6px;
    background: var(--ecran);
  }
  .redite {
    opacity: 0.5;
  }
  .barre {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    box-sizing: border-box;
    border-radius: 6px;
    background: color-mix(in srgb, var(--piste) var(--part), var(--ecran));
  }
  .muette {
    visibility: hidden;
  }
  /* Plus fort que « fort » : la barre est pleine, son bord le dit. */
  .accent {
    box-shadow: inset 0 3px 0 var(--blanc);
  }
</style>

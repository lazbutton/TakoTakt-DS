<script lang="ts">
  // Un réglage d'une rangée (cellule() des maquettes) : son nom, sa valeur dans son unité, sa jauge. Il lit et règle la
  // piste choisie. Ses gestes sont ceux d'une cellule (composants/manette.svelte.ts) : glisser, Maj pour finir,
  // double clic ou Entrée pour taper ou choisir, Option-clic ou Suppr pour le défaut, les flèches, la molette de la
  // souris quand on le tient ; un geste, une annulation.
  //
  // Une source en main (Ce qui bouge) : le toucher, ou Entrée, la lie à lui.
  import { ecrire, reglage, versNorme } from '../../../gen/registre';
  import { Menu, nouveauGeste, Saisie } from '../../composants/grille';
  import { Manette } from '../../composants/manette.svelte';
  import { sansEffetDuMoteur } from '../../composants/sansEffet';
  import { balayage } from '../../ecrans/son/modulations';
  import { atelier } from '../../etat/atelier.svelte';
  import { TEXTES_COMPOSANTS } from '../../textes/composants';
  import { FENETRE } from '../../textes/fenetre';
  import { SCULPTER } from '../../textes/sculpter';
  import { sculpter } from './etat.svelte';
  import { cibleDe, type UnReglage } from './reglages';

  interface Props extends UnReglage {
    /** Le nom de sa rangée : c'est ce que dit un lecteur d'écran avant le sien. */
    rangee: string;
  }
  let { id, rang = 0, nom, texte, unite, choix, menu, pourquoi, valeur, changer, rangee }: Props = $props();

  const tranche = $derived(atelier.piste);
  const r = $derived(reglage(id));
  const v = $derived(valeur ?? atelier.valeur({ tranche, rang, id }));
  const change = $derived(changer ?? ((x: number, geste: number) => atelier.regler({ tranche, rang, id }, x, geste)));
  const ecrit = $derived(ecrire(r, v));
  /** Un panoramique au milieu se dit « C », comme au dock. */
  const auCentre = $derived(r.ecriture === 'pano' && Math.round(v) === 0 ? FENETRE.dock.centre : undefined);
  const montre = $derived(texte ?? choix?.[Math.round(v)] ?? auCentre ?? ecrit.texte);
  const dit = $derived(nom ?? r.nom);
  const ignore = $derived(sansEffetDuMoteur(r) ?? pourquoi ?? null);
  // Un texte à la place de la valeur (« Non ») : le réglage ne fait rien tant qu'on ne l'allume pas.
  const eteint = $derived(ignore !== null || (menu !== undefined && texte !== undefined));

  const place = $derived(versNorme(r, v));
  const depart = $derived(r.centre === null ? 0 : versNorme(r, r.centre));
  const cible = $derived(cibleDe(id, rang, tranche));
  const son = $derived(atelier.projet.pistes[tranche]?.son);
  const bande = $derived(
    cible === null || valeur !== undefined
      ? undefined
      : balayage(son?.fils ?? [], cible as typeof id, v, {
          modulations: atelier.regards.modulations(tranche),
          son,
        }),
  );

  const manette = new Manette(() => ({
    id,
    valeur: v,
    changer: change,
    nom: SCULPTER.rangee.reglage(rangee, nom === undefined ? r.nomLong : nom),
    detail: ignore ?? (bande === undefined ? undefined : TEXTES_COMPOSANTS.cellule.modulee),
  }));
  let corps: HTMLElement | undefined = $state();

  /** On tient une source : ce réglage la prend, ou ne peut pas. */
  const attend = $derived(sculpter.enMain !== null);
  const lie = $derived(attend && cible !== null);

  function appuyer(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (attend && cible !== null && e.button === 0) {
      e.preventDefault();
      sculpter.lier(cible);
    } else manette.evenements.onpointerdown(e);
  }
  function touche(e: KeyboardEvent & { currentTarget: HTMLElement }): void {
    if (attend && cible !== null && e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) sculpter.lier(cible);
    } else manette.evenements.onkeydown(e);
  }
  function fermer(rendre: boolean): void {
    manette.ouverte = false;
    if (rendre) corps?.focus();
  }
</script>

<div
  class={[
    'reglage',
    { tenu: manette.prise, eteint, lie, sourd: attend && !lie, vise: cible !== null && sculpter.vise === cible },
  ]}
  data-reglage={id}
  data-rang={rang}
  data-cible={cible ?? undefined}
  title={ignore ?? undefined}
  {...manette.focus}
>
  <div
    class="corps"
    bind:this={corps}
    {...manette.attributs}
    {...manette.evenements}
    onpointerdown={appuyer}
    onkeydown={touche}
  >
    <span class="nom">{dit}</span>
    <span class="ligne">
      <span class="valeur">{montre}</span>{#if texte === undefined && (unite ?? ecrit.unite) !== ''}<span class="unite">
          {unite ?? ecrit.unite}
        </span>{:else if texte !== undefined && unite !== undefined && unite !== ''}<span class="unite">
          {unite}
        </span>{/if}
    </span>
    <span class="jauge">
      <span class="rail"></span>
      <span class="part" style:left="{Math.min(depart, place) * 100}%" style:width="{Math.abs(place - depart) * 100}%"
      ></span>
      <span class="repere" style:left="calc({place * 100}% - 1px)"></span>
      {#if bande}
        <span class="bande" style:left="{bande.de * 100}%" style:width="{(bande.a - bande.de) * 100}%"></span>
        {#if bande.ici !== undefined}
          <span class="course" style:transform="translateX({bande.ici * 100}%)"><span class="point"></span></span>
        {/if}
      {/if}
    </span>
  </div>
  {#if manette.ouverte && corps}
    {#if menu || r.genre === 'choix'}
      <Menu
        etiquette={TEXTES_COMPOSANTS.cellule.choisir(dit)}
        options={menu?.options ?? choix ?? r.choix}
        choisi={menu?.choisi ?? Math.round(v)}
        ancre={corps}
        choisir={(k) => (menu ? menu.choisir(k, nouveauGeste()) : manette.poser(k))}
        {fermer}
      />
    {:else}
      <div class="saisie"><Saisie {r} valeur={v} poser={manette.poser} {fermer} /></div>
    {/if}
  {/if}
</div>

<style>
  .reglage {
    position: relative;
    flex: 0 1 var(--large, 120px);
    min-width: 0;
    border-radius: 9px;
    touch-action: none;
  }
  .corps {
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 9px 11px 10px;
    border-radius: 9px;
    cursor: pointer;
  }
  .corps:hover {
    background: color-mix(in srgb, var(--releve) 45%, transparent);
  }
  .tenu .corps {
    background: var(--releve);
    box-shadow: inset 0 0 0 1.5px var(--blanc);
  }
  .corps:focus-visible {
    outline: none;
  }
  .nom {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 11px;
    line-height: 14px;
    font-weight: 520;
    color: var(--legende);
  }
  .ligne {
    display: flex;
    align-items: baseline;
    height: 20px;
    white-space: nowrap;
  }
  .valeur {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 15px;
    font-weight: 640;
    color: var(--texte);
  }
  .unite {
    margin-left: 3px;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .eteint .valeur {
    color: var(--discret);
  }
  .jauge {
    position: relative;
    display: block;
    height: 9px;
  }
  .jauge > span {
    position: absolute;
  }
  .rail,
  .part {
    bottom: 0;
    height: 3px;
    border-radius: 2px;
  }
  .rail {
    left: 0;
    right: 0;
    background: var(--creux);
  }
  .part {
    background: var(--piste);
  }
  .eteint .part {
    background: var(--eteint);
  }
  .repere {
    bottom: -1px;
    width: 2px;
    height: 7px;
    border-radius: 1px;
    background: var(--blanc);
  }
  .bande {
    bottom: 6px;
    height: 2px;
    min-width: 2px;
    border-radius: 1px;
    background: var(--citron);
  }
  .course {
    left: 0;
    right: 0;
    bottom: 4.5px;
    height: 5px;
    pointer-events: none;
  }
  .point {
    position: absolute;
    left: -2.5px;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--citron);
    box-shadow: 0 0 0 1px var(--panneau);
  }
  /* Une source en main : ceux qui la prennent se montrent, les autres s'effacent. */
  .lie .corps {
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--citron) 45%, var(--panneau));
    cursor: copy;
  }
  .sourd {
    opacity: 0.4;
  }
  .vise .corps {
    background: color-mix(in srgb, var(--citron) 14%, var(--panneau));
    box-shadow: inset 0 0 0 1.5px var(--citron);
  }
  .saisie {
    position: absolute;
    left: 7px;
    right: 7px;
    top: 24px;
    height: 23px;
  }
</style>

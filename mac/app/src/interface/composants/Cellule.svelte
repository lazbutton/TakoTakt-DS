<script lang="ts">
  // La cellule : un réglage. Elle prend son identifiant, sa valeur (dans son unité) et la fonction à
  // appeler quand on la change ; elle ne connaît ni le magasin ni le moteur. Son nom, son écriture et
  // sa place sur la jauge viennent du registre. Ses gestes : manette.svelte.ts.
  import { ecrire, reglage, type IdReglage } from '../../gen/registre';
  import { TEXTES_COMPOSANTS } from '../textes/composants';
  import type { Changer } from './gestes';
  import type { Modulation } from './Jauge.svelte';
  import { Manette } from './manette.svelte';
  import Menu from './Menu.svelte';
  import Plaque from './Plaque.svelte';
  import { sansEffetDuMoteur } from './sansEffet';
  import Saisie from './Saisie.svelte';
  import { enTeinte } from './teintes';
  import { versNorme } from '../etendue';

  interface Props {
    id: IdReglage;
    valeur: number;
    changer: Changer;
    /** Une autre légende que celle du registre. */
    legende?: string | undefined;
    /** Ce que balaient les fils qui la visent. */
    modulation?: Modulation | undefined;
    /** Tenue ou non ; sans rien, elle l'est quand elle a le focus. */
    tenue?: boolean | undefined;
    /** On vient de la prendre. */
    prendre?: (() => void) | undefined;
    /** Il ne s'entend pas pour l'instant. Un réglage que le moteur ne suit pas encore (la note du registre) se
     * grise de lui-même, et sa bulle dit pourquoi. */
    sansEffet?: boolean;
    /** Pourquoi il ne s'entend pas : la cellule se grise, sa bulle le dit. */
    pourquoi?: string | undefined;
    premiere?: boolean;
    /** Sa part de la rangée. */
    part?: number;
    teinte?: string | undefined;
  }
  let {
    id,
    valeur,
    changer,
    legende,
    modulation,
    tenue,
    prendre,
    sansEffet = false,
    pourquoi,
    premiere = false,
    part = 1,
    teinte,
  }: Props = $props();

  const r = $derived(reglage(id));
  const ecrit = $derived(ecrire(r, valeur));
  const ignore = $derived(sansEffetDuMoteur(r) ?? pourquoi ?? null);
  // Un choix et une bascule se montrent en segments ; au-delà de seize, ils n'auraient plus de largeur.
  const nombre = $derived(r.genre === 'bascule' ? 2 : r.genre === 'choix' && r.choix.length <= 16 ? r.choix.length : 0);
  const manette = new Manette(() => ({
    id,
    valeur,
    changer,
    prendre,
    detail: ignore ?? (modulation === undefined ? undefined : TEXTES_COMPOSANTS.cellule.modulee),
  }));
  let plaque: HTMLElement | undefined = $state();

  function fermer(rendre: boolean): void {
    manette.ouverte = false;
    if (rendre) plaque?.focus();
  }
</script>

<div class="cellule" style={enTeinte(teinte)} style:flex-grow={part} data-reglage={id} {...manette.focus}>
  <Plaque
    bind:element={plaque}
    legende={legende ?? r.nom}
    texte={ecrit.texte}
    unite={ecrit.unite}
    place={nombre > 0 ? undefined : versNorme(r, valeur)}
    centre={r.centre === null ? undefined : versNorme(r, r.centre)}
    segments={nombre > 0 ? [Math.round(valeur - r.min), nombre] : undefined}
    {modulation}
    tenue={tenue ?? manette.prise}
    sansEffet={sansEffet || ignore !== null}
    title={ignore ?? undefined}
    {premiere}
    {...manette.attributs}
    {...manette.evenements}
  />
  {#if manette.ouverte && plaque}
    {#if r.genre === 'choix'}
      <Menu
        etiquette={TEXTES_COMPOSANTS.cellule.choisir(r.nomLong)}
        options={r.choix}
        choisi={Math.round(valeur)}
        ancre={plaque}
        choisir={manette.poser}
        {fermer}
      />
    {:else}
      <div class="saisie"><Saisie {r} {valeur} poser={manette.poser} {fermer} /></div>
    {/if}
  {/if}
</div>

<style>
  /* Au départ, chaque cellule a ses marges (18) ; le reste de la rangée se partage selon « part ». */
  .cellule {
    position: relative;
    flex: 1 1 18px;
    min-width: 0;
    display: flex;
    touch-action: none;
  }
  /* À la place exacte de la valeur. */
  .saisie {
    position: absolute;
    left: 6px;
    right: 6px;
    top: 21px;
    height: 23px;
  }
</style>

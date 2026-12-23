<script lang="ts">
  // Un des quatre modules du fût : Corps, Claque, Bruit, Couleur (ecran_corps, ecran_claque, ecran_bruit et
  // fx_saturation de la maquette). Huit réglages devant ; les autres sur une seconde page.
  import { MODULES, reglage, type IdReglage } from '../../../gen/registre';
  import { BATTERIE } from '../../../modele';
  import { BoutonNu, Menu, Module, nouveauGeste, Poignee } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { BATTERIE_TEXTES } from '../../textes/batterie';
  import { dessinBruit, dessinClaque, dessinCorps, dessinCouleur, type DessinId } from './dessins';
  import {
    allumerCouleur,
    batterieDe,
    couleurAllumee,
    donnerLaCouleur,
    passerEnCouches,
    telQuel,
    valeurMontree,
  } from './fut';
  import Jeu from './Jeu.svelte';
  import Reglette from './Reglette.svelte';

  type Couche = 'fut_corps' | 'fut_claque' | 'fut_bruit' | 'fut_couleur';
  interface Props {
    fut: number;
    module: Couche;
    /** La hauteur de l'écran du module. */
    haut: number;
  }
  let { fut, module, haut }: Props = $props();

  const fiche = $derived(MODULES.find((m) => m.module === module));
  const reglages = $derived(batterieDe(atelier.projet).futs[fut]?.reglages ?? {});
  const lire = (id: DessinId): number => valeurMontree(fut, reglages, id);
  const exact = $derived(telQuel(reglages));
  /** Un son de la DS tel quel n'a pas de corps : sa place montre les quatre réglages de la DS. */
  const deLaDs = $derived(exact && module === 'fut_corps');

  const actif = $derived(`${module}.actif` as IdReglage);
  const sorte = $derived(
    `${module}.${{ fut_corps: 'onde', fut_claque: 'sorte', fut_bruit: 'sorte', fut_couleur: 'genre' }[module]}` as IdReglage,
  );
  const allume = $derived(
    module === 'fut_couleur' ? couleurAllumee(reglages) : valeurMontree(fut, reglages, actif) >= 0.5,
  );
  const choisie = $derived(Math.round(valeurMontree(fut, reglages, sorte)));
  const nomChoisi = $derived(reglage(sorte).choix[choisie] ?? '');

  const devant = $derived((fiche?.facade ?? []).map((c) => `${module}.${c}` as IdReglage));
  const derriere = $derived(
    (fiche?.reglages ?? [])
      .filter((c) => !(fiche?.facade ?? []).includes(c) && !['actif', 'onde', 'sorte', 'genre', 'velocite'].includes(c))
      .map((c) => `${module}.${c}` as IdReglage),
  );
  const aUnePage = $derived(module === 'fut_couleur' || (derriere.length > 0 && !deLaDs));
  let page = $state(0);
  const enPlus = $derived(aUnePage && page === 1);

  function regler(id: IdReglage, v: number, geste: number): void {
    const avant =
      module === 'fut_couleur'
        ? donnerLaCouleur(fut, reglages, id)
        : telQuel(reglages)
          ? passerEnCouches(fut, reglages)
          : null;
    if (avant !== null) atelier.faire(avant, geste);
    atelier.regler({ tranche: BATTERIE, rang: fut, id }, v, geste);
  }
  function basculer(): void {
    if (module === 'fut_couleur') atelier.faire(allumerCouleur(fut, reglages, !allume));
    else regler(actif, allume ? 0 : 1, nouveauGeste());
  }
  let ancre = $state.raw<HTMLElement | null>(null);
  function fermer(rendre: boolean): void {
    if (rendre) ancre?.focus();
    ancre = null;
  }

  let largeur = $state(0);
  let tenu = $state(false);
  const corps = $derived(module === 'fut_corps' && largeur > 0 && !deLaDs ? dessinCorps(lire, largeur, haut) : null);
  const claque = $derived(module === 'fut_claque' && largeur > 0 ? dessinClaque(lire, largeur, haut) : '');
  const bruit = $derived(module === 'fut_bruit' && largeur > 0 ? dessinBruit(lire, largeur, haut) : []);
  const couleur = $derived(module === 'fut_couleur' && largeur > 0 ? dessinCouleur(lire, largeur, haut) : null);

  const titre = $derived(
    deLaDs
      ? BATTERIE_TEXTES.ds.titre
      : enPlus && module === 'fut_couleur'
        ? BATTERIE_TEXTES.jeu.titre
        : (fiche?.nom ?? ''),
  );
  const P = BATTERIE_TEXTES.poignees;
</script>

<div
  class="module"
  onfocusin={() => (tenu = true)}
  onfocusout={(e) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) tenu = false;
  }}
>
  <Module
    {titre}
    hauteur={haut}
    {tenu}
    allume={deLaDs || allume}
    basculer={deLaDs ? undefined : basculer}
    droite={deLaDs || enPlus ? undefined : nomChoisi}
    choisir={(a) => (ancre = a)}
  >
    {#snippet ecran()}
      <div class={['dessin', { eteint: !deLaDs && !allume }]} bind:clientWidth={largeur}>
        {#if corps !== null}
          <svg width={largeur} height={haut} aria-hidden="true">
            <line class="base" x1="14" x2={largeur - 14} y1={haut - 15.5} y2={haut - 15.5} />
            <path class="aire" d={corps.aire} />
            <path class="courbe" d={corps.enveloppe} />
            <path class="hauteur" d={corps.hauteur} />
            {#each corps.poignees as p, i (i)}
              <circle class="blanc" cx={p.x} cy={p.y} r="3.8" />
            {/each}
          </svg>
          <Poignee
            x={corps.poignees[0].x}
            y={corps.poignees[0].y}
            nom={P.chute}
            vertical={{
              id: 'fut_corps.chute',
              valeur: lire('fut_corps.chute'),
              changer: (v, g) => regler('fut_corps.chute', v, g),
            }}
          />
          <Poignee
            x={corps.poignees[1].x}
            y={corps.poignees[1].y}
            nom={P.vitesse}
            horizontal={{
              id: 'fut_corps.vitesse',
              valeur: lire('fut_corps.vitesse'),
              changer: (v, g) => regler('fut_corps.vitesse', v, g),
            }}
          />
        {:else if module === 'fut_claque' && largeur > 0}
          <svg width={largeur} height={haut} aria-hidden="true">
            <path class="blanche" d={claque} />
          </svg>
        {:else if module === 'fut_bruit' && largeur > 0}
          <svg width={largeur} height={haut} aria-hidden="true">
            {#each bruit as b, i (i)}
              <rect class="bruit" x={b.x - 1} y={b.y} width="2" height={b.h} rx="1" />
            {/each}
          </svg>
        {:else if couleur !== null}
          <svg width={largeur} height={haut} aria-hidden="true">
            <line class="base" x1="14" x2={largeur - 14} y1={couleur.ym} y2={couleur.ym} />
            <line class="base" x1={couleur.xm} x2={couleur.xm} y1="32" y2={haut - 10} />
            <line
              class="droit"
              x1={20}
              x2={largeur - 20}
              y1={couleur.ym + couleur.a / 1.32}
              y2={couleur.ym - couleur.a / 1.32}
            />
            <path class="aire douce" d={couleur.aire} />
            <path class="courbe" d={couleur.courbe} />
            <circle class="point" cx={couleur.point.x} cy={couleur.point.y} r="4.5" />
          </svg>
          <Poignee
            x={couleur.point.x}
            y={couleur.point.y}
            nom={P.saturation}
            vertical={{
              id: 'fut_couleur.saturation',
              valeur: lire('fut_couleur.saturation'),
              changer: (v, g) => regler('fut_couleur.saturation', v, g),
            }}
          />
        {/if}
      </div>
      {#if aUnePage}
        <div class={['plus', { vue: enPlus }]}>
          <BoutonNu
            icone="curseurs"
            etiquette={BATTERIE_TEXTES.pages(fiche?.nom ?? '')}
            enfonce={enPlus}
            onclick={() => (page = enPlus ? 0 : 1)}
          />
        </div>
      {/if}
    {/snippet}

    {#if deLaDs}
      <Reglette {fut} ids={['fut.ds_accord', 'fut.ds_declin', 'fut.ds_timbre', 'fut.ds_volume']} />
      <p>{BATTERIE_TEXTES.ds.mention}</p>
    {:else if enPlus && module === 'fut_couleur'}
      <Jeu {fut} />
    {:else}
      <Reglette {fut} ids={enPlus ? derriere : devant} />
    {/if}
  </Module>
</div>

{#if ancre !== null}
  <Menu
    etiquette={reglage(sorte).nomLong}
    options={reglage(sorte).choix}
    choisi={choisie}
    {ancre}
    choisir={(c) => regler(sorte, c, nouveauGeste())}
    {fermer}
  />
{/if}

<style>
  .module {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .dessin {
    position: absolute;
    inset: 0;
  }
  .dessin.eteint svg {
    opacity: 0.35;
  }
  svg {
    display: block;
    fill: none;
  }
  .base {
    stroke: var(--bord);
  }
  .droit {
    stroke: var(--creux);
    stroke-dasharray: 3 4;
  }
  .aire {
    fill: color-mix(in srgb, var(--piste) 15%, transparent);
  }
  .aire.douce {
    fill: color-mix(in srgb, var(--piste) 14%, transparent);
  }
  .courbe {
    stroke: var(--piste);
    stroke-width: 2.2;
    stroke-linejoin: round;
  }
  .hauteur {
    stroke: var(--citron);
    stroke-width: 1.8;
    stroke-dasharray: 5 4;
  }
  .blanche {
    stroke: var(--blanc);
    stroke-width: 1.8;
    stroke-linejoin: round;
  }
  circle.blanc {
    fill: var(--ecran);
    stroke: var(--blanc);
    stroke-width: 1.8;
  }
  circle.point {
    fill: var(--blanc);
  }
  rect.bruit {
    fill: color-mix(in srgb, var(--piste) 62%, var(--ecran));
  }
  /* La seconde page : visible sous la souris, au clavier quand on y arrive, et tant qu'on la regarde. */
  .plus {
    position: absolute;
    right: 8px;
    bottom: 6px;
    opacity: 0;
  }
  .module:hover .plus,
  .plus:focus-within,
  .plus.vue {
    opacity: 1;
  }
  p {
    margin: 0;
    padding: 0 9px 9px;
    font-size: 12px;
    color: var(--legende);
  }
</style>

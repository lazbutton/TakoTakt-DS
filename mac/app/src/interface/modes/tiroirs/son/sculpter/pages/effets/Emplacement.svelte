<script lang="ts">
  // Un emplacement de la chaîne (emplacement() des maquettes) : son numéro, son effet, son voyant, son petit dessin,
  // sa dose. Un clic le choisit, on le traîne à une autre place ; au clavier, les flèches le déplacent et Suppr le
  // retire ; le menu (clic droit, ou le chevron au survol) coupe, remplace, déplace, retire.
  import { ecrire, NOMBRES, reglage } from '../../../../../../../gen/registre';
  import type { Effet } from '../../../../../../../modele';
  import { BoutonNu, Menu, nouveauGeste, Saisie, Voyant } from '../../../../../../composants/grille';
  import { Manette } from '../../../../../../composants/manette.svelte';
  import { couper, deplacer, estAllume, retirer, type Chaine } from './chaine';
  import { EFFETS_DU_REGISTRE, moduleDe } from './facade';
  import type { Glisser } from './glisser.svelte';
  import { atelier } from '../../../../../../etat/atelier.svelte';
  import { EFFETS_SCULPTER as T } from '../../../../../../textes/sculpter-mouvement';
  import MiniEffet from './MiniEffet.svelte';
  import { idDe } from './effets';

  interface Props {
    rang: number;
    chaine: Chaine;
    choisi: boolean;
    glisser: Glisser;
    choisir: (rang: number) => void;
    /** Ouvrir la liste des effets pour cet emplacement, depuis cet élément. */
    proposer: (rang: number, ancre: HTMLElement) => void;
    /** Ce qu'on a déplacé ou retiré garde le focus. */
    suivre: (rang: number) => void;
  }
  let { rang, chaine, choisi, glisser, choisir, proposer, suivre }: Props = $props();

  const tranche = $derived(atelier.piste);
  const effet = $derived<Effet | null>(chaine[rang] ?? null);
  const module = $derived(effet === null ? undefined : moduleDe(effet.sorte));
  const nom = $derived(
    effet === null ? T.libre : (atelier.plugins.nomDe(tranche, rang, effet) ?? module?.nom ?? effet.sorte),
  );
  const allume = $derived(effet !== null && estAllume(effet));
  const id = $derived(
    effet?.plugin ? ('plugin.melange' as const) : module === undefined ? null : idDe(module, 'melange'),
  );
  const melange = $derived(id === null ? 0 : atelier.valeur({ tranche, rang, id }));

  const manette = new Manette(() => ({
    id: id ?? 'echo.melange',
    valeur: melange,
    changer: (v, geste) => {
      if (id !== null) atelier.regler({ tranche, rang, id }, v, geste);
    },
    nom: T.dose(nom),
  }));
  let dose: HTMLElement | undefined = $state();
  let menu = $state<HTMLElement | null>(null);

  const ecrit = $derived(id === null ? null : ecrire(reglage(id), melange));

  const actions = $derived(
    effet === null
      ? []
      : [
          { nom: allume ? T.actions.couper : T.actions.allumer, faire: basculer },
          { nom: T.actions.remplacer, faire: (ancre: HTMLElement) => proposer(rang, ancre) },
          ...(rang > 0 ? [{ nom: T.actions.avant, faire: () => bouger(rang - 1) }] : []),
          ...(rang < NOMBRES.emplacements - 1 ? [{ nom: T.actions.apres, faire: () => bouger(rang + 1) }] : []),
          { nom: T.actions.retirer, faire: enlever },
        ],
  );

  function basculer(): void {
    if (effet !== null) atelier.faire(couper(tranche, rang, effet), nouveauGeste());
  }
  function bouger(vers: number): void {
    const o = deplacer(tranche, chaine, rang, vers);
    if (o === null) return;
    atelier.faire(o, nouveauGeste());
    suivre(vers);
  }
  function enlever(): void {
    atelier.faire(retirer(tranche, rang), nouveauGeste());
    suivre(rang);
  }

  function cliquer(e: MouseEvent & { currentTarget: HTMLElement }): void {
    if (glisser.aGlisse) return;
    choisir(rang);
    if (effet === null) proposer(rang, e.currentTarget);
  }
  function appuyer(e: PointerEvent & { currentTarget: HTMLElement }): void {
    // Le glissé empêche le focus : on le donne, pour que les flèches et Suppr suivent le clic.
    if (effet !== null) glisser.appuyer(e, effet.sorte, rang);
    if (e.button === 0) e.currentTarget.focus();
  }
  function touche(e: KeyboardEvent & { currentTarget: HTMLElement }): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      choisir(rang);
      if (effet === null) proposer(rang, e.currentTarget);
    } else if (effet !== null && (e.key === 'Delete' || e.key === 'Backspace')) {
      e.preventDefault();
      enlever();
    } else if (effet !== null && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      bouger(rang + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  }
  function contexte(e: MouseEvent & { currentTarget: HTMLElement }): void {
    if (effet === null) return;
    e.preventDefault();
    choisir(rang);
    menu = e.currentTarget;
  }
</script>

<div
  class={[
    'emplacement',
    { choisi, vide: effet === null, vise: glisser.cible === rang, tire: glisser.tenu?.depuis === rang },
  ]}
  data-emplacement={rang}
>
  <div
    class="fond"
    role="button"
    tabindex="0"
    aria-label={T.emplacement(rang + 1, nom)}
    aria-pressed={choisi}
    onclick={cliquer}
    onpointerdown={appuyer}
    onkeydown={touche}
    oncontextmenu={contexte}
  ></div>
  <div class="tete">
    <span class="numero">{rang + 1}</span>
    <span class="nom">{nom}</span>
    <span class="pousse"></span>
    {#if effet !== null}
      <span class="chevron">
        <BoutonNu
          icone="bas"
          cote={18}
          taille={11}
          etiquette={T.menu(nom)}
          onclick={(e) => (menu = e.currentTarget as HTMLElement)}
        />
      </span>
      <button type="button" class="voyant" aria-label={T.allumer(nom)} aria-pressed={allume} onclick={basculer}>
        <Voyant {allume} taille={8} />
      </button>
    {/if}
  </div>
  {#if effet === null}
    <span class="plus" aria-hidden="true">+</span>
    <span class="parmi">{T.parmi(EFFETS_DU_REGISTRE.length)}</span>
  {:else}
    <div class="dessin"><MiniEffet sorte={effet.sorte} {allume} /></div>
    <div class="dose" {...manette.focus}>
      <span>{T.melange}</span>
      <span class="pousse"></span>
      <div class={['valeur', { tient: manette.prise }]} bind:this={dose} {...manette.attributs} {...manette.evenements}>
        {ecrit?.texte}{ecrit?.unite ? `\u00a0${ecrit.unite}` : ''}
      </div>
      {#if manette.ouverte && id !== null}
        <div class="saisie">
          <Saisie
            r={reglage(id)}
            valeur={melange}
            poser={manette.poser}
            fermer={(rendre) => {
              manette.ouverte = false;
              if (rendre) dose?.focus();
            }}
          />
        </div>
      {/if}
    </div>
  {/if}
</div>

{#if menu}
  <Menu
    etiquette={T.menu(nom)}
    options={actions.map((a) => a.nom)}
    choisi={-1}
    ancre={menu}
    choisir={(i) => {
      if (menu) actions[i]?.faire(menu);
    }}
    fermer={(rendre) => {
      if (rendre) menu?.focus();
      menu = null;
    }}
  />
{/if}

<style>
  .emplacement {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    height: 84px;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 9px 11px 8px;
    border-radius: 11px;
    background: var(--panneau);
  }
  .vide {
    background: none;
    box-shadow: inset 0 0 0 1px var(--filet);
  }
  .choisi {
    background: var(--releve);
    box-shadow: inset 0 0 0 1.5px var(--piste);
  }
  .vise {
    box-shadow: inset 0 0 0 1.5px var(--blanc);
  }
  .tire {
    opacity: 0.5;
  }
  .fond {
    position: absolute;
    inset: 0;
    border-radius: 11px;
    cursor: pointer;
    touch-action: none;
  }
  .tete,
  .dessin,
  .dose,
  .parmi,
  .plus {
    position: relative;
    pointer-events: none;
  }
  .tete {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    white-space: nowrap;
  }
  .numero {
    font-size: 10.5px;
    font-weight: 700;
    color: var(--discret);
  }
  .nom {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    font-weight: 680;
    color: var(--blanc);
  }
  .vide .nom {
    color: var(--discret);
  }
  .pousse {
    flex: 1;
  }
  /* Il passe par-dessus la fin du nom, au survol : il ne lui prend pas de place. */
  .chevron {
    position: absolute;
    right: 13px;
    top: -2px;
    display: flex;
    border-radius: 6px;
    background: var(--releve);
    pointer-events: auto;
    opacity: 0;
  }
  .emplacement:hover .chevron,
  .chevron:focus-within {
    opacity: 1;
  }
  .voyant {
    display: flex;
    margin: -8px;
    padding: 8px;
    border-radius: 9px;
    pointer-events: auto;
  }
  .plus {
    align-self: center;
    font-size: 22px;
    line-height: 22px;
    font-weight: 300;
    color: var(--discret);
  }
  .parmi {
    font-size: 10.5px;
    white-space: nowrap;
    overflow: hidden;
    color: var(--discret);
  }
  .dose {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 10.5px;
    color: var(--legende);
    white-space: nowrap;
  }
  .valeur {
    pointer-events: auto;
    cursor: ew-resize;
    border-radius: 4px;
    font-weight: 620;
    color: var(--second);
    touch-action: none;
  }
  .tient {
    box-shadow: 0 0 0 1.5px var(--blanc);
  }
  @media (max-width: 1300px) {
    .emplacement {
      padding-inline: 8px;
    }
    .tete {
      gap: 4px;
    }
    .nom {
      font-size: 12px;
    }
  }
  .saisie {
    position: absolute;
    right: 0;
    bottom: -4px;
    width: 56px;
    height: 20px;
    pointer-events: auto;
  }
</style>

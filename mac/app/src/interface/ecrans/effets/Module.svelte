<script lang="ts">
  // Un effet dans son emplacement : l'écran qui le dessine, la poignée qui le déplace, et les huit cellules
  // de sa façade, toutes tirées du registre (facade.ts).
  import { ecrire, reglage, versNorme, type IdReglage } from '../../../gen/registre';
  import type { Effet, Son } from '../../../modele';
  import {
    Cellule,
    CelluleLibre,
    Icone,
    Menu,
    Module,
    nouveauGeste,
    Poignee,
    Rang,
    type Modulation,
  } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { EFFETS as T } from '../../textes/effets';
  import { baisseDe } from './baisse';
  import Baisse from './Baisse.svelte';
  import { balayage } from './balayage';
  import { couper, estAllume } from './chaine';
  import { dessiner } from './dessins';
  import { basculesHorsFacade, casesDeFacade, moduleDe, type Case } from './facade';
  import type { Glisser } from './glisser.svelte';
  import SpectreDerriere from './SpectreDerriere.svelte';
  import Traces from './Traces.svelte';

  interface Props {
    tranche: number;
    rang: number;
    effet: Effet;
    son: Son | undefined;
    hauteur: number;
    /** La page montrée (la bande de l'Égaliseur). */
    page: number;
    choisirPage: (page: number) => void;
    glisser: Glisser;
    deplacer: (vers: number) => void;
    retirerIci: () => void;
  }
  let { tranche, rang, effet, son, hauteur, page, choisirPage, glisser, deplacer, retirerIci }: Props = $props();

  const module = $derived(moduleDe(effet.sorte));
  const nom = $derived(module?.nom ?? effet.sorte);
  const allume = $derived(estAllume(effet));
  const prefixe = $derived(module?.instances[0]?.prefixe ?? effet.sorte);
  const complet = (court: string): IdReglage => `${prefixe}.${court}` as IdReglage;
  const lire = (id: IdReglage): number => atelier.valeur({ tranche, rang, id });

  const cases = $derived(module ? casesDeFacade(module, { bande: page }, lire) : []);
  const rangees = $derived([cases.slice(0, 4), cases.slice(4, 8)]);
  const changer =
    (id: IdReglage) =>
    (v: number, geste: number): void =>
      atelier.regler({ tranche, rang, id }, v, geste);
  const modulations = $derived(atelier.regards.modulations(tranche));
  const modulation = (id: IdReglage): Modulation | undefined => balayage(son, rang, id, lire(id), modulations);
  // Un nom long (« Coupe-haut ») : sa case prend plus de la rangée, les autres se serrent.
  const long = (id: IdReglage): boolean => {
    const e = ecrire(reglage(id), lire(id));
    return e.unite === '' && e.texte.length >= 7;
  };

  // --- Le dessin ----------------------------------------------------------------------------------------

  let largeur = $state(0);
  const dessin = $derived(
    largeur > 0 && module
      ? dessiner(effet.sorte, {
          l: largeur,
          // La maquette dessine un point plus bas que son écran, qui le rogne.
          h: hauteur + 1,
          page,
          v: (court) => lire(complet(court)),
          places: cases.flatMap((c) => (c.sorte === 'reglage' ? [versNorme(reglage(c.id), lire(c.id))] : [])),
        })
      : null,
  );

  const spectre = $derived(allume ? atelier.regards.spectre(tranche) : null);

  // Le cadre du module qu'on tient : une cellule ou un point a le focus.
  let tenu = $state(false);
  const focus = (e: FocusEvent): void => {
    tenu = e.target instanceof HTMLElement && e.target.closest('[role="slider"], .cellule, .page') !== null;
  };

  // --- La poignée ---------------------------------------------------------------------------------------

  let ancre = $state<HTMLElement | null>(null);
  function fermer(rendre: boolean): void {
    const lieu = ancre;
    ancre = null;
    if (rendre && lieu?.isConnected) lieu.focus();
  }
  const bascules = $derived(module ? basculesHorsFacade(module) : []);
  const actions = $derived([
    { nom: allume ? T.menu.couper : T.menu.allumer, faire: () => atelier.faire(couper(tranche, rang, effet)) },
    ...(rang > 0 ? [{ nom: T.menu.avant, faire: () => deplacer(rang - 1) }] : []),
    ...(rang < 7 ? [{ nom: T.menu.apres, faire: () => deplacer(rang + 1) }] : []),
    ...bascules.map((id) => ({
      nom: T.menu.bascule(reglage(id).nom, lire(id) >= 0.5),
      faire: () => atelier.regler({ tranche, rang, id }, lire(id) >= 0.5 ? 0 : 1, nouveauGeste()),
    })),
    { nom: T.menu.retirer, faire: retirerIci },
  ]);

  const PAS: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 };
  function touche(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      if (!e.repeat) retirerIci();
      return;
    }
    const d = PAS[e.key];
    if (d === undefined) return;
    e.preventDefault();
    deplacer(rang + d);
  }

  /** La page d'à côté, en rond. */
  function tourner(c: Extract<Case, { sorte: 'page' }>, sens: number): void {
    choisirPage((page + sens + c.nombre) % c.nombre);
  }
  const SENS: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
</script>

<div
  class={['effet', { eteint: !allume }]}
  role="group"
  aria-label={T.module(rang + 1, nom)}
  data-sorte={effet.sorte}
  onfocusin={focus}
  onfocusout={() => (tenu = false)}
>
  <Module
    titre={T.module(rang + 1, nom)}
    {hauteur}
    {allume}
    {tenu}
    basculer={() => atelier.faire(couper(tranche, rang, effet))}
  >
    {#snippet ecran()}
      <div class="dessin" bind:clientWidth={largeur}>
        {#if dessin}
          {#if dessin.spectre && spectre}
            <SpectreDerriere bandes={spectre} place={dessin.spectre} l={largeur} h={hauteur + 1} />
          {/if}
          <Traces traces={dessin.traces} l={largeur} h={hauteur + 1} />
          {#if dessin.rail}
            <span
              class="baisse"
              style:left="{dessin.rail.x}px"
              style:top="{dessin.rail.y}px"
              style:height="{dessin.rail.h}px"
            >
              <Baisse db={baisseDe(atelier.magasin.baisses, tranche, rang)} nom={T.baisse(nom)} />
            </span>
          {/if}
          {#each dessin.points ?? [] as p (p.bande)}
            <span class="point" onfocusin={() => choisirPage(p.bande)}>
              <Poignee
                x={p.x}
                y={p.y}
                nom={T.point(nom, p.bande + 1)}
                horizontal={{
                  id: complet(p.horizontal.court),
                  valeur: lire(complet(p.horizontal.court)),
                  changer: changer(complet(p.horizontal.court)),
                  aLaPlace: p.horizontal.aLaPlace,
                }}
                vertical={{
                  id: complet(p.vertical.court),
                  valeur: lire(complet(p.vertical.court)),
                  changer: changer(complet(p.vertical.court)),
                  aLaPlace: p.vertical.aLaPlace,
                }}
              />
            </span>
          {/each}
        {/if}
      </div>
    {/snippet}
    {#snippet outils()}
      <button type="button" class="retirer" aria-label={T.retirer(nom)} onclick={retirerIci}>
        <Icone nom="croix" taille={14} />
      </button>
      <button
        type="button"
        class="poignee"
        data-poignee={rang}
        aria-label={T.poignee(nom)}
        aria-haspopup="listbox"
        title={T.comment}
        onpointerdown={(e) => glisser.appuyer(e, effet.sorte, rang)}
        onclick={(e) => {
          if (!glisser.aGlisse) ancre = e.currentTarget;
        }}
        onkeydown={touche}
      >
        <Icone nom="poignee" taille={18} />
      </button>
    {/snippet}

    {#each rangees as rangee, r (r)}
      <Rang>
        {#each rangee as c, i (c.sorte === 'page' ? `@${c.page}` : c.id)}
          {#if c.sorte === 'page'}
            <span
              class="page"
              role="presentation"
              onkeydown={(e) => {
                const sens = SENS[e.key];
                if (sens === undefined) return;
                e.preventDefault();
                tourner(c, sens);
              }}
            >
              <CelluleLibre
                legende={c.nom}
                texte={String(page + 1)}
                segments={[page, c.nombre]}
                premiere={i === 0}
                onclick={() => tourner(c, 1)}
              />
            </span>
          {:else}
            <span class={['case', { longue: long(c.id) }]}>
              <Cellule
                id={c.id}
                valeur={lire(c.id)}
                changer={changer(c.id)}
                legende={c.legende}
                modulation={modulation(c.id)}
                premiere={i === 0}
                part={long(c.id) ? 1.7 : 1}
              />
            </span>
          {/if}
        {/each}
      </Rang>
    {/each}
  </Module>
  {#if ancre}
    <Menu
      etiquette={T.menu.nom(nom)}
      options={actions.map((a) => a.nom)}
      choisi={-1}
      {ancre}
      choisir={(i) => actions[i]?.faire()}
      {fermer}
    />
  {/if}
</div>

<style>
  .effet {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    container: effet / inline-size;
  }
  /* Coupé : on le lit toujours, mais il se tait. */
  .eteint :global(.dessin),
  .eteint :global(.cellule),
  .eteint .page {
    opacity: 0.45;
  }
  .dessin {
    position: absolute;
    inset: 0;
  }
  .baisse {
    position: absolute;
  }
  /* Les points se posent en absolu dans le dessin. */
  .point {
    display: contents;
  }
  /* La case de page prend sa part de la rangée, comme les autres. */
  .page {
    flex: 1 1 18px;
    min-width: 0;
    display: flex;
  }
  /* 24 de côté, l'icône de 18 posée là où la maquette la met. */
  .poignee,
  .retirer {
    width: 24px;
    height: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    color: var(--discret);
  }
  .poignee {
    margin: -1px -4px 0 0;
    cursor: grab;
    touch-action: none;
  }
  .poignee:hover,
  .retirer:hover {
    background: var(--releve);
    color: var(--texte);
  }
  /* Retirer ne se montre qu'au module qu'on survole, ou à la poignée qu'on parcourt au clavier. */
  .retirer {
    margin-top: -1px;
    opacity: 0;
  }
  .effet:hover .retirer,
  .retirer:focus-visible,
  .retirer:has(+ .poignee:focus-visible) {
    opacity: 1;
  }
  /* L'enveloppe ne sert qu'à viser une cellule au nom long : elle ne change pas la rangée. */
  .case {
    display: contents;
  }
  .longue :global(.valeur) {
    font-size: 13px;
  }
  /* Une fenêtre étroite : les cellules se serrent au lieu de se chevaucher. */
  @container effet (max-width: 270px) {
    .effet :global(.plaque) {
      padding-inline: 4px;
    }
    .effet :global(.valeur) {
      font-size: 13px;
    }
    .effet .longue :global(.valeur) {
      font-size: 11px;
    }
    .effet :global(.legende) {
      font-size: 10px;
    }
    .effet :global(.unite) {
      margin-left: 2px;
      font-size: 10px;
    }
  }
</style>

<script lang="ts">
  // Effets (grille/SculpterEffets) : la chaîne des huit emplacements, l'écran de l'effet choisi en grand, ses réglages
  // en rangées. L'Égaliseur a sa courbe à poignées ; les autres, les dessins de l'écran Effets. Les gestes de la chaîne
  // (poser, déplacer, retirer, couper) sont ceux d'ecrans/effets/chaine.ts.
  import { tick } from 'svelte';

  import { NOMBRES } from '../../../../../../../gen/registre';
  import { Menu, nouveauGeste } from '../../../../../../composants/grille';
  import type { Effet } from '../../../../../../../modele';
  import { couper, deplacer, estAllume, poser, type Chaine } from './chaine';
  import { FAMILLES, moduleDe } from './facade';
  import { Glisser } from './glisser.svelte';
  import { atelier } from '../../../../../../etat/atelier.svelte';
  import { Garde, parmi } from '../../../../../../etat/garder';
  import { regarder } from '../../../../../../etat/regarder.svelte';
  import { EFFETS } from '../../../../../../textes/effets';
  import { SIMPLE_PLUGINS } from '../../../../../../textes/simple-plugins';
  import { EFFETS_SCULPTER as T } from '../../../../../../textes/sculpter-mouvement';
  import EtatDePlugin from '../../../../mixage/EtatDePlugin.svelte';
  import ListeDePlugins from '../../../../mixage/ListeDePlugins.svelte';
  import Corps from '../../Corps.svelte';
  import Rangee from '../../Rangee.svelte';
  import EcranEffet from './EcranEffet.svelte';
  import Egaliseur from './Egaliseur.svelte';
  import { bandeDe, rangeesDe } from './effets';
  import Emplacement from './Emplacement.svelte';
  import { reglagesMontres } from './montres';

  const EMPLACEMENTS = Array.from({ length: NOMBRES.emplacements }, (_, i) => i);
  const choisiGarde = new Garde('sculpter.emplacement', 0, parmi(NOMBRES.emplacements));

  const tranche = $derived(atelier.piste);
  const chaine = $derived<Chaine>(atelier.projet.pistes[tranche]?.effets ?? []);
  const choisi = $derived(choisiGarde.v);
  const effet = $derived(chaine[choisi] ?? null);
  const nomDe = (rang: number, e: Effet): string =>
    atelier.plugins.nomDe(tranche, rang, e) ?? moduleDe(e.sorte)?.nom ?? e.sorte;
  const nom = $derived(effet === null ? T.libre : nomDe(choisi, effet));
  const coteDs = $derived(!atelier.kit && atelier.valeur({ tranche, rang: 0, id: 'piste.cote' }) < 0.5);
  const rangees = $derived(
    effet === null ? [] : rangeesDe(effet.sorte, (id) => atelier.valeur({ tranche, rang: choisi, id })),
  );

  // Le spectre se voit derrière l'Égaliseur et les dessins gradués en fréquences.
  regarder(() => ({ spectres: true }));

  let largeur = $state(0);
  let hauteur = $state(0);

  /** La bande de l'Égaliseur qu'on tient. */
  let bande = $state(0);
  $effect.pre(() => {
    void choisi;
    void tranche;
    bande = 0;
  });

  // --- La liste des effets -------------------------------------------------------------------------------

  const NOMS = FAMILLES.flatMap((f) => f.effets);
  /** Devant chaque famille ; la première ligne est celle des plugins. */
  const TRAITS = FAMILLES.map((_, i) => FAMILLES.slice(0, i).reduce((n, f) => n + f.effets.length, 1));
  const choisiDe = (e: Effet | null): number => {
    if (e?.plugin) return 0;
    const i = NOMS.findIndex((m) => m.module === e?.sorte);
    return i < 0 ? -1 : i + 1;
  };
  let liste = $state.raw<{ rang: number; ancre: HTMLElement } | null>(null);

  function proposer(rang: number, ancre: HTMLElement): void {
    liste = { rang, ancre };
  }

  /** « Your plugins… » d'abord : la liste des plugins du Mac prend la place du menu. */
  let plugins = $state.raw<{ rang: number; ancre: HTMLElement } | null>(null);
  const OPTIONS = [SIMPLE_PLUGINS.lesTiens, ...NOMS.map((m) => m.nom)];

  function choisirEffet(rang: number, i: number, ancre: HTMLElement): void {
    if (i === 0) {
      queueMicrotask(() => (plugins = { rang, ancre }));
      return;
    }
    const m = NOMS[i - 1];
    if (m !== undefined) remplacer(rang, m.nom, () => atelier.faire(poser(tranche, rang, m.module), nouveauGeste()));
  }
  function remplacer(rang: number, par: string, faire: () => void): void {
    const avant = chaine[rang];
    const nomDAvant = avant ? nomDe(rang, avant) : null;
    faire();
    if (nomDAvant !== null) atelier.annoncer(EFFETS.remplace(nomDAvant, par));
    void suivre(rang);
  }

  /** Ce qu'on vient de poser ou de déplacer devient le choisi, et garde le focus. */
  async function suivre(rang: number): Promise<void> {
    choisiGarde.v = rang;
    await tick();
    const carte = document.querySelector(`[data-emplacement="${rang}"] [role="button"]`);
    if (carte instanceof HTMLElement) carte.focus();
  }

  // --- Le glissé ----------------------------------------------------------------------------------------

  const glisser = new Glisser((t, cible) => {
    if (t.depuis === null || typeof cible !== 'number') return;
    const o = deplacer(tranche, chaine, t.depuis, cible);
    if (o === null) return;
    atelier.faire(o, nouveauGeste());
    void suivre(cible);
  });

  function echapper(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || glisser.tenu === null) return;
    e.preventDefault();
    glisser.annuler();
  }

  function touche(e: FocusEvent): void {
    const cellule = e.target instanceof Element ? e.target.closest('[data-reglage]') : null;
    const n = bandeDe(cellule?.getAttribute('data-reglage') ?? '');
    if (n !== null) bande = n;
  }

  const actif = $derived(effet !== null && estAllume(effet));
  function basculer(): void {
    if (effet !== null) atelier.faire(couper(tranche, choisi, effet), nouveauGeste());
  }
</script>

<svelte:window
  onpointermove={glisser.bouger}
  onpointerup={glisser.lever}
  onpointercancel={() => glisser.annuler()}
  onblur={() => glisser.annuler()}
  onkeydown={echapper}
/>

<Corps etiquette={EFFETS.ecran}>
  <div class="chaine" role="group" aria-label={T.chaine}>
    {#each EMPLACEMENTS as rang (`${tranche}:${rang}`)}
      <Emplacement
        {rang}
        {chaine}
        choisi={rang === choisi}
        {glisser}
        choisir={(r) => (choisiGarde.v = r)}
        {proposer}
        suivre={(r) => void suivre(r)}
      />
    {/each}
  </div>

  {#if effet === null}
    <div class="vide">
      <p>{T.vide}</p>
      <button type="button" onclick={(e) => proposer(choisi, e.currentTarget)}>{T.choisir(choisi + 1)}</button>
    </div>
  {:else}
    <div class="ecran" style:--reste={3 - rangees.length}>
      <div class="toile" bind:clientWidth={largeur} bind:clientHeight={hauteur}>
        {#if largeur > 0 && hauteur > 0}
          {#if effet.plugin}
            <div class="plugin"><EtatDePlugin {tranche} rang={choisi} plugin={effet.plugin} hauteur={40} /></div>
          {:else if effet.sorte === 'egaliseur'}
            <Egaliseur l={largeur} h={hauteur} rang={choisi} tenue={bande} prendre={(n) => (bande = n)} />
          {:else}
            <EcranEffet l={largeur} h={hauteur} rang={choisi} sorte={effet.sorte} />
          {/if}
        {/if}
        {#if coteDs}<span class="ds">{EFFETS.coteDs}</span>{/if}
      </div>
    </div>
    <div class="rangees" onfocusin={touche}>
      {#if effet.plugin}
        <Rangee
          {nom}
          note={effet.plugin.editeur}
          reglages={[{ id: 'plugin.melange', rang: choisi }]}
          tete={104}
          allume={actif}
          {basculer}
        />
      {/if}
      {#each rangees as r, i (`${tranche} ${choisi} ${effet.sorte} ${i}`)}
        <Rangee
          nom={rangees.length === 1 ? nom : r.nom}
          note={r.note}
          reglages={reglagesMontres(r, tranche, choisi)}
          tete={104}
          allume={actif}
          {basculer}
        />
      {/each}
    </div>
  {/if}
</Corps>

{#if liste}
  <Menu
    etiquette={T.choisir(liste.rang + 1)}
    options={OPTIONS}
    choisi={choisiDe(chaine[liste.rang] ?? null)}
    traits={TRAITS}
    ancre={liste.ancre}
    choisir={(i) => {
      if (liste) choisirEffet(liste.rang, i, liste.ancre);
    }}
    fermer={(rendre) => {
      if (rendre) liste?.ancre.focus();
      liste = null;
    }}
  />
{:else if plugins}
  {const ici = $derived(plugins)}
  <ListeDePlugins
    nom={atelier.nomDe(tranche)}
    ancre={ici.ancre}
    choisir={(t) => remplacer(ici.rang, t.nom, () => atelier.plugins.poser(tranche, ici.rang, t))}
    fermer={(rendre) => {
      const { ancre } = ici;
      plugins = null;
      if (rendre) ancre.focus();
    }}
  />
{/if}

<style>
  .chaine {
    display: flex;
    gap: 8px;
    flex: none;
  }
  .ecran {
    flex: 1 1 178px;
    min-height: 70px;
    /* Moins de rangées : l'écran prend leur place. */
    max-height: calc(178px + var(--reste) * 90px);
    display: flex;
  }
  .toile {
    position: relative;
    flex: 1;
    min-width: 0;
    border-radius: 10px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
    overflow: hidden;
  }
  .plugin {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 24px;
  }
  .ds {
    position: absolute;
    top: 6px;
    left: 8px;
    font-size: 11px;
    color: var(--legende);
  }
  .rangees {
    display: flex;
    flex-direction: column;
    gap: 8px;
    flex: none;
  }
  .vide {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
  }
  .vide p {
    margin: 0;
    font-size: 13px;
    color: var(--discret);
  }
  .vide button {
    height: 32px;
    padding: 0 14px;
    border-radius: 9px;
    background: var(--releve);
    font-size: 13px;
    font-weight: 620;
  }
  .vide button:hover {
    background: var(--survol);
  }
</style>

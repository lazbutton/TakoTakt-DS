<script lang="ts">
  // Effets (grille/SculpterEffets) : la chaîne des huit emplacements, l'écran de l'effet choisi en grand, ses réglages
  // en rangées. L'Égaliseur a sa courbe à poignées ; les autres, les dessins de l'écran Effets. Les gestes de la chaîne
  // (poser, déplacer, retirer, couper) sont ceux d'ecrans/effets/chaine.ts.
  import { tick } from 'svelte';

  import { NOMBRES } from '../../../../../gen/registre';
  import { BATTERIE } from '../../../../../modele';
  import { Menu, nouveauGeste } from '../../../../composants/grille';
  import { couper, deplacer, estAllume, poser, type Chaine } from '../../../../ecrans/effets/chaine';
  import { FAMILLES, moduleDe } from '../../../../ecrans/effets/facade';
  import { Glisser } from '../../../../ecrans/effets/glisser.svelte';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { Garde, parmi } from '../../../../etat/garder';
  import { regarder } from '../../../../etat/regarder.svelte';
  import { EFFETS } from '../../../../textes/effets';
  import { EFFETS_SCULPTER as T } from '../../../../textes/sculpter-mouvement';
  import Corps from '../../Corps.svelte';
  import Rangee from '../../Rangee.svelte';
  import type { UnReglage } from '../../reglages';
  import EcranEffet from './EcranEffet.svelte';
  import Egaliseur from './Egaliseur.svelte';
  import { bandeDe, rangeesDe } from './effets';
  import Emplacement from './Emplacement.svelte';

  const EMPLACEMENTS = Array.from({ length: NOMBRES.emplacements }, (_, i) => i);
  const choisiGarde = new Garde('sculpter.emplacement', 0, parmi(NOMBRES.emplacements));

  const tranche = $derived(atelier.piste);
  const chaine = $derived<Chaine>(atelier.projet.pistes[tranche]?.effets ?? []);
  const choisi = $derived(choisiGarde.v);
  const effet = $derived(chaine[choisi] ?? null);
  const nom = $derived(effet === null ? T.libre : (moduleDe(effet.sorte)?.nom ?? effet.sorte));
  const coteDs = $derived(tranche !== BATTERIE && atelier.valeur({ tranche, rang: 0, id: 'piste.cote' }) < 0.5);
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
  const TRAITS = FAMILLES.slice(1).map((_, i) => FAMILLES.slice(0, i + 1).reduce((n, f) => n + f.effets.length, 0));
  let liste = $state.raw<{ rang: number; ancre: HTMLElement } | null>(null);

  function proposer(rang: number, ancre: HTMLElement): void {
    liste = { rang, ancre };
  }

  function choisirEffet(rang: number, i: number): void {
    const m = NOMS[i];
    if (m === undefined) return;
    const avant = chaine[rang];
    atelier.faire(poser(tranche, rang, m.module), nouveauGeste());
    if (avant) atelier.annoncer(EFFETS.remplace(moduleDe(avant.sorte)?.nom ?? avant.sorte, m.nom));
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

  /** Les réglages d'une rangée : les noms et les valeurs des types de bande s'écrivent plus court. */
  const reglagesDe = (r: (typeof rangees)[number]): UnReglage[] =>
    r.reglages.map(({ id, nom: n }): UnReglage => {
      const type = /\.bande\d_type$/.test(id);
      const largeurDeBande = /\.bande\d_largeur$/.test(id);
      return {
        id,
        rang: choisi,
        // Hors du premier emplacement, la cellule du lieu cherche ses fils sous « réglage@rang » et s'y arrête
        // (« réglage inconnu ») : une valeur donnée lui évite ce calcul, au prix de sa bande citron.
        ...(choisi === 0
          ? {}
          : {
              valeur: atelier.valeur({ tranche, rang: choisi, id }),
              changer: (v: number, geste: number) => atelier.regler({ tranche, rang: choisi, id }, v, geste),
            }),
        ...(n === undefined ? {} : { nom: n }),
        ...(largeurDeBande ? { unite: '' } : {}),
        ...(id === 'egaliseur.coupe_bas' ? { nom: T.egaliseur.coupeBas } : {}),
        ...(type ? { texte: T.egaliseur.types[atelier.valeur({ tranche, rang: choisi, id })] ?? '' } : {}),
      };
    });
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
          {#if effet.sorte === 'egaliseur'}
            <Egaliseur l={largeur} h={hauteur} rang={choisi} tenue={bande} prendre={(n) => (bande = n)} />
          {:else}
            <EcranEffet l={largeur} h={hauteur} rang={choisi} sorte={effet.sorte} />
          {/if}
        {/if}
        {#if coteDs}<span class="ds">{EFFETS.coteDs}</span>{/if}
      </div>
    </div>
    <div class="rangees" onfocusin={touche}>
      {#each rangees as r, i (`${tranche} ${choisi} ${effet.sorte} ${i}`)}
        <Rangee
          nom={rangees.length === 1 ? nom : r.nom}
          note={r.note}
          reglages={reglagesDe(r)}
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
    options={NOMS.map((m) => m.nom)}
    choisi={NOMS.findIndex((m) => m.module === chaine[liste?.rang ?? 0]?.sorte)}
    traits={TRAITS}
    ancre={liste.ancre}
    choisir={(i) => {
      if (liste) choisirEffet(liste.rang, i);
    }}
    fermer={(rendre) => {
      if (rendre) liste?.ancre.focus();
      liste = null;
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

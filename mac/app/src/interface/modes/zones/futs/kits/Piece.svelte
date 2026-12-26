<script lang="ts">
  // Les kits, à la place des lignes et de la loupe (S313 ; lesKits() d'outils/maquettes_batterie/ecrans.js) : une ligne par
  // kit, une colonne par fût, chaque case à sa vraie onde. Une case prend ce fût et lui seul ; le nom d'une ligne, le kit
  // entier, sauf les fûts épinglés ; la tête d'une colonne l'épingle. Les cases d'où vient ce qui joue sont allumées. Tes
  // kits gardés suivent, en défilant. Les flèches vont d'une case à l'autre, Échap revient au rythme.
  import { onMount } from 'svelte';

  import { Cap, enTeinte, nouveauGeste } from '../../../../composants/grille';
  import { ondeDuSample } from '../../../../ecrans/batterie/onde-du-sample';
  import { sonotheque } from '../../../../ecrans/sonotheque/sonotheque.svelte';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { futs } from '../../../../etat/futs.svelte';
  import { lieux } from '../../../../etat/lieux.svelte';
  import { modes } from '../../../../etat/modes.svelte';
  import { FUTS } from '../../../../textes/futs';
  import { FUTS_KITS as T } from '../../../../textes/futs-kits';
  import Epingle from '../../fut/Epingle.svelte';
  import { colonnesDe } from '../petite';
  import PetiteOnde from '../PetiteOnde.svelte';
  import { ECART, placerLesKits, TETE } from './place';
  import { caseVoisine, lignesDesKits, prendreLaCase, vientDe, type LigneDeKit } from './kits';

  const t = $derived(modes.taille.futs);
  const place = $derived(placerLesKits(t));
  const { largeur, hauteur, onde } = $derived(place);
  const colonnes = $derived(`${t.padsDesFuts + 10 - ECART}px repeat(8, ${largeur}px)`);

  const tranche = $derived(atelier.piste);
  const lignes = $derived(lignesDesKits(sonotheque.entrees, (id) => sonotheque.dejaLu(id)));
  const allumees = $derived(lignes.map((l) => l.cases.map((_, f) => vientDe(atelier.projet, tranche, f, l))));
  const premierMien = $derived(lignes.findIndex((l) => l.mien));

  /** La case où est le clavier : une seule s'atteint par Tab. */
  let ici = $state({ ligne: 0, colonne: futs.choisi });
  let boite: HTMLElement | undefined = $state();
  const case_ = (ou: { ligne: number; colonne: number }): HTMLElement | null =>
    boite?.querySelector<HTMLElement>(`[data-case="${ou.ligne} ${ou.colonne}"]`) ?? null;

  onMount(() => {
    ici = {
      ligne: Math.max(
        allumees.findIndex((l) => l[futs.choisi]),
        0,
      ),
      colonne: futs.choisi,
    };
    // Ouverts au clavier : il entre dans la grille.
    if (document.activeElement?.matches('button:focus-visible') === true) case_(ici)?.focus({ preventScroll: true });
  });

  function prendre(ligne: number, l: LigneDeKit, f: number): void {
    ici = { ligne, colonne: f };
    const o = prendreLaCase(atelier.projet, tranche, f, l);
    if (o === null) return;
    atelier.faire(o, nouveauGeste());
    // En lecture, la boucle le joue ; à l'arrêt, il se fait entendre une fois.
    futs.toucher(f, { entendre: !atelier.joue });
  }
  function prendreLeKit(ligne: number, l: LigneDeKit): void {
    ici = { ligne, colonne: -1 };
    void sonotheque.charger(l.entree);
  }

  function touche(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const vers = caseVoisine(ici, e.key, lignes.length);
    if (vers === null || !(e.target instanceof Element) || e.target.closest('[data-case]') === null) return;
    e.preventDefault();
    e.stopPropagation();
    ici = vers;
    case_(vers)?.focus();
  }
  function revenir(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || e.defaultPrevented || lieux.feuille !== null || modes.tiroir !== null) return;
    if (e.target instanceof Element && e.target.matches('input')) return;
    e.preventDefault();
    const dedans = boite?.contains(document.activeElement) === true;
    futs.vue = 'lignes';
    if (dedans) document.querySelector<HTMLElement>('[data-piece="tete"] [data-aide="futs-nom-du-kit"]')?.focus();
  }
</script>

<svelte:window onkeydown={revenir} />

<div class="kits" bind:this={boite} data-kits>
  <div class="tetes" style:grid-template-columns={colonnes} style:gap="{ECART}px" style:height="{TETE}px">
    <span></span>
    {#each futs.epingles as oui, f (f)}
      <button
        type="button"
        class="tete"
        aria-pressed={oui}
        aria-label={T.epingler(FUTS.nom(f))}
        data-aide="futs-kits-tete"
        data-colonne={f}
        style={enTeinte(futs.teinte(f))}
        onclick={() => futs.epingler(f)}
      >
        <span class="epingle"><Epingle taille={12} /></span>{FUTS.nom(f)}
      </button>
    {/each}
  </div>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="lignes" role="group" aria-label={T.grille} style:gap="{ECART}px" onkeydown={touche}>
    {#each lignes as l, i (l.entree.son.id)}
      {#if i === premierMien}<span class="miens"><Cap>{T.miens}</Cap></span>{/if}
      <div class="ligne" style:grid-template-columns={colonnes} style:gap="{ECART}px" style:height="{hauteur}px">
        <button
          type="button"
          class={['nom', { entier: allumees[i]?.every(Boolean) }]}
          style:width="{t.padsDesFuts}px"
          tabindex={ici.ligne === i && ici.colonne === -1 ? 0 : -1}
          aria-label={T.prendreLeKit(l.nom)}
          data-aide="futs-kits-nom"
          data-case="{i} -1"
          data-kit={l.nom}
          onclick={() => prendreLeKit(i, l)}
        >
          <span class="titre">{l.nom}</span>
          <span class="mots">{l.mots}</span>
        </button>
        {#each l.cases as c, f (f)}
          {const oui = $derived(allumees[i]?.[f] === true)}
          <button
            type="button"
            class={['case', { oui }]}
            style={enTeinte(futs.teinte(f))}
            tabindex={ici.ligne === i && ici.colonne === f ? 0 : -1}
            aria-pressed={oui}
            aria-label={T.prendre(FUTS.nom(f), c.nom, l.nom)}
            data-aide="futs-kits-case"
            data-case="{i} {f}"
            onclick={() => prendre(i, l, f)}
          >
            <span class="onde" style:width="{onde[0]}px" style:height="{onde[1]}px">
              <PetiteOnde
                fut={f}
                reglages={c.reglages}
                {tranche}
                place="kits {i} {f}"
                largeur={onde[0]}
                faite={c.echantillon && ondeDuSample(c.echantillon, c.reglages, colonnesDe(onde[0]))}
              />
            </span>
            <span class="son">{c.nom}</span>
          </button>
        {/each}
      </div>
    {/each}
  </div>
</div>

<style>
  .kits {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 4px;
    min-height: 0;
  }
  .tetes,
  .ligne {
    display: grid;
    flex: none;
  }
  .tete {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    border-radius: 8px;
    font-size: 12.5px;
    font-weight: 680;
    color: var(--second);
  }
  .tete:hover {
    background: var(--releve);
  }
  .tete[aria-pressed='true'] {
    color: var(--blanc);
    background: color-mix(in srgb, var(--piste) 42%, var(--panneau));
  }
  .epingle {
    color: var(--eteint);
  }
  [aria-pressed='true'] .epingle {
    color: var(--blanc);
  }
  /* Huit lignes tiennent juste ; les kits gardés viennent en défilant. */
  .lignes {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow: hidden auto;
    scrollbar-width: none;
  }
  .miens {
    flex: none;
    padding: 6px 0 2px;
  }
  .ligne {
    contain: layout;
  }
  .nom {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 1px;
    min-width: 0;
    padding: 0 12px;
    text-align: left;
    border-radius: 10px;
    background: var(--panneau);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--blanc) 7%, var(--panneau));
  }
  .nom:hover {
    background: var(--releve);
  }
  .entier {
    background: color-mix(in srgb, var(--piste) 32%, var(--panneau));
  }
  .titre,
  .mots,
  .son {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .titre {
    font-size: 14px;
    font-weight: 700;
    line-height: 1.2;
    color: var(--blanc);
  }
  .mots {
    font-size: 11px;
    font-weight: 520;
    line-height: 1.25;
    color: var(--legende);
  }
  .case {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    min-width: 0;
    overflow: hidden;
    border-radius: 9px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
  }
  .case:hover {
    background: color-mix(in srgb, var(--piste) 16%, var(--ecran));
  }
  .oui,
  .oui:hover {
    background: color-mix(in srgb, var(--piste) 62%, var(--ecran));
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--blanc) 40%, var(--piste));
  }
  .nom:focus-visible,
  .case:focus-visible {
    outline: 2px solid var(--blanc);
    outline-offset: -2px;
  }
  .onde {
    position: relative;
    flex: none;
  }
  .oui .onde {
    --piste: var(--blanc);
  }
  .son {
    font-size: 10.5px;
    font-weight: 620;
    line-height: 12px;
    color: var(--legende);
  }
  .oui .son {
    color: var(--blanc);
  }
</style>

<!--
  Le lieu d'une page de l'établi : les écrans au milieu, leurs noms au-dessus, la bande en bas ; à droite, sur un grand
  moniteur, la place de l'étagère. Une section lui donne ses places et dessine ses écrans (places.ts) ; il fait le reste,
  à toutes les tailles (taille.ts) :

    l'iPad couché, le Mac   deux écrans par rangée, chacun sous son nom
    l'iPad debout           les mêmes, l'un sous l'autre
    l'iPhone                une seule ligne de noms, deux écrans côte à côte : ceux d'une rangée de l'iPad. On en
                            touche un autre, il vient avec son voisin de rangée ; un écran qui partage sa place ne
                            change que cette place.

  Le fil du son (S420) s'y pose par trois morceaux, « gauche », « onglets », « droite ». Le mode d'emploi : LISEZMOI.md.
-->
<script lang="ts" module>
  export type { Acte, Ecran, Place, Pose } from './places';
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';

  import { atelier } from '../etat/atelier.svelte';
  import { etabli } from '../etat/etabli.svelte';
  import { ETABLI } from '../textes/etabli';
  import { largeurPetit } from './lettres';
  import { mesure } from './mesure.svelte';
  import Mot from './Mot.svelte';
  import { cleDeLaPlace, ecranVu, enBas, serieDe, type Acte, type Ecran, type Place, type Pose } from './places';
  import { CIBLE, COURT, ongletCourt } from './taille';
  import { bande as bandeTrouvee, etagere as etagereTrouvee } from './trouver';

  interface Props {
    /** La clé de la page, unique : l'état garde sous elle ses volets et sa rangée. */
    page: string;
    places: readonly Place[];
    /** Dessine cet écran, à la taille qu'on lui donne. */
    ecran?: Snippet<[Ecran, Pose]>;
    /** Le fil du son : le nom du son et ses flèches (« serre » : la place manque, elles s'en vont) ; ses onglets, à
     * cette taille chacun ; ses mots (COMPARE, KEEP, VARY). */
    gauche?: Snippet<[{ serre: boolean }]>;
    onglets?: Snippet<[{ largeur: number; hauteur: number }]>;
    droite?: Snippet;
    /** Combien le fil a d'étapes : 6 pour un instrument, 5 pour un kit. */
    etapes?: number;
    /** Ce que prendrait « gauche » avec ses deux flèches, en points de la page : sur un téléphone, c'est d'après elle
     * qu'elles s'en vont. Sans rien : ce que « gauche » prend. */
    pleine?: number;
    /** Une ligne à la place des noms des écrans (les familles, à PICK) : les écrans n'ont alors pas de nom. Elle reste
     * quand une feuille s'ouvre, à la place de son titre, et ferme la feuille elle-même. */
    rangee?: Snippet;
    /** Cette ligne est celle des familles : debout et à l'étroit, elle peut prendre deux lignes (`flex-wrap` dans le
     * morceau qu'on donne), et le socle lui en laisse la hauteur (taille.ts, « deuxLignes »). */
    familles?: boolean;
    /** Ce qui s'ouvre à la place des écrans ; le socle écrit son titre et CLOSE. */
    feuille?: {
      readonly titre: string;
      readonly contenu: Snippet<[{ largeur: number; hauteur: number }]>;
      /** Sur un téléphone, elle prend aussi la place de la bande. */
      readonly sansBande?: boolean;
    } | null;
    /** Sur un téléphone, la rangée qu'on voit tant qu'on n'en a amené aucune : la première, sinon celle-ci. */
    depart?: number;
    /** Il n'y a rien à montrer : ce que la place dit à la place. */
    manque?: string;
  }
  const {
    page,
    places,
    ecran,
    gauche,
    onglets,
    droite,
    etapes = 6,
    pleine,
    rangee,
    familles = false,
    feuille = null,
    depart = 0,
    manque,
  }: Props = $props();

  const auSon = $derived(onglets !== undefined);
  const t = $derived(
    mesure.pour({ etapes: auSon ? etapes : 0, compose: etabli.section === 'compose', familles: familles && auSon }),
  );
  const court = $derived(t.facon === 'court');
  /** Une ligne de noms et la rangée qu'on voit : le téléphone, et la fenêtre réduite d'un iPad. */
  const feuillets = $derived(court || t.etroit);
  const l = $derived(t.ecran);

  // --- Ce qu'on voit ------------------------------------------------------------------------------

  const borne = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
  const voletDe = (i: number): number =>
    borne(etabli.voletDe(cleDeLaPlace(page, i)), 0, (places[i]?.ecrans.length ?? 1) - 1);
  /** Sur un téléphone : la rangée qu'on voit, deux places côte à côte. */
  const rangeeVue = $derived(borne(etabli.rangeeDe(page, depart), 0, Math.max(Math.ceil(places.length / 2) - 1, 0)));
  /** Les places qu'on voit : toutes, ou les deux de la rangée. */
  const vues = $derived(
    feuillets ? [2 * rangeeVue, 2 * rangeeVue + 1].filter((i) => i < places.length) : places.map((_, i) => i),
  );
  /** Une place large emmène celle d'après, en colonne à sa droite (debout : en carré, dessous). */
  const suitUneLarge = (i: number): boolean => i > 0 && places[i - 1]?.large === true;

  function poseDe(i: number): Pose {
    const quel = etabli.quelDe(ecranVu(places[i] ?? { ecrans: [] }, voletDe(i))?.id ?? '');
    const debout = t.facon === 'debout' || t.etroit;
    if (places[i]?.large === true) {
      // La colonne d'après : un petit écran de large, ou son nom s'il est plus long.
      const nom = places[i + 1]?.ecrans[0]?.noms[0] ?? '';
      const colonne = court ? t.petit : Math.max(t.petit, Math.ceil((largeurPetit(nom) + 2) * 2.4 * t.z) + 8);
      return debout
        ? { largeur: l, hauteur: Math.round(l * 0.62), ou: 'etabli', quel }
        : { largeur: t.largeur - colonne - t.ecart, hauteur: l / 2, ou: 'etabli', quel };
    }
    if (suitUneLarge(i)) return { largeur: debout ? l : t.petit, hauteur: l / 2, ou: 'petite', quel };
    return { largeur: l, hauteur: l / 2, ou: 'etabli', quel };
  }

  // --- Les noms, au-dessus d'un écran ---------------------------------------------------------------

  /** Les pixels par point des noms et des mots d'action. */
  const kDesNoms = $derived(2.4 * t.z);
  const kDesActes = $derived(court ? 1.6 : 2.1 * t.z);
  /**
   * Plusieurs écrans pour une place : leurs noms se serrent pour tenir au-dessus d'un seul. On compte ce que la ligne
   * prend vraiment : ses marges, les mots d'action à leur taille, et sous un doigt les 44 points de chaque bouton (dont
   * 12 recouvrent ses voisins), qu'un nom court ne rend pas en rétrécissant. Cinq noms au-dessus d'un écran de 383
   * points (COMPOSE, debout) dépassaient de 6 sans cela.
   */
  function serrage(place: Place, actes: readonly Acte[]): { k: number; ecart: number } {
    const doigt = mesure.doigt;
    const prend = (large: number): number => (doigt ? Math.max(large, CIBLE - 12) : large);
    const noms = place.ecrans.map((e) => largeurPetit(e.noms[0] ?? '') + 2);
    const mots = actes.reduce((a, x) => a + prend((largeurPetit(x.mot) + 8) * kDesActes), 0);
    // Le vide qui pousse les mots d'action à droite compte pour un : il a ses deux écarts.
    const n = noms.length + (actes.length > 0 ? actes.length + 1 : 0);
    const total = (k: number, ecart: number): number =>
      (doigt ? 18 : 8) + noms.reduce((a, points) => a + prend(points * k), 0) + mots + ecart * (n - 1);
    for (const ecart of [22, 12, 8])
      for (let k = kDesNoms; k >= K_MIN; k -= 0.05) if (total(k, ecart) <= l) return { k, ecart };
    return { k: K_MIN, ecart: 8 };
  }
  /** En dessous, un nom ne se lit plus. */
  const K_MIN = 1.2;

  // --- Sur un téléphone : une seule ligne de noms -----------------------------------------------------

  interface Nom {
    readonly texte: string;
    readonly dire: string;
    readonly allume: boolean;
    readonly chiffre: boolean;
    readonly faire: () => void;
  }
  /** Amène cet écran : sa rangée vient avec lui, sa place le montre, et lequel de sa série s'il le faut. */
  function vers(i: number, j: number, id: string, quel?: number): () => void {
    return () => {
      etabli.amener(page, Math.floor(i / 2));
      if ((places[i]?.ecrans.length ?? 1) > 1) etabli.amenerLeVolet(cleDeLaPlace(page, i), j);
      if (quel !== undefined) etabli.regler(id, quel);
    };
  }
  const ligne = $derived.by(() => {
    const noms: Nom[] = [];
    const nommees: number[] = [];
    places.forEach((place, i) => {
      const la = vues.includes(i);
      place.ecrans.forEach((e, j) => {
        if (e.sansNom === true) return;
        if (!nommees.includes(i)) nommees.push(i);
        const vu = la && voletDe(i) === j;
        const quel = etabli.quelDe(e.id);
        const serie = serieDe(e.noms);
        const un = (texte: string, allume: boolean, faire: () => void, dire = texte, chiffre = false): void => {
          noms.push({ texte, dire, allume, chiffre, faire });
        };
        if (e.noms.length <= 1) un(e.noms[0] ?? e.id, vu, vers(i, j, e.id));
        else if (serie === null) e.noms.forEach((n, q) => un(n, vu && quel === q, vers(i, j, e.id, q)));
        else {
          un(serie.mot, vu, vers(i, j, e.id));
          // Celui qu'on règle montre ses numéros (LFO 1 2 3 4).
          if (vu) serie.suites.forEach((s, q) => un(s, quel === q, vers(i, j, e.id, q), e.noms[q], true));
        }
      });
    });
    const actes = vues.flatMap((i) => ecranVu(places[i] ?? { ecrans: [] }, voletDe(i))?.actes ?? []);
    // Tout se compte : les mots d'action, l'écart entre tous, un peu d'air entre deux places, les marges de la ligne.
    const large = (n: Nom, k: number): number =>
      Math.max((largeurPetit(n.texte) + 2) * k, n.chiffre ? CHIFFRE - 12 : 0);
    const unites = noms.reduce((a, n) => a + largeurPetit(n.texte) + 2, 0);
    const fixe = (ec: number): number =>
      actes.reduce((a, x) => a + (largeurPetit(x.mot) + 8) * 1.6, 0) +
      ec * (noms.length + (actes.length > 0 ? actes.length + 1 : 0) - 1) +
      6 * Math.max(nommees.length - 1, 0) +
      14;
    let [k, ecart] = [2.1, 14];
    for (const ec of [14, 10, 7]) {
      ecart = ec;
      k = borne((t.largeur - fixe(ec)) / Math.max(unites, 1), 1.4, 2.1);
      if (noms.reduce((a, n) => a + large(n, k), 0) + fixe(ec) <= t.largeur) break;
    }
    return { noms, actes, k, ecart };
  });
  /** Un numéro d'une série, sous un doigt : sa largeur. */
  const CHIFFRE = 44;

  // --- Le fil du son, sur un téléphone ----------------------------------------------------------------

  let lGauche = $state(0);
  let lDroite = $state(0);
  /** Les flèches s'en vont d'après la place qu'elles prendraient, jamais d'après celle qu'elles viennent de laisser. */
  const serre = $derived(court && ongletCourt(t.largeur, (pleine ?? lGauche) + lDroite + 12, etapes).serre);
  const onglet = $derived(court ? ongletCourt(t.largeur, lGauche + lDroite + 12, etapes).l : t.onglet.l);

  // --- La bande, l'étagère ------------------------------------------------------------------------

  const Bande = bandeTrouvee();
  const Etagere = etagereTrouvee();
  let hBande = $state(0);
  const quoi = $derived(enBas(etabli.section, atelier.kit));
  const sansBande = $derived(feuillets && feuille?.sansBande === true);
  /** La hauteur que prend une feuille : une rangée d'écrans ; debout, deux. */
  const hFeuille = $derived(t.facon === 'debout' || t.etroit ? l + t.legende + t.entre : l / 2);
</script>

{#snippet actesDe(actes: readonly Acte[])}
  {#if actes.length > 0}
    <span class="vide"></span>
    {#each actes as a (a.mot)}
      <button
        type="button"
        class="acte"
        aria-label={a.dire ?? a.mot}
        aria-pressed={a.allume === true}
        onclick={a.faire}
      >
        <Mot texte={a.mot} k={kDesActes} gris={a.allume === true ? 15 : 10} cadre propose={a.propose === true} />
      </button>
    {/each}
  {/if}
{/snippet}

{#snippet legendeDe(i: number)}
  {const place = $derived(places[i])}
  {const vu = $derived(place === undefined ? undefined : ecranVu(place, voletDe(i)))}
  {#if place !== undefined && vu !== undefined}
    {const actes = $derived(vu.actes ?? [])}
    {#if place.ecrans.length > 1}
      {const s = $derived(serrage(place, actes))}
      <div class="legende" role="tablist" style:gap="{s.ecart}px">
        {#each place.ecrans as e, j (e.id)}
          {const la = $derived(j === voletDe(i))}
          <button
            type="button"
            role="tab"
            aria-selected={la}
            aria-label={e.noms[0] ?? e.id}
            onclick={() => etabli.amenerLeVolet(cleDeLaPlace(page, i), j)}
          >
            <Mot texte={e.noms[0] ?? e.id} k={s.k} gris={la ? 15 : 7} />
          </button>
        {/each}
        {@render actesDe(actes)}
      </div>
    {:else if vu.noms.length > 1}
      <div class="legende" role="tablist">
        {#each vu.noms as n, q (n)}
          {const la = $derived(q === etabli.quelDe(vu.id))}
          <button type="button" role="tab" aria-selected={la} aria-label={n} onclick={() => etabli.regler(vu.id, q)}>
            <Mot texte={n} k={kDesNoms} gris={la ? 15 : 7} />
          </button>
        {/each}
        {@render actesDe(actes)}
      </div>
    {:else}
      <div class="legende">
        <span class="nom"><Mot texte={vu.noms[0] ?? vu.id} k={kDesNoms} gris={8} /></span>
        {@render actesDe(actes)}
      </div>
    {/if}
  {/if}
{/snippet}

{#snippet ecranDe(i: number)}
  {const place = $derived(places[i])}
  {const vu = $derived(place === undefined ? undefined : ecranVu(place, voletDe(i)))}
  {#if vu !== undefined}
    {const pose = $derived(poseDe(i))}
    <div
      class={['ecran', { petite: pose.ou === 'petite' }]}
      data-pose={vu.id}
      style:width="{pose.largeur}px"
      style:height="{pose.hauteur}px"
    >
      {#key vu.id}{@render ecran?.(vu, pose)}{/key}
    </div>
  {/if}
{/snippet}

{#snippet fermer()}
  <button type="button" class="acte" aria-label={ETABLI.fermer} onclick={() => etabli.fermer()}>
    <Mot texte={ETABLI.fermer} k={kDesActes} gris={10} cadre />
  </button>
{/snippet}

<div
  class={['lieu', t.facon, { etroit: t.etroit, vaste: t.etagere > 0 }]}
  data-page={page}
  style:--l="{l}px"
  style:--w="{t.largeur}px"
  style:--g="{t.ecart}px"
  style:--gv="{t.entre}px"
  style:--hl="{t.legende}px"
  style:--col={t.colonnes}
  style:--s="{t.etagere}px"
  style:--q="{t.petit}px"
  style:--ht="{t.tete}px"
>
  <div class="etabli">
    {#if onglets !== undefined}
      {#if court}
        <div class="haut-son">
          <div class="bord" bind:clientWidth={lGauche}>{@render gauche?.({ serre })}</div>
          <div class="onglets" role="tablist">{@render onglets({ largeur: onglet, hauteur: COURT.haut })}</div>
          <div class="bord" bind:clientWidth={lDroite}>{@render droite?.()}</div>
        </div>
      {:else}
        <div class="tete">
          {@render gauche?.({ serre: false })}
          <span class="vide"></span>
          {@render droite?.()}
        </div>
        <div class="onglets" role="tablist">{@render onglets({ largeur: t.onglet.l, hauteur: t.onglet.h })}</div>
      {/if}
    {/if}

    <div class="tuiles">
      {#if feuille !== null}
        {#if rangee !== undefined}
          <div class={['legende', 'toute', 'rangee', { deux: t.deuxLignes }]}>{@render rangee()}</div>
        {:else}
          <div class="legende toute">
            <span class="nom"><Mot texte={feuille.titre} k={kDesNoms} gris={8} /></span>
            <span class="vide"></span>
            {@render fermer()}
          </div>
        {/if}
        <div class="feuille" data-feuille={feuille.titre} style:min-height="{hFeuille}px">
          {@render feuille.contenu({ largeur: t.largeur, hauteur: hFeuille })}
        </div>
      {:else if places.length === 0}
        <div class="manque" style:height="{l / 2}px"><Mot texte={manque ?? page} r={3} k={kDesNoms} gris={6} /></div>
      {:else if feuillets}
        {#if rangee !== undefined}
          <div class={['legende', 'toute', 'rangee', { deux: t.deuxLignes }]}>{@render rangee()}</div>
        {:else}
          <div
            class="legende toute feuillets"
            role="tablist"
            aria-label={ETABLI.dire.ecrans}
            style:column-gap="{ligne.ecart}px"
          >
            {#each ligne.noms as n, rang (rang)}
              <button
                type="button"
                role="tab"
                class={{ chiffre: n.chiffre }}
                aria-selected={n.allume}
                aria-label={n.dire}
                onclick={n.faire}
              >
                <Mot texte={n.texte} k={ligne.k} gris={n.allume ? 15 : 7} />
              </button>
            {/each}
            {@render actesDe(ligne.actes)}
          </div>
        {/if}
        {#if vues.some((i) => places[i]?.large === true)}
          <div class="large nu">
            {#each vues as i (i)}{@render ecranDe(i)}{/each}
          </div>
        {:else}
          {#each vues as i (i)}{@render ecranDe(i)}{/each}
        {/if}
      {:else}
        {#if rangee !== undefined}<div class={['legende', 'toute', 'rangee', { deux: t.deuxLignes }]}>
            {@render rangee()}
          </div>{/if}
        {#each places as place, i (i)}
          {#if place.large === true && t.facon === 'couche'}
            <section class="tuile large" data-place={cleDeLaPlace(page, i)}>
              {@render legendeDe(i)}
              {#if places[i + 1] !== undefined}{@render legendeDe(i + 1)}{:else}<span></span>{/if}
              {@render ecranDe(i)}
              {#if places[i + 1] !== undefined}{@render ecranDe(i + 1)}{/if}
            </section>
          {:else if !(suitUneLarge(i) && t.facon === 'couche')}
            <section class="tuile" data-place={cleDeLaPlace(page, i)}>
              {#if rangee === undefined}{@render legendeDe(i)}{/if}
              {@render ecranDe(i)}
            </section>
          {/if}
        {/each}
      {/if}
    </div>

    {#if !sansBande}
      <div
        class="bande"
        role="group"
        aria-label={ETABLI.dire.bande}
        data-bande={quoi}
        bind:clientHeight={hBande}
        style:height={feuillets ? null : `${t.bande.h}px`}
      >
        {#if Bande !== null}
          {#if hBande > 0}<Bande largeur={t.largeur} hauteur={hBande} touches={t.bande.touches} {quoi} />{/if}
        {:else}
          <Mot texte={ETABLI.bande[quoi]} k={kDesNoms} gris={4} />
        {/if}
      </div>
    {/if}
  </div>

  {#if t.etagere > 0}
    <aside class="etagere" aria-label={ETABLI.dire.etagere}>
      {#if Etagere !== null}<Etagere largeur={t.etagere} combien={t.surEtagere} />{/if}
    </aside>
  {/if}
</div>

<style>
  .lieu {
    box-sizing: border-box;
    height: 100%;
    overflow: hidden;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    gap: var(--g);
    padding: 2px var(--g) 20px;
  }
  .etabli {
    display: grid;
    align-content: center;
    gap: var(--gv);
    min-height: 100%;
    width: var(--w);
  }
  .vide {
    flex: 1;
  }
  /* Un grand moniteur : à portée de main, ce que la section ne montre pas. */
  .etagere {
    width: var(--s);
    height: 100%;
    display: grid;
    align-content: space-between;
  }

  /* Le fil du son : son nom et ses mots, puis ses onglets. */
  .tete {
    display: flex;
    align-items: center;
    gap: 12px;
    height: var(--ht);
  }
  .onglets {
    display: flex;
    justify-content: space-between;
  }

  .tuiles {
    display: grid;
    grid-template-columns: repeat(var(--col), var(--l));
    gap: var(--gv) var(--g);
    justify-content: center;
  }
  .tuile {
    display: grid;
  }
  .legende {
    display: flex;
    align-items: center;
    gap: 22px;
    height: var(--hl);
    padding: 0 4px 6px;
    box-sizing: border-box;
  }
  .legende button {
    height: 30px;
    display: grid;
    place-items: center;
  }
  .toute {
    grid-column: 1 / -1;
  }
  .rangee {
    margin-bottom: calc(-1 * var(--gv));
  }
  /* Les familles, debout et à l'étroit : deux lignes. */
  .rangee.deux {
    height: auto;
    min-height: calc(2 * var(--hl));
    flex-wrap: wrap;
    padding-bottom: 8px;
  }
  .ecran {
    display: grid;
  }
  /* La grille des notes sur toute la largeur, les quatre demandes en colonne à sa droite. */
  .large {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: var(--g);
  }
  .feuille {
    grid-column: 1 / -1;
    display: grid;
  }
  /* Sous son titre comme un écran sous son nom : sans l'intervalle, elle prend la place exacte des écrans. */
  .lieu:not(.court) .legende + .feuille {
    margin-top: calc(-1 * var(--gv));
  }
  .manque {
    grid-column: 1 / -1;
    display: grid;
    place-items: center;
  }
  .bande {
    display: grid;
    place-items: center;
    overflow: hidden;
    touch-action: none;
  }

  /* Sous un doigt : des cibles de 44 points, sans rien déplacer. */
  @media (pointer: coarse) {
    .legende button {
      min-height: 44px;
      min-width: 44px;
      margin: -7px -6px;
      padding: 0 6px;
    }
    .legende {
      gap: 28px;
      padding-inline: 10px 8px;
    }
  }

  /* L'iPhone, à l'horizontal : la hauteur est comptée. Une ligne de noms, deux écrans, la bande qui prend le reste. */
  .court {
    padding: 0 var(--g) 8px;
  }
  .court .etabli {
    display: flex;
    flex-direction: column;
    align-content: normal;
    min-height: 0;
    height: 100%;
  }
  .court .tuiles {
    flex: none;
  }
  .court .legende {
    gap: 10px;
  }
  .court .feuillets,
  .court .rangee {
    height: 40px;
    flex-wrap: nowrap;
    gap: 0 14px;
    padding: 0 6px;
    margin-bottom: calc(-1 * var(--gv) + 2px);
  }
  .court .legende button {
    flex: none;
    height: 44px;
    min-height: 44px;
    min-width: 44px;
    margin: -2px -6px;
    padding: 0 6px;
  }
  .court .haut-son {
    flex: none;
    display: flex;
    align-items: center;
    gap: 6px;
    height: 44px;
  }
  .court .haut-son .bord {
    flex: none;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .court .haut-son .onglets {
    flex: 1;
    min-width: 0;
  }
  .court .bande {
    flex: 1 1 auto;
    min-height: 62px;
    max-height: 130px;
  }

  /* La fenêtre réduite d'un iPad : les noms du téléphone, sur plusieurs lignes au besoin ; les deux écrans d'une rangée
     l'un sous l'autre ; la bande prend ce qui reste. */
  .etroit {
    padding: 0 var(--g) 8px;
  }
  .etroit .etabli {
    display: flex;
    flex-direction: column;
    align-content: normal;
    min-height: 0;
    height: 100%;
  }
  .etroit .tuiles {
    flex: none;
  }
  .etroit .legende {
    height: auto;
    min-height: var(--hl);
    flex-wrap: wrap;
    row-gap: 0;
    column-gap: 14px;
    justify-content: center;
    padding-bottom: 0;
  }
  .etroit .large {
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
  }
  .etroit .tete {
    flex-wrap: wrap;
    justify-content: center;
    height: auto;
    min-height: var(--ht);
  }
  .etroit .onglets {
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--gv) 14px;
  }
  .etroit .bande {
    flex: 1 1 auto;
    min-height: 62px;
    max-height: 130px;
  }
</style>

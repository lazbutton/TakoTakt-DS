<script lang="ts">
  // La grille d'une piste (grille(), noms_rangees(), sur_accords(), numeros() des maquettes) : au-dessus, l'accord sous
  // lequel on écrit ; à gauche, le nom des rangées ; un pad par pas et par rangée ; dessous, les numéros. Elle prend
  // la place qu'on lui donne : à 1440 × 900, des pads de 56 points de large.
  //
  // Toute la grille est une seule zone sous la main : la case se calcule de la place de la souris, pour qu'un trait
  // rapide n'en saute aucune. Ce qu'on y fait est dans composer.svelte.ts.
  import { Icone, Pad, Repere } from '../../composants/grille';
  import { MESURE } from '../../ecrans/pas/partition';
  import { atelier } from '../../etat/atelier.svelte';
  import { lieux, MESURES, PAS_PAR_MESURE } from '../../etat/lieux.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { lecture } from '../../fenetre/lecture.svelte';
  import { COMPOSER } from '../../textes/composer';
  import { nomDePiste } from '../../etat/vues';
  import { composer } from './composer.svelte';
  import { lettresDe, type Case, type Cellule } from './grille';

  const T = COMPOSER;
  /** Ce qu'un temps ajoute à l'écart entre deux pads (PT des maquettes). */
  const ECART_DU_TEMPS = 7;
  /** Près du bord droit d'une note, en pixels : on tire sa durée. */
  const BORD = 12;
  /** Tenue plus longtemps (ms, par l'heure des événements), une note se choisit au lieu de se retirer. */
  const LONGTEMPS = 350;
  /** Sous ce mouvement, en pixels, la force ne bouge pas. */
  const SEUIL = 3;

  let largeur = $state(992);
  let hauteur = $state(307);
  let zone: HTMLElement | undefined = $state();

  const grille = $derived(composer.grille);
  const mesure = $derived(composer.mesure);
  const tenue = $derived(composer.tenue);
  const n = $derived(mesure.rangees.length);
  const colonnes = $derived(mesure.colonnes);

  // Les mesures : un temps occupe toujours la même place, quel que soit le nombre de pas qu'il contient.
  const ecart = $derived(colonnes > 16 ? 3 : 5);
  const unTemps = $derived((largeur - 3 * (5 + ECART_DU_TEMPS)) / 4);
  const pw = $derived(Math.floor((unTemps - (grille.parTemps - 1) * ecart) / grille.parTemps));
  const tempsPlein = $derived(grille.parTemps * pw + (grille.parTemps - 1) * ecart + 5 + ECART_DU_TEMPS);
  const ecartV = $derived(n > 12 ? 2 : n > 8 ? 3 : 5);
  const ph = $derived(Math.max(Math.floor((hauteur - (n - 1) * ecartV) / n), 4));
  const x = (c: number): number => Math.floor(c / grille.parTemps) * tempsPlein + (c % grille.parTemps) * (pw + ecart);
  const y = (r: number): number => r * (ph + ecartV);
  /** Ce qui sépare une case de la précédente. */
  const avant = (c: number): number => (c % grille.parTemps === 0 ? 5 + ECART_DU_TEMPS : ecart);

  /** La colonne où passe la lecture, dans les quatre mesures de la boucle ; −1 : ailleurs, ou à l'arrêt. */
  const joue = $derived.by(() => {
    // Au pas près, tant qu'une colonne vaut un pas ou plus : magasin.position change à chaque image, et ferait regarder
    // leur colonne à tous les pads. À 1/32 ou en triolets, la colonne change au milieu d'un pas : il la faut alors.
    const auPas = PAS_PAR_MESURE % colonnes === 0;
    const p = atelier.ecoute !== null ? null : auPas ? lecture.position : magasin.position;
    if (p === null || p.lecture !== 1) return -1;
    const pas = (Math.max(p.pas_morceau, 0) % (MESURES * PAS_PAR_MESURE)) - lieux.mesure * PAS_PAR_MESURE;
    return pas < 0 || pas >= PAS_PAR_MESURE ? -1 : Math.floor((pas * colonnes) / PAS_PAR_MESURE);
  });

  /** Un accord se choisit en entier, un arpège au hasard aussi : le cadre prend toute la colonne. */
  const enColonne = $derived(
    grille.genre === 'accords' ||
      (grille.genre === 'arpege' && mesure.cellules.filter((c) => c.c === tenue?.c && c.quoi === 'note').length > 1),
  );
  const estTenue = (c: Cellule): boolean => !enColonne && tenue !== null && c.r === tenue.r && c.c === tenue.c;
  const rayon = $derived(ph < 20 || pw < 30 ? 5 : 7);

  const nomDeLaCase = (c: Cellule): string => {
    const r = mesure.rangees[c.r];
    const [court, long] = [r?.court ?? '', r?.long ?? ''];
    const rangee =
      grille.genre === 'basse'
        ? `${court} ${long}`
        : grille.genre === 'melodie' || grille.genre === 'arpege'
          ? court + long
          : court;
    return T.case(c.nom !== '' ? c.nom : rangee, c.c + 1);
  };

  // --- La main ---------------------------------------------------------------------------------------------

  interface Main extends Case {
    readonly bord: boolean;
  }
  /** La case sous ce point ; hors de la grille, la plus proche. */
  function sous(e: PointerEvent | MouseEvent): Main {
    const cadre = zone?.getBoundingClientRect();
    const [px, py] = [e.clientX - (cadre?.left ?? 0), e.clientY - (cadre?.top ?? 0)];
    const t = Math.min(Math.max(Math.floor((px + 6) / tempsPlein), 0), 3);
    const dans = Math.floor((px - t * tempsPlein + ecart / 2) / (pw + ecart));
    const c = t * grille.parTemps + Math.min(Math.max(dans, 0), grille.parTemps - 1);
    const r = Math.min(Math.max(Math.floor((py + ecartV / 2) / (ph + ecartV)), 0), n - 1);
    return { r, c, bord: px > x(c) + pw - Math.min(BORD, pw / 3) };
  }
  const allonge = (m: Main): boolean => {
    const c = mesure.cellules[m.r * colonnes + m.c];
    return m.bord && grille.dure && c !== undefined && c.quoi !== 'vide' && c.bout;
  };

  let appui: { y: number; quand: number; option: boolean } | null = null;
  let auBord = $state(false);

  function prendre(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (e.button !== 0) return;
    // Sans cela, l'appui commence une sélection de texte ; le focus se donne donc à la main.
    e.preventDefault();
    zone?.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    if (e.shiftKey || e.ctrlKey) {
      composer.choisir(sous(e));
      return;
    }
    appui = { y: e.clientY, quand: e.timeStamp, option: e.altKey };
    composer.prendre({ ...sous(e), option: e.altKey });
  }
  function bouger(e: PointerEvent): void {
    if (appui === null) {
      auBord = allonge(sous(e));
      return;
    }
    const dy = appui.y - e.clientY;
    composer.glisser({ ...sous(e), dy: Math.abs(dy) < SEUIL ? 0 : dy });
  }
  function lacher(e: PointerEvent): void {
    if (appui === null) return;
    const longtemps = e.timeStamp - appui.quand > LONGTEMPS;
    appui = null;
    composer.lacher(longtemps);
  }

  function touche(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey) return;
    if (composer.touche(e.key, { maj: e.shiftKey, option: e.altKey, repetee: e.repeat })) e.preventDefault();
  }

  // Quitter la grille la main dessus : rien ne reste tenu.
  $effect(() => () => {
    composer.lacher(true);
    composer.lacherLeSon();
  });
</script>

<div class="tout">
  <span id="composer-aide" hidden>{T.aide}</span>
  <div class="coin">
    {#if grille.genre === 'melodie'}
      <button type="button" aria-label={T.octaveBas} title={T.octaveBas} onclick={() => composer.changerOctave(-1)}>
        <Icone nom="bas" taille={12} />
      </button>
      <button type="button" aria-label={T.octaveHaut} title={T.octaveHaut} onclick={() => composer.changerOctave(1)}>
        <Icone nom="haut" taille={12} />
      </button>
    {/if}
  </div>
  <div class="accords">
    {#each mesure.accords as a (a.debut)}
      {const de = $derived(Math.max(a.debut - lieux.mesure * MESURE, 0) / grille.partition.d)}
      {const fin = $derived(Math.min(a.fin - lieux.mesure * MESURE, MESURE) / grille.partition.d)}
      {const x0 = $derived(x(Math.floor(de)))}
      <button
        type="button"
        style:left="{x0}px"
        style:width="{x(Math.ceil(fin) - 1) + pw - x0}px"
        aria-label={T.accord(a.nom)}
        title={T.accord(a.nom)}
        onclick={() => lieux.choisirAccord(a.rang)}
      >
        <span class="accord">{a.nom}</span>
        <span class="notes">{[...new Set(a.notes.map(lettresDe))].join(' ')}</span>
      </button>
    {/each}
  </div>

  <div class="noms" style:gap="{ecartV}px" aria-hidden="true">
    {#each composer.noms as r, i (i)}
      {const ici = $derived(tenue !== null && !enColonne && tenue.r === i)}
      <div
        class={[
          'nom',
          grille.genre,
          {
            tonique: r.tonique,
            ici,
            serre: ph < 26,
            muet: grille.genre === 'batterie' && !(atelier.futsEntendus[i] ?? true),
          },
        ]}
        style:height="{ph}px"
      >
        <span class="court">{r.court}</span><span class="long">{r.long}</span>
      </div>
    {/each}
  </div>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div
    class={['zone', { auBord }]}
    role="application"
    tabindex="0"
    aria-label={T.grille(nomDePiste(grille.tranche))}
    aria-describedby="composer-aide"
    bind:this={zone}
    bind:clientWidth={largeur}
    bind:clientHeight={hauteur}
    onpointerdown={prendre}
    onpointermove={bouger}
    onpointerup={lacher}
    onpointercancel={lacher}
    onlostpointercapture={lacher}
    oncontextmenu={(e) => {
      e.preventDefault();
      composer.choisir(sous(e));
    }}
    onkeydown={touche}
  >
    {#each mesure.cellules as c, i (i)}
      <span class="case" style:left="{x(c.c)}px" style:top="{y(c.r)}px">
        <Pad
          garde
          tabindex={-1}
          etiquette={nomDeLaCase(c)}
          largeur={pw}
          hauteur={ph}
          {rayon}
          allume={c.quoi !== 'vide'}
          queue={c.quoi === 'queue'}
          force={c.force}
          tenu={estTenue(c)}
          joue={joue === c.c}
          temps={c.c % grille.parTemps === 0}
          fantome={c.fantome}
          verrou={c.verrou}
          data-hors={c.hors ?? undefined}
          onclick={(e: MouseEvent) => {
            // La souris passe par la zone ; un clic sans place vient d'un lecteur d'écran.
            if (e.detail === 0) composer.basculer(c);
          }}
        >
          {#if c.hors !== null && c.quoi === 'note'}<Icone nom={c.hors} taille={10} epaisseur={2} />{/if}
          {#if c.nom !== ''}<span class="dit">{c.nom}</span>{/if}
        </Pad>
        {#if c.quoi === 'queue' && c.c > 0}
          <span class="lien" style:left="{-avant(c.c)}px" style:width="{avant(c.c)}px" style:top="{ph / 2 - 2}px"
          ></span>
        {/if}
      </span>
    {/each}
    {#if enColonne && tenue !== null}
      <span
        class="colonne"
        style:left="{x(tenue.c) - 3}px"
        style:width="{pw + 6}px"
        style:height="{y(n - 1) + ph + 6}px"
      ></span>
    {/if}
    {#if lieux.manettes.reperes && lieux.manettes.apc && colonnes >= 8}
      {const de = $derived(composer.moitie * 8 < colonnes ? composer.moitie * 8 : 0)}
      {const a = $derived(Math.min(de + 8, colonnes))}
      <span
        class="repere"
        style:left="{x(de)}px"
        style:width="{x(a - 1) + pw - x(de)}px"
        style:height="{y(n - 1) + ph}px"
      >
        <Repere texte={T.duo.pads(de + 1, a)} droite />
      </span>
    {/if}
  </div>

  <div class="numeros" aria-hidden="true">
    {#each { length: colonnes }, c (c)}
      <span class={{ temps: c % grille.parTemps === 0, joue: joue === c }} style:left="{x(c)}px" style:width="{pw}px">
        {c + 1}
      </span>
    {/each}
  </div>
</div>

<style>
  .tout {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: grid;
    grid-template-columns: 72px minmax(0, 1fr);
    grid-template-rows: 20px minmax(0, 1fr) 16px;
    gap: 6px;
  }
  .coin {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 2px;
  }
  .coin button {
    width: 24px;
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    color: var(--discret);
  }
  .coin button:hover {
    background: var(--releve);
    color: var(--texte);
  }

  .accords {
    position: relative;
  }
  .accords button {
    position: absolute;
    top: 0;
    height: 20px;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 0 9px;
    border-radius: 6px;
    overflow: hidden;
    white-space: nowrap;
    background: color-mix(in srgb, var(--rose) 20%, var(--facade));
  }
  .accords button:hover {
    background: color-mix(in srgb, var(--rose) 30%, var(--facade));
  }
  .accord {
    font-size: 12px;
    font-weight: 700;
    color: color-mix(in srgb, var(--blanc) 50%, var(--rose));
  }
  .notes {
    font-size: 11px;
    font-weight: 500;
    color: color-mix(in srgb, var(--blanc) 20%, var(--rose));
  }

  .noms {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .nom {
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    justify-content: center;
    line-height: 1.25;
    white-space: nowrap;
  }
  .court {
    font-size: 14px;
    font-weight: 720;
    color: var(--second);
  }
  .long {
    font-size: 10px;
    font-weight: 500;
    color: var(--legende);
  }
  .tonique .court,
  .ici .court {
    color: var(--blanc);
  }
  .batterie .court {
    font-size: 12px;
    font-weight: 600;
    color: var(--texte);
  }
  .batterie.ici .court {
    font-weight: 680;
    color: var(--blanc);
  }
  .batterie.muet .court {
    color: var(--discret);
  }
  .melodie,
  .arpege {
    flex-direction: row;
    align-items: center;
    justify-content: flex-end;
    gap: 1px;
    line-height: normal;
  }
  .melodie > *,
  .arpege > * {
    align-self: baseline;
  }
  .melodie,
  .arpege {
    align-items: baseline;
    align-content: center;
    flex-wrap: wrap;
  }
  .melodie .court,
  .arpege .court {
    font-size: 13px;
    font-weight: 560;
  }
  .melodie .long,
  .arpege .long {
    font-weight: 550;
  }
  .melodie.tonique .court,
  .arpege.tonique .court {
    font-weight: 700;
  }
  /* Des rangées trop basses pour deux lignes : le nom seul. */
  .serre.batterie .long,
  .serre.basse .long,
  .serre.accords .long {
    display: none;
  }
  .serre .court {
    font-size: 11px;
  }

  .zone {
    position: relative;
    min-width: 0;
    touch-action: none;
    cursor: pointer;
  }
  .zone:focus-visible {
    outline: none;
  }
  .zone.auBord,
  .zone.auBord :global(.pad) {
    cursor: ew-resize;
  }
  .case {
    position: absolute;
  }
  .case :global(.pad[data-hors]) {
    box-shadow: inset 0 0 0 1.5px var(--piste);
    gap: 2px;
    background: color-mix(in srgb, var(--piste) 26%, var(--ecran));
    color: color-mix(in srgb, var(--blanc) 45%, var(--piste));
  }
  .case :global(.pad[data-hors] .dit) {
    color: inherit;
  }
  .dit {
    font-size: 11px;
    font-weight: 700;
    color: var(--encre);
  }
  .lien {
    position: absolute;
    height: 4px;
    background: color-mix(in srgb, var(--piste) 34%, var(--ecran));
    pointer-events: none;
  }
  .colonne {
    position: absolute;
    top: -3px;
    border-radius: 10px;
    box-shadow: inset 0 0 0 2px var(--blanc);
    pointer-events: none;
  }
  .repere {
    position: absolute;
    top: 0;
    pointer-events: none;
  }

  .numeros {
    position: relative;
    grid-column: 2;
  }
  .numeros span {
    position: absolute;
    top: 0;
    height: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 500;
    color: var(--discret);
  }
  .numeros .temps {
    font-weight: 700;
    color: var(--second);
  }
  .numeros .joue {
    font-weight: 700;
    color: var(--vert);
  }
</style>

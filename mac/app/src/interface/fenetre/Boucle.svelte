<script lang="ts">
  // La boucle : la vue d'ensemble que montrent Composer, Accords et Composer complet (ensemble() des maquettes). La
  // règle des quatre mesures, la progression, les cinq pistes en miniature ; par-dessus, la loupe sur la mesure
  // qu'on regarde et la tête de lecture. On y choisit une piste, la progression, une mesure ; on y coupe une piste.
  //
  // Le temps prend la largeur qui reste : 1200 points pour 64 pas à 1440, moins dans une fenêtre plus étroite.
  import { devicePixelRatio } from 'svelte/reactivity/window';

  import { NOMBRES, TRANCHES } from '../../gen/registre';
  import { Cap, Carte, enTeinte, Icone, Puce, Voyant } from '../composants/grille';
  import { edition } from '../ecrans/pas/edition.svelte';
  import { atelier } from '../etat/atelier.svelte';
  import { lieux, MESURES } from '../etat/lieux.svelte';
  import { magasin } from '../etat/magasin.svelte';
  import { nomDuSon, tonalite } from '../etat/vues';
  import { CADRE } from '../textes/cadre';
  import { FENETRE } from '../textes/fenetre';
  import {
    accordsDeLaBoucle,
    loupeDuRouleau,
    miniatureDe,
    rangDeLAccordAuPas,
    TEMPS,
    TOUR,
    traitsDe,
    type Loupe,
    type Miniature,
  } from './boucle';
  import { lecture } from './lecture.svelte';

  const T = FENETRE.boucle;
  const PISTES = TRANCHES.slice(0, NOMBRES.pistes_ds);
  /** La colonne des noms, et ce qui la sépare du temps. */
  const TETE = 172;
  const ECART = 12;
  const MARGE = 12;

  const complet = $derived(lieux.mode === 'complet');
  // Les hauteurs d'une voie et de la progression : celles du mode complet dès que la fenêtre est basse, et
  // moins encore à la plus petite, pour laisser sa place au lieu.
  let hauteurFenetre = $state(900);
  const [hv, ha] = $derived(hauteurFenetre < 800 ? [18, 30] : complet || hauteurFenetre < 860 ? [22, 36] : [30, 44]);
  /** La largeur du temps, mesurée. */
  let lt = $state(1200);
  const unPas = $derived(lt / TOUR);
  const unTemps = $derived(lt / TEMPS);
  const uneMesure = $derived(lt / MESURES);

  const projet = $derived(atelier.projet);
  const minis = $derived(PISTES.map((_, t): Miniature => miniatureDe(projet, t)));
  const accords = $derived(accordsDeLaBoucle(projet));
  // Où en est la lecture, dans la boucle. Pendant l'écoute d'un projet de la carte, ce n'est pas celle du nôtre.
  const ici = $derived(atelier.ecoute === null ? lecture.position : null);
  const joue = $derived(ici?.lecture === 1);
  const accordJoue = $derived(rangDeLAccordAuPas(projet, ici?.pas_morceau ?? 0));
  /** La piste choisie, tant que ce n'est pas la progression. */
  const choisie = $derived(lieux.accord === null ? atelier.piste : -1);
  const mesure = $derived(lieux.mesure);
  /** Ce que montre le lieu : la mesure qu'on écrit ; en complet, la fenêtre du rouleau, ou toute la progression. */
  const loupe = $derived.by((): Loupe => {
    if (lieux.montre === 'composer-complet') return loupeDuRouleau(edition.vue.debut, edition.vue.mesures);
    return complet ? { debut: 0, mesures: MESURES } : { debut: mesure, mesures: 1 };
  });
  const dansLaLoupe = (k: number): boolean =>
    loupe.mesures < MESURES && k >= loupe.debut && k < loupe.debut + loupe.mesures;

  // La tête de lecture, seule à bouger à chaque image, a sa propre couche et se mène par « transform » : déplacée par
  // « left », elle faisait repeindre la fenêtre (LISEZMOI.md). Sur un pixel entier : une couche ne s'y cale pas
  // d'elle-même, et le trait serait flou.
  const parPixel = $derived(devicePixelRatio.current ?? 1);
  const pas = $derived((magasin.position?.pas_morceau ?? 0) % TOUR);
  const tete = $derived(Math.round((TETE + ECART + pas * unPas - 5.5) * parPixel) / parPixel);

  const n1 = (x: number): number => Math.round(x * 100) / 100;

  function choisirDansLeTemps(e: MouseEvent & { currentTarget: HTMLElement }, tranche: number): void {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
    lieux.choisirPiste(tranche);
    // Venu du clavier, le clic n'a pas de place : on garde la mesure regardée.
    if (e.detail !== 0) lieux.regarder(Math.floor(x / uneMesure));
  }
  function choisirAccord(rang: number, debut: number): void {
    lieux.choisirAccord(rang);
    lieux.regarder(Math.floor(debut / 4));
  }
</script>

<svelte:window bind:innerHeight={hauteurFenetre} />

<Carte marge="{MARGE}px" role="group" aria-label={T.nom}>
  <div class="boucle" style:--tete="{TETE}px" style:--hv="{hv}px" style:--ha="{ha}px">
    <div class="rang haut">
      <span class="tete titre"><Cap>{T.titre}</Cap><span class="combien">{T.mesures(MESURES)}</span></span>
      <div class="temps regle" bind:clientWidth={lt}>
        {#each { length: MESURES }, k (k)}
          <button
            type="button"
            class={{ ici: dansLaLoupe(k) }}
            style:left="{n1(k * uneMesure + 4)}px"
            aria-label={T.regarder(k + 1)}
            aria-pressed={k === mesure}
            onclick={() => lieux.regarder(k)}
          >
            {k + 1}
          </button>
        {/each}
      </div>
    </div>

    <div class="rang progression" style={enTeinte('rose')}>
      <button
        type="button"
        class="tete"
        aria-label={T.choisirProgression}
        aria-pressed={lieux.accord !== null}
        onclick={() => lieux.choisirAccord(lieux.accord ?? accordJoue)}
      >
        <Voyant taille={9} /><span class="nom">{T.progression}</span>
        <span class="ressort"></span><Puce teintee>{tonalite(projet)}</Puce>
      </button>
      <div class="temps accords">
        {#each accords as a, i (i)}
          <button
            type="button"
            class={{ joue: a.rang === accordJoue, choisi: a.rang === lieux.accord }}
            style:left="{n1(a.debut * unTemps)}px"
            style:width="{n1(a.duree * unTemps - 4)}px"
            aria-label={T.accord(a.nom, a.degre)}
            aria-pressed={a.rang === lieux.accord}
            onclick={() => choisirAccord(a.rang, a.debut)}
          >
            <span class="accord">{a.nom}</span><span class="degre">{a.degre}</span>
            <span class="ressort"></span>
            <span class="duree">{a.duree % 4 === 0 ? T.dureeMesures(a.duree / 4) : T.dureeTemps(a.duree)}</span>
          </button>
        {/each}
      </div>
    </div>

    <div class="voies">
      {#each PISTES as p, t (p.id)}
        {const muette = $derived(!(atelier.entendues[t] ?? true))}
        {const coupee = $derived(atelier.valeur({ tranche: t, rang: 0, id: 'tranche.muet' }) !== 0)}
        {const mini = $derived(minis[t] ?? { notes: [], rangees: 8 })}
        {const traits = $derived(traitsDe(mini, unPas, hv))}
        <div class="rang voie" style={enTeinte(p.teinte)}>
          <span class={['tete', 'piste', { choisie: t === choisie, muette }]}>
            <button
              type="button"
              class="choisir"
              aria-label={T.choisir(p.nom)}
              aria-pressed={t === choisie}
              onclick={() => lieux.choisirPiste(t)}
            >
              <Voyant taille={9} teinte={muette ? 'eteint' : undefined} />
              <span class="nom">{p.nom}</span><span class="son">{nomDuSon(projet, t)}</span>
            </button>
            <button
              type="button"
              class="couper"
              aria-label={CADRE.pistes.couper(p.nom)}
              aria-pressed={coupee}
              title={atelier.parLaScene(t) === null
                ? undefined
                : CADRE.pistes.parLaScene[atelier.parLaScene(t) ?? 'coupe']}
              onclick={() => atelier.basculer(t, 'tranche.muet')}
            >
              <Icone nom={muette ? 'coupe' : 'son'} taille={14} />
            </button>
          </span>
          <button
            type="button"
            class={['temps', 'mini', { choisie: t === choisie }]}
            tabindex="-1"
            aria-label={T.motif(p.nom)}
            onclick={(e) => choisirDansLeTemps(e, t)}
          >
            <svg width={lt} height={hv} aria-hidden="true">
              {#each [1, 2, 3] as k (k)}
                <line x1={n1(k * uneMesure)} y1="3" x2={n1(k * uneMesure)} y2={hv - 3} />
              {/each}
              {#each traits as trait (trait.cle)}
                <path d={trait.d} fill-opacity={(muette ? 0.35 : 1) * trait.opacite} />
              {/each}
            </svg>
          </button>
        </div>
      {/each}
    </div>

    <!-- Par-dessus le temps : ce qu'on écrit, et la lecture. -->
    <span
      class="loupe"
      style:left="{n1(TETE + ECART + loupe.debut * uneMesure - 3)}px"
      style:width="{n1(loupe.mesures * uneMesure + 6)}px"
    ></span>
    {#if joue}
      <span class="lecture" style:transform="translateX({tete}px)">
        <svg width="11" height="8" aria-hidden="true"><path d="M0 0h11L5.5 8z" /></svg><span></span>
      </span>
    {/if}
  </div>
</Carte>

<style>
  .boucle {
    position: relative;
    display: flex;
    flex-direction: column;
  }
  .rang {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .tete {
    width: var(--tete);
    flex: none;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 8px;
    padding-left: 9px;
    min-width: 0;
  }
  .temps {
    position: relative;
    flex: 1;
    min-width: 0;
  }
  .ressort {
    flex: 1;
  }
  .combien {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }

  /* La règle : les quatre mesures, celle qu'on regarde en blanc. */
  .regle {
    height: 16px;
  }
  .regle button {
    position: absolute;
    top: 0;
    height: 16px;
    min-width: 16px;
    padding: 0 5px;
    box-sizing: border-box;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 600;
    color: var(--discret);
  }
  .regle button::after {
    content: '';
    position: absolute;
    inset: -5px -8px;
  }
  .regle .ici {
    background: var(--blanc);
    font-weight: 750;
    color: var(--nuit);
  }

  /* La progression */
  .progression {
    margin-top: 4px;
  }
  .progression .tete {
    height: var(--ha);
    border-radius: 8px;
  }
  .progression .nom {
    font-size: 13px;
    font-weight: 600;
    color: var(--texte);
  }
  .accords {
    height: var(--ha);
  }
  .accords button {
    position: absolute;
    top: 0;
    height: var(--ha);
    box-sizing: border-box;
    border-radius: 10px;
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 0 12px;
    overflow: hidden;
    background: color-mix(in srgb, var(--rose) 20%, var(--panneau));
    white-space: nowrap;
  }
  .accords .joue {
    background: color-mix(in srgb, var(--rose) 50%, var(--panneau));
  }
  .accords .choisi,
  .accords .choisi:focus-visible {
    outline: 2px solid var(--blanc);
    outline-offset: 1px;
  }
  .accord {
    font-size: 17px;
    font-weight: 720;
    letter-spacing: -0.01em;
    color: color-mix(in srgb, var(--blanc) 55%, var(--rose));
  }
  .joue .accord {
    color: var(--blanc);
  }
  .degre {
    font-size: 12px;
    font-weight: 650;
    color: color-mix(in srgb, var(--blanc) 10%, var(--rose));
  }
  .joue .degre {
    color: color-mix(in srgb, var(--blanc) 25%, var(--rose));
  }
  .duree {
    font-size: 11px;
    font-weight: 600;
    color: color-mix(in srgb, var(--blanc) 25%, var(--rose));
  }
  .joue .duree {
    color: color-mix(in srgb, var(--blanc) 50%, var(--rose));
  }

  /* Les cinq pistes */
  .voies {
    margin-top: 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .piste {
    height: var(--hv);
    padding: 0;
    gap: 0;
    border-radius: 8px;
  }
  .piste.choisie {
    background: var(--releve);
  }
  .choisir {
    flex: 1;
    min-width: 0;
    height: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
    /* À droite : ce qui sépare le son du haut-parleur, comme dans les maquettes. */
    padding: 0 10px 0 9px;
    border-radius: 8px 0 0 8px;
  }
  .choisir .nom {
    font-size: 13px;
    font-weight: 600;
    color: var(--texte);
  }
  .choisie .choisir .nom {
    font-weight: 680;
    color: var(--blanc);
  }
  .muette .choisir .nom {
    color: var(--discret);
  }
  .son {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .muette .son {
    color: var(--discret);
  }
  .couper {
    width: 26px;
    height: 100%;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 0 8px 8px 0;
    color: var(--discret);
  }
  .couper:hover {
    color: var(--texte);
  }
  .muette .couper {
    color: var(--rouge);
  }
  .mini {
    display: block;
    height: var(--hv);
    border-radius: 7px;
    overflow: hidden;
    background: var(--ecran);
  }
  .mini.choisie {
    background: color-mix(in srgb, var(--piste) 10%, var(--ecran));
  }
  .mini svg {
    display: block;
  }
  .mini line {
    stroke: var(--filet);
    stroke-width: 1;
    stroke-linecap: round;
  }
  .mini path {
    fill: var(--piste);
  }

  .loupe {
    position: absolute;
    top: -3px;
    bottom: -3px;
    border-radius: 10px;
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--blanc) 34%, transparent);
    background: color-mix(in srgb, var(--blanc) 3.5%, transparent);
    pointer-events: none;
  }
  .lecture {
    position: absolute;
    will-change: transform;
    left: 0;
    top: -2px;
    bottom: 0;
    width: 11px;
    display: flex;
    flex-direction: column;
    align-items: center;
    pointer-events: none;
  }
  .lecture svg {
    display: block;
    flex: none;
    fill: var(--vert);
  }
  .lecture span {
    flex: 1;
    width: 2px;
    border-radius: 1px;
    background: var(--vert);
  }
</style>

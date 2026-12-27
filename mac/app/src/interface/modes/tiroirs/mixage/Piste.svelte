<script lang="ts">
  // La tranche d'une piste : dans le tiroir du mixage (tranche2() d'outils/maquettes_compo.py), ou dans la bande d'une
  // grande fenêtre (tranche_large()). Une seule logique pour les deux : le nom et ce qu'il porte, la chaîne d'effets,
  // les envois et le pano, le long fader et son niveau, couper et écouter seule. Le long fader est celui de « Les
  // faders » (bande.fader), comme une place : l'APC tient les mêmes. Dans la bande (« large »), la tranche porte en
  // plus son motif et, quand la hauteur le permet, son spectre. Toute la tranche se touche, comme une place : en
  // Compo un clic choisit la piste, en Live il la coupe.
  import { FINE } from '../../../../gen/registre';
  import { BoutonMS, enTeinte, Numero } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { placeDuNiveau, SILENCE } from '../../../etat/niveaux.svelte';
  import { nomDuSon } from '../../../etat/vues';
  import { miniatureDe, TOUR } from '../../../ecrans/morceau/boucle';
  import { lecture } from '../../../ecrans/morceau/lecture.svelte';
  import Diodes from '../../zones/live/pieces/Diodes.svelte';
  import LongFader from '../../zones/live/pieces/LongFader.svelte';
  import { courbeEgaliseur } from './pieces/egaliseur';
  import { dansLAxe } from './pieces/general';
  import Rond from './pieces/Rond.svelte';
  import Spectre from './pieces/Spectre.svelte';
  import { busDe } from './pieces/chaine';
  import { CADRE } from '../../../textes/cadre';
  import { COMPO_MIXAGE } from '../../../textes/compo-mixage';
  import { COMPO_PISTES as T } from '../../../textes/compo-pistes';
  import { MIXER } from '../../../textes/mixer';
  import { MODES_TEXTES } from '../../../textes/modes';
  import { memesChamps, pose } from '../../zones/grille/pose.svelte';
  import { bande } from '../../zones/pistes/bande.svelte';
  import { couper, estCoupee, estSeule, isoler } from '../../zones/pistes/gestes';
  import Motif from '../../zones/pistes/Motif.svelte';
  import Points from '../../zones/pistes/Points.svelte';
  import { SIMPLE_BANDE } from '../../../textes/simple-bande';
  import Effets from './Effets.svelte';
  import { lignesDans, type TrancheDeBande } from './mesures';
  import PanoEtLargeur from './PanoEtLargeur.svelte';

  interface Props {
    tranche: number;
    /** De 1 à 8. */
    place: number;
    /** Dans la bande d'une grande fenêtre : ses mesures (mesures.ts). Dans le tiroir : null. */
    large: TrancheDeBande | null;
    /** La course du fader dans le tiroir. */
    course?: number;
    largeur?: number | undefined;
    hauteur?: number | undefined;
    /** Dans le tiroir : les lignes que sa chaîne d'effets peut prendre. */
    lignes?: number | undefined;
    reserve?: number | undefined;
    /** Ce que fait la bande d'un appui qui commence peut-être un glissé, et des touches ; le tiroir ne les a pas. */
    prendre?: ((e: PointerEvent) => void) | undefined;
    toucher?: ((e: KeyboardEvent) => void) | undefined;
    glissee?: (() => boolean) | undefined;
    ouvrirLeMenu?: (() => void) | undefined;
  }
  let {
    tranche,
    place,
    large: laLargeur,
    course: laCourse = 190,
    largeur: duBord,
    hauteur: duHaut,
    lignes: lesLignes,
    reserve: laReserve,
    prendre,
    toucher,
    glissee,
    ouvrirLeMenu,
  }: Props = $props();

  // Les mesures d'une tranche se calculent d'après la chaîne la plus longue, donc du projet : relues ici une seule fois,
  // elles ne réveillent les diodes et les molettes que si elles changent.
  const mesures = pose(
    () => ({
      large: laLargeur,
      course: laCourse,
      largeur: duBord,
      hauteur: duHaut,
      lignes: lesLignes,
      reserve: laReserve,
    }),
    memesChamps,
  );
  const large = $derived(mesures.v.large);

  const R = MIXER.ronds;
  const PISTES_DE_LA_DS = 5;

  const lire = (id: 'piste.cote' | 'tranche.envoi_echo' | 'tranche.envoi_reverbe' | 'tranche.pano'): number =>
    atelier.valeur({ tranche, rang: 0, id });

  /** Comme Place.svelte : ce qui dérive du projet, redit seulement s'il dit autre chose. */
  const vue = pose(() => {
    const fader = bande.fader(place);
    const macro = fader?.macro ?? null;
    const teinte = atelier.teinteDe(tranche) ?? 'rose';
    return {
      nom: atelier.nomDe(tranche),
      teinte,
      muette: estCoupee(tranche),
      seule: estSeule(tranche),
      eteinte: bande.entendues[tranche] !== true,
      parLaScene: atelier.joue ? atelier.parLaScene(tranche) : null,
      // Du côté DS, seuls couper et écouter seule atteignent la console : le reste est grisé.
      ds: tranche < PISTES_DE_LA_DS && lire('piste.cote') === 0,
      sousLeNom: macro ?? nomDuSon(atelier.projet, tranche),
      macro,
      echo: lire('tranche.envoi_echo'),
      reverbe: lire('tranche.envoi_reverbe'),
      pano: lire('tranche.pano'),
      teinteDuFader: macro === null ? teinte : (atelier.teinteDe(atelier.piste) ?? 'rose'),
      valeur: fader?.valeur ?? 0,
      texte: fader?.texte ?? '',
      etiquette: fader?.etiquette ?? '',
      id: fader?.adresse.id ?? null,
      a: fader?.adresse.tranche ?? 0,
      rang: fader?.adresse.rang ?? 0,
    };
  }, memesChamps);
  const v = $derived(vue.v);
  /** À part : une note posée ne change que lui. */
  const mini = pose(() => miniatureDe(atelier.projet, tranche));
  const enLive = $derived(modes.mode === 'live');
  const choisie = $derived(tranche === atelier.piste);
  const pas = $derived(
    lecture.joue && atelier.ecoute === null ? Math.floor(Math.max(lecture.position?.pas_morceau ?? 0, 0)) % TOUR : null,
  );
  const tenu = $derived(bande.tenus.includes(place - 1));
  const texte = $derived(
    v.id === 'tranche.volume' && large !== null && modes.taille.grand
      ? v.texte + FINE + COMPO_MIXAGE.decibels
      : v.texte,
  );
  const niveau = $derived(placeDuNiveau(Math.max(...(atelier.niveaux.tranches[tranche] ?? [SILENCE, SILENCE]))));

  const bandes = $derived(large !== null && large.spectre > 0 ? dansLAxe(atelier.regards.spectre(tranche) ?? []) : []);
  const egaliseur = pose(
    () =>
      large !== null && large.spectre > 0
        ? courbeEgaliseur(
            busDe(atelier.projet, tranche)?.effets ?? [],
            (rang) => atelier.valeur({ tranche, rang, id: 'emplacement.actif' }) !== 0,
          )
        : undefined,
    (a, b) => a === b || (a !== undefined && b !== undefined && a.every((db, i) => db === b[i])),
  );
  const courbe = $derived(egaliseur.v);

  const molette = (id: 'tranche.envoi_echo' | 'tranche.envoi_reverbe', nom: string, val: number) => ({
    id,
    nom,
    etiquette: R.avecNom(nom, v.nom),
    valeur: val,
    changer: (x: number, geste: number) => atelier.regler({ tranche, rang: 0, id }, x, geste),
    eteinte: v.ds || (large !== null && v.eteinte),
  });

  function cliquer(): void {
    if (glissee?.() === true) return;
    if (enLive) couper(tranche);
    else lieux.choisirPiste(tranche);
  }
  /** Ce qui reste de la tranche, hors de ce qui s'y règle, se touche comme son nom. */
  const sienne = (e: Event): boolean => e.target === e.currentTarget;
  /** Le clic droit ouvre le menu de la piste, comme sur une place (Place.svelte dit pourquoi on attend le lever). */
  function menu(e: MouseEvent): void {
    if (ouvrirLeMenu === undefined) return;
    e.preventDefault();
    if (e.buttons === 0) ouvrirLeMenu();
    else window.addEventListener('pointerup', () => setTimeout(ouvrirLeMenu), { once: true });
  }
</script>

{#snippet points()}
  <!-- La piste choisie, dans la bande : le tiroir n'a pas de menu de piste. -->
  {#if choisie && ouvrirLeMenu !== undefined}
    <Points
      etiquette={SIMPLE_BANDE.menuDe(v.nom)}
      aide="bande-menu"
      ouvert={bande.menu === tranche}
      onclick={ouvrirLeMenu}
    />
  {/if}
{/snippet}
{#snippet echo()}
  <span class="molette"><Rond {...molette('tranche.envoi_echo', R.echo, v.echo)} /></span>
{/snippet}
{#snippet reverbe()}
  <span class="molette"><Rond {...molette('tranche.envoi_reverbe', R.reverbe, v.reverbe)} /></span>
{/snippet}
{#snippet pano()}
  <span class="molette">
    <PanoEtLargeur {tranche} nom={v.nom} pano={v.pano} eteinte={v.ds || (large !== null && v.eteinte)} />
  </span>
{/snippet}
{#snippet fader(h: number)}
  <div class="course" title={v.ds ? MIXER.ds : undefined}>
    {#if v.id !== null}
      {const id = $derived(v.id)}
      <span class="long" style={enTeinte(v.teinteDuFader)}>
        <LongFader
          {id}
          valeur={v.valeur}
          etiquette={v.etiquette}
          hauteur={h}
          largeur={40}
          centre={id === 'tranche.pano'}
          eteint={v.ds || (v.eteinte && v.macro === null)}
          {tenu}
          changer={(x, geste) => atelier.regler({ tranche: v.a, rang: v.rang, id }, x, geste)}
        />
      </span>
      <!-- Une macro n'a pas de niveau : celui de la piste, à côté d'elle, tromperait. -->
      {#if v.macro === null}
        <span class="diodes" role="img" aria-label={MIXER.tranche.niveau(v.nom)}>
          <Diodes niveau={v.eteinte ? 0 : niveau} hauteur={h - 12} />
        </span>
      {/if}
    {/if}
  </div>
{/snippet}
{#snippet boutons()}
  <span class="boutons">
    <BoutonMS
      sorte="couper"
      lettre={MODES_TEXTES.couper}
      etiquette={T.couper(v.nom)}
      actif={v.muette}
      onclick={() => couper(tranche)}
    />
    <BoutonMS
      sorte="seule"
      lettre={MODES_TEXTES.seule}
      etiquette={T.seule(v.nom)}
      actif={v.seule}
      onclick={() => isoler(tranche)}
    />
  </span>
{/snippet}

<!-- Au clavier, c'est le bouton du haut qui mène la tranche. Le menu de la piste s'ouvre partout, sur un réglage aussi,
     comme sur une place. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
  class={['tranche', { choisie, large: large !== null, grand: modes.taille.grand, eteinte: v.eteinte }]}
  data-tranche={tranche}
  data-place={place}
  style={enTeinte(v.teinte)}
  style:width={mesures.v.largeur === undefined ? undefined : `${mesures.v.largeur}px`}
  style:height={mesures.v.hauteur === undefined ? undefined : `${mesures.v.hauteur}px`}
  title={v.parLaScene === null ? undefined : CADRE.pistes.parLaScene[v.parLaScene]}
  onclick={(e) => sienne(e) && cliquer()}
  oncontextmenu={menu}
  onpointerdown={(e) => sienne(e) && prendre?.(e)}
>
  <button
    type="button"
    class="choisir"
    data-arrivee={choisie || undefined}
    aria-label={enLive ? T.couper(v.nom) : T.choisir(v.nom)}
    aria-pressed={enLive ? v.muette : choisie}
    aria-haspopup={ouvrirLeMenu === undefined ? undefined : 'menu'}
    onclick={cliquer}
    onpointerdown={prendre}
    onkeydown={toucher}
  ></button>
  {#if large === null}
    <div class="nom">
      <Numero n={place} eteint={v.eteinte} /><b>{v.nom}</b>
    </div>
    {#if modes.expert}
      <Effets {tranche} nom={v.nom} lignes={mesures.v.lignes} reserve={mesures.v.reserve} />
    {/if}
    <div class="paire">{@render echo()}{@render reverbe()}</div>
    <!-- En une colonne, « ··· » est à droite du pano : au bout du nom, il le couperait. -->
    <div class="seul">{@render pano()}<span class="coin">{@render points()}</span></div>
    {@render fader(mesures.v.course)}
    <div class="pied">
      {@render boutons()}
      <span class="valeur">{texte}</span>
    </div>
  {:else}
    <div class="tete">
      <Numero n={place} taille={20} eteint={v.eteinte} />
      <span class="noms">
        <b>{v.nom}</b>
        <span class="sous">
          <span class={['son', { macro: v.macro !== null }]} style={enTeinte(v.teinteDuFader)}>{v.sousLeNom}</span>
          {@render points()}
        </span>
      </span>
      {@render boutons()}
    </div>
    <span class="motif">
      <Motif
        mini={mini.v}
        largeur={large.motif[0]}
        hauteur={large.motif[1]}
        {choisie}
        eteinte={v.eteinte}
        lecture={pas}
      />
    </span>
    <div class="corps" style:height="{large.corps}px">
      <div class="gauche" style:width="{large.gauche}px">
        {#if large.spectre > 0}
          <span class="spectre">
            <span><Spectre {bandes} {courbe} hauteur={large.spectre} etiquette={MIXER.tranche.spectre(v.nom)} /></span>
          </span>
        {/if}
        {#if modes.expert}
          <Effets {tranche} nom={v.nom} eteinte={v.eteinte} lignes={lignesDans(large.chaine)} reserve={large.reserve} />
        {/if}
        <span class="ressort"></span>
        {#if large.enLigne}
          <div class="paire">{@render echo()}{@render reverbe()}{@render pano()}</div>
        {:else}
          <div class="molettes">
            <div class="paire">{@render echo()}{@render reverbe()}</div>
            <div class="seul">{@render pano()}</div>
          </div>
        {/if}
      </div>
      <div class="droite">
        {@render fader(large.fader)}
        <span class="valeur">{texte}</span>
      </div>
    </div>
  {/if}
</div>

<style>
  .tranche {
    position: relative;
    box-sizing: border-box;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 10px;
    border-radius: 12px;
    background: var(--panneau);
    container-type: inline-size;
    /* Un bloc à part, que Chromium garde dessiné tant que rien n'y change (zones/grille/Pads.svelte). */
    contain: layout;
  }
  .large {
    flex: none;
    gap: 0;
  }
  .tranche:hover:not(.choisie) {
    background: color-mix(in srgb, var(--releve) 55%, var(--panneau));
  }
  .choisie {
    background: var(--releve);
    box-shadow: inset 0 0 0 1px var(--bord);
  }
  .choisie::before {
    content: '';
    position: absolute;
    left: 12px;
    right: 12px;
    top: 0;
    height: 3px;
    border-radius: 0 0 3px 3px;
    background: var(--piste);
  }
  /* Le haut de la tranche est son bouton (ce qui se règle n'est jamais par-dessus) ; ses vides se touchent aussi. */
  .choisir {
    position: absolute;
    inset: 0 0 auto;
    height: 34px;
    border-radius: 12px 12px 0 0;
    touch-action: none;
  }
  .large > .choisir {
    height: 96px;
  }
  .choisir:focus-visible {
    outline: none;
  }
  .tranche:has(> .choisir:focus-visible) {
    outline: 2px solid var(--piste);
    outline-offset: -2px;
  }
  .tranche {
    touch-action: none;
  }
  .nom,
  .tete,
  .paire,
  .seul,
  .molettes,
  .course,
  .pied,
  .motif,
  .corps,
  .valeur {
    position: relative;
    pointer-events: none;
  }
  /* Ce qui se règle, et lui seul : le spectre, le motif et les vides se touchent comme la tranche. */
  .boutons,
  .molette,
  .long {
    pointer-events: auto;
  }
  .nom {
    flex: none;
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    height: 18px;
  }
  b {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
    font-weight: 620;
    color: var(--texte);
  }
  .choisie b {
    font-weight: 720;
    color: var(--blanc);
  }
  .eteinte b {
    color: var(--discret);
  }
  .paire {
    flex: none;
    display: flex;
    justify-content: space-between;
  }
  .seul {
    flex: none;
    display: flex;
    justify-content: center;
  }
  .coin {
    position: absolute;
    right: 0;
    bottom: 0;
  }
  .molettes {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .molette {
    flex: none;
    width: 54px;
  }
  .molette :global(.corps) {
    gap: 2px;
  }
  .molette :global(.valeur) {
    line-height: 13px;
  }
  .course {
    flex: none;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 6px;
  }
  .pied {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
  }
  .boutons {
    flex: none;
    display: flex;
    gap: 4px;
  }
  .valeur {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 10.5px;
    font-weight: 600;
    color: var(--legende);
  }
  .eteinte .valeur {
    color: var(--discret);
  }
  .tete {
    flex: none;
    display: flex;
    align-items: flex-start;
    gap: 6px;
    height: 34px;
  }
  .tete :global(.numero) {
    margin-right: 2px;
  }
  .noms {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .noms b {
    font-size: 13.5px;
    line-height: 20px;
  }
  /* La ligne du son garde sa hauteur : le bouton « ··· », plus haut qu'elle, déborde sans la pousser. */
  .sous {
    display: flex;
    align-items: center;
    gap: 4px;
    height: 12px;
  }
  .son {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 11px;
    font-weight: 500;
    line-height: 12px;
    color: var(--legende);
  }
  .son.macro {
    color: color-mix(in srgb, var(--blanc) 35%, var(--piste));
  }
  .eteinte .son:not(.macro) {
    color: var(--discret);
  }
  .grand .noms b {
    font-size: 14.5px;
  }
  .grand .valeur {
    font-size: 11.5px;
  }
  .motif {
    flex: none;
    margin-top: 10px;
  }
  .corps {
    display: flex;
    gap: 10px;
    margin-top: 12px;
    min-height: 0;
  }
  .gauche {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-height: 0;
  }
  .ressort {
    flex: 1 1 0;
    min-height: 0;
  }
  /* Les barres du spectre, plus sourdes que la piste (la planche : 60 % de sa teinte sur le fond). */
  .spectre {
    flex: none;
    --sourde: color-mix(in srgb, var(--piste) 60%, var(--ecran));
  }
  .spectre > span {
    display: block;
    --piste: var(--sourde);
  }
  .droite {
    flex: none;
    width: 58px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }
  .droite .course {
    gap: 5px;
  }
  /* La plus petite fenêtre : des tranches d'une centaine de large. */
  /* Plus étroite encore (une bande étroite et haute) : le pied prend sur la marge. */
  @container (max-width: 80px) {
    .pied {
      margin-inline: -4px;
    }
  }
  @container (max-width: 104px) {
    .paire {
      justify-content: center;
    }
    .molette {
      width: 44px;
    }
    b {
      font-size: 12px;
    }
    .large .valeur,
    .pied .valeur {
      font-size: 10px;
    }
    .pied,
    .boutons {
      gap: 2px;
    }
  }
</style>

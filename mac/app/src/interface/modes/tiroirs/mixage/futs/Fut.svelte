<script lang="ts">
  // La tranche d'un fût : son numéro, son onde, ses envois, son pano, son fader en dB et son niveau, M et S. En une colonne
  // dans le tiroir, en deux dans la bande d'une grande fenêtre, comme Piste.svelte. Toucher la tranche choisit son fût, et
  // la frappe une fois. Ce qui s'ajoute à une tranche passe par « pose » : une note posée ne la réveille pas.
  import { reglage } from '../../../../../gen/registre';
  import { niveauDuFut, NIVEAU_MIN, reglageDuNiveau, sonDuFut, valeurParmi, VIDE } from '../../../../../modele';
  import { BoutonMS, enTeinte, Numero } from '../../../../composants/grille';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { futs } from '../../../../etat/futs.svelte';
  import { lieux } from '../../../../etat/lieux.svelte';
  import { modes } from '../../../../etat/modes.svelte';
  import { placeDuNiveau, SILENCE } from '../../../../etat/niveaux.svelte';
  import { FUTS } from '../../../../textes/futs';
  import { FUTS_LIGNES as L } from '../../../../textes/futs-lignes';
  import { FUTS_MIXAGE as T } from '../../../../textes/futs-mixage';
  import { MIXER } from '../../../../textes/mixer';
  import { MODES_TEXTES } from '../../../../textes/modes';
  import PetiteOnde from '../../../zones/futs/PetiteOnde.svelte';
  import { ecriture } from '../../../zones/grille/ecriture.svelte';
  import { memesChamps, pose } from '../../../zones/grille/pose.svelte';
  import Diodes from '../../../zones/live/pieces/Diodes.svelte';
  import LongFader from '../../../zones/live/pieces/LongFader.svelte';
  import type { TrancheDeBande } from '../mesures';
  import Rond from '../pieces/Rond.svelte';

  interface Props {
    fut: number;
    largeur: number | null;
    hauteur: number;
    /** Ses mesures en deux colonnes ; null : en une. */
    large: TrancheDeBande | null;
    /** La course du fader d'une tranche en une colonne, l'onde à part. */
    course: number;
    toucher: (e: KeyboardEvent) => void;
  }
  let { fut, largeur, hauteur, large, course, toucher }: Props = $props();

  /** L'onde d'une tranche en une colonne, et l'écart sous elle ; elle manque quand le fader n'a plus sa course. */
  const ONDE = 56;
  const ECART = 10;
  const COURSE_AU_MOINS = 120;
  const avecOnde = $derived(large !== null || course - ONDE - ECART >= COURSE_AU_MOINS);

  const R = MIXER.ronds;
  const tranche = $derived(atelier.piste);
  const nom = $derived(FUTS.nom(fut));
  const lesReglages = pose(() => atelier.projet.pistes[atelier.piste]?.futs[fut]?.reglages ?? VIDE);
  const r = $derived(lesReglages.v);
  const vue = pose(
    () => ({
      son: modes.taille.grand ? sonDuFut(atelier.projet, atelier.piste, fut).nom : '',
      muet: ecriture.estCoupe(fut),
      seul: atelier.valeur({ tranche: atelier.piste, rang: fut, id: 'fut_jeu.solo' }) !== 0,
      eteint: ecriture.eteintes[fut] === true,
    }),
    memesChamps,
  );
  const v = $derived(vue.v);
  const ici = $derived(futs.choisi === fut);
  const id = $derived(reglageDuNiveau(r));
  const db = $derived(niveauDuFut(r));
  const niveau = $derived(placeDuNiveau(atelier.niveaux.futs[tranche]?.[fut] ?? SILENCE));

  const choisir = (): void => futs.toucher(fut, { entendre: true });

  /** L'APC, dans le kit, tient ce fader. */
  const tenu = $derived(lieux.manettes.fadersDesFuts?.includes(fut) ?? false);

  let ondeLarge = $state(0);

  const molette = (cle: 'echo' | 'reverbe' | 'pano', titre: string) => {
    const quoi = `fut_couleur.${cle}` as const;
    return {
      id: quoi,
      nom: titre,
      etiquette: R.avecNom(titre, nom),
      valeur: valeurParmi(r, reglage(quoi)),
      changer: (x: number, geste: number) => atelier.regler({ tranche, rang: fut, id: quoi }, x, geste),
      eteinte: v.eteint,
    };
  };
  const pano = $derived(molette('pano', R.pano));
</script>

{#snippet onde(h: number)}
  <span class="onde" style:height="{h}px" bind:clientWidth={ondeLarge}>
    <!-- Pas avant de connaître sa largeur : une onde demandée pour rien retarderait les autres. -->
    {#if ondeLarge > 16}
      <span>
        <PetiteOnde {fut} reglages={r} {tranche} place="mixage {fut}" largeur={ondeLarge - 16} eteinte={v.eteint} />
      </span>
    {/if}
  </span>
{/snippet}
{#snippet envois()}
  <span class="molette"><Rond {...molette('echo', R.echo)} /></span>
  <span class="molette"><Rond {...molette('reverbe', R.reverbe)} /></span>
{/snippet}
{#snippet lePano()}
  <span class="molette"><Rond {...pano} centre texte={pano.valeur === 0 ? R.centre : undefined} /></span>
{/snippet}
{#snippet fader(h: number)}
  <div class="course">
    <span class="long">
      <LongFader
        {id}
        valeur={valeurParmi(r, reglage(id))}
        etiquette={L.niveau(nom)}
        hauteur={h}
        largeur={40}
        eteint={v.eteint}
        {tenu}
        changer={(x, geste) => atelier.regler({ tranche, rang: fut, id }, x, geste)}
      />
    </span>
    <span role="img" aria-label={T.niveau(nom)}><Diodes niveau={v.eteint ? 0 : niveau} hauteur={h - 12} /></span>
  </div>
{/snippet}
{#snippet boutons()}
  <span class="boutons">
    <BoutonMS
      sorte="couper"
      lettre={MODES_TEXTES.couper}
      etiquette={L.couper(nom)}
      actif={v.muet}
      onclick={() => ecriture.couperLeFut(fut)}
    />
    <BoutonMS
      sorte="seule"
      lettre={MODES_TEXTES.seule}
      etiquette={L.seul(nom)}
      actif={v.seul}
      onclick={() => ecriture.isolerLeFut(fut)}
    />
  </span>
{/snippet}
{#snippet valeur()}<span class="valeur">{T.db(db > NIVEAU_MIN ? db : -Infinity)}</span>{/snippet}

<!-- Au clavier, c'est le bouton du haut qui mène la tranche, comme celle d'une piste : sur toute la hauteur, un fader ou une
     molette en couvrirait le milieu. Ce qui reste d'elle, hors de ce qui s'y règle, se touche comme son nom. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
  class={['tranche', { ici, eteint: v.eteint, large: large !== null, grand: modes.taille.grand }]}
  data-tranche-du-fut={fut}
  data-aide="futs-tranche"
  style={enTeinte(futs.teinte(fut))}
  style:width={largeur === null ? undefined : `${largeur}px`}
  style:height="{hauteur}px"
  onclick={(e) => e.target === e.currentTarget && choisir()}
>
  <button
    type="button"
    class="choisir"
    data-arrivee={ici || undefined}
    data-aide="futs-tranche"
    aria-label={T.choisir(nom)}
    aria-pressed={ici}
    onclick={choisir}
    onkeydown={toucher}
  ></button>
  {#if large === null}
    <div class="nom"><Numero n={fut + 1} eteint={v.eteint} /><b>{nom}</b></div>
    {#if avecOnde}{@render onde(ONDE)}{/if}
    <div class="paire">{@render envois()}</div>
    <div class="seul">{@render lePano()}</div>
    {@render fader(avecOnde ? course - ONDE - ECART : course)}
    <div class="pied">{@render boutons()}{@render valeur()}</div>
  {:else}
    <div class="nom">
      <Numero n={fut + 1} taille={20} eteint={v.eteint} /><b>{nom}</b>
      <span class="ressort"></span>{@render boutons()}
    </div>
    <div class="dessus">{@render onde(large.motif[1] + (modes.taille.grand ? 34 : 14))}</div>
    <div class="corps">
      <div class="gauche">
        <span class="ressort"></span>
        <div class="paire">{@render envois()}</div>
        <div class="seul">{@render lePano()}</div>
      </div>
      <div class="droite">{@render fader(large.fader - (modes.taille.grand ? 34 : 14))}</div>
    </div>
    <div class="pied"><span class="son">{v.son}</span>{@render valeur()}</div>
  {/if}
</div>

<style>
  .tranche {
    position: relative;
    box-sizing: border-box;
    flex: 1 1 0;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 10px;
    border-radius: 12px;
    background: var(--panneau);
    container-type: inline-size;
    contain: layout;
  }
  .large {
    flex: none;
  }
  .tranche:hover:not(.ici) {
    background: color-mix(in srgb, var(--releve) 55%, var(--panneau));
  }
  .ici {
    background: var(--releve);
    box-shadow: inset 0 0 0 1px var(--bord);
  }
  .ici::before {
    content: '';
    position: absolute;
    left: 12px;
    right: 12px;
    top: 0;
    height: 3px;
    border-radius: 0 0 3px 3px;
    background: var(--piste);
  }
  .choisir {
    position: absolute;
    inset: 0 0 auto;
    height: 34px;
    border-radius: 12px 12px 0 0;
  }
  .choisir:focus-visible {
    outline: none;
  }
  .tranche:has(> .choisir:focus-visible) {
    outline: 2px solid var(--piste);
    outline-offset: -2px;
  }
  .nom,
  .onde,
  .dessus,
  .paire,
  .seul,
  .course,
  .corps,
  .gauche,
  .pied {
    position: relative;
    pointer-events: none;
  }
  .molette,
  .long,
  .boutons {
    pointer-events: auto;
  }
  .nom {
    flex: none;
    height: 20px;
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
  }
  b {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13.5px;
    font-weight: 640;
    color: var(--texte);
  }
  .ici b {
    font-weight: 720;
    color: var(--blanc);
  }
  .eteint b {
    color: var(--discret);
  }
  .onde {
    flex: none;
    display: block;
    box-sizing: border-box;
    padding: 6px 8px;
    border-radius: 8px;
    background: var(--ecran);
  }
  .onde > span {
    position: relative;
    display: block;
    height: 100%;
  }
  .paire,
  .seul {
    flex: none;
    display: flex;
    justify-content: space-around;
  }
  .molette {
    flex: none;
    width: 54px;
  }
  .course {
    flex: none;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 6px;
  }
  .corps {
    flex: 1;
    min-height: 0;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
  }
  .gauche {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .ressort {
    flex: 1;
  }
  .pied {
    flex: none;
    margin-top: auto;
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
  .valeur,
  .son {
    white-space: nowrap;
    font-size: 11px;
    font-weight: 600;
    color: var(--legende);
  }
  /* La plus petite fenêtre : deux molettes de 54 n'y tiennent pas de front, elles se serrent comme celles d'une piste. */
  @container (max-width: 108px) {
    .paire {
      justify-content: center;
    }
    .molette {
      width: 44px;
    }
  }
</style>

<script lang="ts">
  // Un retour, ou le général (tranche_etroite() et tranche_etroite2() d'outils/maquettes_compo.py) : son nom, couper et
  // écouter seule, ses effets, son long fader et ses niveaux. Les gestes sont ceux de Mixer (modes/tiroirs/mixage/pieces/gestes.ts), le
  // fader du général est le neuvième de l'APC. La logique est la même dans le tiroir et dans la bande ; seules les
  // mesures changent (« large »). Les planches ne montrent pas M ni S : ils se posent sous le nom, sans déplacer le
  // fader ni la valeur. Le nom ouvre un volet (VoletDuRetour, VoletDuGeneral) : ce qui n'a pas de place sur la planche.
  // La chaîne et le volet ne sont qu'à Expert (S214) : sans lui, le nom n'est qu'un nom.
  import { ecrire, FINE, reglage } from '../../../../gen/registre';
  import { BoutonMS, enTeinte, Icone } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { placeDuNiveau, SILENCE } from '../../../etat/niveaux.svelte';
  import Diodes from '../../zones/live/pieces/Diodes.svelte';
  import LongFader from '../../zones/live/pieces/LongFader.svelte';
  import { couper, estCoupee, estEntendue, estSeule, isoler } from './pieces/gestes';
  import { COMPO_MIXAGE } from '../../../textes/compo-mixage';
  import { COMPO_PISTES } from '../../../textes/compo-pistes';
  import { COMPO_SORTIES } from '../../../textes/compo-sorties';
  import { MIXER } from '../../../textes/mixer';
  import { MODES_TEXTES } from '../../../textes/modes';
  import { pose } from '../../zones/grille/pose.svelte';
  import { bande, PLACES } from '../../zones/pistes/bande.svelte';
  import Effets from './Effets.svelte';
  import { mesurerBus } from './mesures';
  import VoletDuGeneral from './VoletDuGeneral.svelte';
  import VoletDuRetour from './VoletDuRetour.svelte';

  interface Props {
    /** 5 : l'écho ; 6 : la réverbe ; 7 : le général. */
    tranche: number;
    large: boolean;
    /** La course du fader du tiroir et les lignes que sa chaîne peut prendre ; la bande les calcule de la hauteur. */
    course?: number | undefined;
    lignes?: number | undefined;
    largeur?: number | undefined;
    hauteur?: number | undefined;
    /** Son volet est ouvert ; le nom l'ouvre et le ferme. */
    deplie: boolean;
    deplier: () => void;
  }
  let { tranche, large, course = 190, lignes, largeur, hauteur, deplie, deplier }: Props = $props();

  const volet = $props.id();

  const GENERAL = 7;
  const general = $derived(tranche === GENERAL);
  // Redite seulement si elle change : une note posée ne réveille ni la chaîne ni le fader (pose).
  const mesures = pose(
    () => (large && hauteur !== undefined ? mesurerBus(atelier.projet, tranche, hauteur, modes.expert) : null),
    (a, b) => a?.lignes === b?.lignes && a?.course === b?.course,
  );
  const dansLaBande = $derived(mesures.v);
  const nom = $derived(general ? COMPO_PISTES.general : COMPO_MIXAGE.retour(tranche === 5 ? 0 : 1));
  const VOLUME = reglage('tranche.volume');

  const leVolume = pose(() => atelier.valeur({ tranche, rang: 0, id: 'tranche.volume' }));
  const volume = $derived(leVolume.v);
  const texte = $derived(
    large && modes.taille.grand
      ? ecrire(VOLUME, volume).texte + FINE + COMPO_MIXAGE.decibels
      : ecrire(VOLUME, volume).texte,
  );
  const lEntend = pose(() => estEntendue(tranche));
  const entendue = $derived(lEntend.v);
  const coupee = $derived(estCoupee(tranche));
  const seule = $derived(estSeule(tranche));
  /** La console mélange elle-même son écho : couper ce retour ne le tait pas, on le dit. */
  const echoDeLaDs = $derived(
    tranche === 5 &&
      atelier.projet.pistes.some((_, t) => atelier.valeur({ tranche: t, rang: 0, id: 'piste.cote' }) === 0),
  );
  const voies = $derived(atelier.niveaux.tranches[tranche] ?? ([SILENCE, SILENCE] as const));
  const crete = $derived(placeDuNiveau(atelier.niveaux.crete));
  const ditLaCrete = $derived(
    general && atelier.niveaux.crete > SILENCE ? COMPO_PISTES.crete(ecrire(VOLUME, atelier.niveaux.crete).texte) : '',
  );
  const tenu = $derived(general && bande.tenus.includes(PLACES));
</script>

<div
  class={['tranche', 'tranche-de-bus', { large, grand: modes.taille.grand, general }]}
  data-tranche={tranche}
  data-place={general ? 'general' : undefined}
  style={enTeinte('ivoire')}
  style:width={largeur === undefined ? undefined : `${largeur}px`}
  style:height={hauteur === undefined ? undefined : `${hauteur}px`}
>
  {#if modes.expert}
    <button
      type="button"
      class={['nom', { deplie }]}
      aria-expanded={deplie}
      aria-controls={deplie ? volet : undefined}
      title={ditLaCrete || (general ? COMPO_SORTIES.ouvrir.general : COMPO_SORTIES.ouvrir.retour)}
      onclick={deplier}
    >
      <span class="signe"><Icone nom="gauche" taille={8} epaisseur={2.6} /></span><b>{nom}</b>
    </button>
    {#if deplie}
      {#if general}<VoletDuGeneral id={volet} {nom} fermer={deplier} />
      {:else}<VoletDuRetour id={volet} {tranche} {nom} fermer={deplier} />{/if}
    {/if}
  {:else}
    <span class="nom" title={ditLaCrete || undefined}><b>{nom}</b></span>
  {/if}
  <span class="boutons" title={echoDeLaDs ? MIXER.tranche.echoDs : undefined}>
    <BoutonMS
      sorte="couper"
      lettre={MODES_TEXTES.couper}
      etiquette={MIXER.tranche.couper(nom)}
      actif={coupee}
      onclick={() => couper(tranche)}
    />
    <span title={general ? MIXER.tranche.sansSeule : undefined}>
      <BoutonMS
        sorte="seule"
        lettre={MODES_TEXTES.seule}
        etiquette={MIXER.tranche.seule(nom)}
        actif={seule}
        disabled={general}
        onclick={() => isoler(tranche)}
      />
    </span>
  </span>
  {#if modes.expert}<Effets {tranche} {nom} bus lignes={dansLaBande?.lignes ?? lignes} />{/if}
  <span class="ressort"></span>
  <div class="course">
    <span class="long">
      <LongFader
        id="tranche.volume"
        valeur={volume}
        etiquette={MIXER.tranche.fader(nom)}
        hauteur={dansLaBande?.course ?? course}
        largeur={large ? 36 : 34}
        eteint={!entendue}
        {tenu}
        changer={(x, geste) => atelier.regler({ tranche, rang: 0, id: 'tranche.volume' }, x, geste)}
      />
    </span>
    <span class="diodes" role="img" aria-label={COMPO_MIXAGE.niveau(nom)}>
      {#if general}
        <Diodes niveau={placeDuNiveau(voies[0])} {crete} hauteur={(dansLaBande?.course ?? course) - 12} />
        <Diodes niveau={placeDuNiveau(voies[1])} hauteur={(dansLaBande?.course ?? course) - 12} />
      {:else}
        <Diodes niveau={placeDuNiveau(Math.max(...voies))} hauteur={(dansLaBande?.course ?? course) - 12} />
      {/if}
    </span>
  </div>
  <div class="valeur">{texte}</div>
</div>

<style>
  .tranche {
    position: relative;
    flex: none;
    box-sizing: border-box;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 8px;
    border-radius: 12px;
    background: var(--panneau);
  }
  .large {
    padding: 12px 10px;
  }
  .general {
    flex: 1 1 0;
    min-width: 76px;
  }
  /* Dans le tiroir, le général a ce qui reste : « Limiteur » y tient à deux points de marge près. */
  .general:not(.large) {
    padding-inline: 6px;
  }
  .nom {
    flex: none;
    height: 18px;
    display: flex;
    align-items: center;
    min-width: 0;
    text-align: left;
  }
  /* Le signe tient dans la marge : le nom ne bouge pas de sa place sur la planche. Il montre où s'ouvre le volet. */
  .signe {
    position: absolute;
    left: 0;
    width: 8px;
    height: 18px;
    display: flex;
    align-items: center;
    color: var(--discret);
  }
  button.nom:hover b,
  button.nom:hover .signe,
  .nom.deplie b,
  .nom.deplie .signe {
    color: var(--blanc);
  }
  .nom.deplie .signe :global(svg) {
    transform: scaleX(-1);
  }
  b {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
    font-weight: 650;
    color: var(--texte);
  }
  .large b {
    font-size: 13.5px;
  }
  .grand b {
    font-size: 14.5px;
  }
  .boutons {
    flex: none;
    display: flex;
    gap: 4px;
  }
  .ressort {
    flex: 1 1 0;
    min-height: 0;
    margin-top: -10px;
  }
  .course {
    flex: none;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 4px;
  }
  .diodes {
    display: flex;
    gap: 4px;
  }
  .valeur {
    flex: none;
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    white-space: nowrap;
    font-size: 10.5px;
    font-weight: 600;
    color: var(--legende);
  }
  .grand .valeur {
    font-size: 11.5px;
  }
</style>

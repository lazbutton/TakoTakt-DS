<script lang="ts">
  // Une tranche de Mixer (tranche_mix() des maquettes) : le nom et ce qu'elle porte, le spectre et l'égaliseur, la chaîne
  // d'effets, quatre molettes, le long fader et son niveau, le volume, couper et écouter seule. La logique est celle
  // d'ecrans/mixage/Tranche.svelte ; tout s'écrit par l'atelier, donc s'annule.
  import { ecrire, FINE, reglage, TRANCHES, type IdReglage } from '../../../gen/registre';
  import { BATTERIE, type Adresse } from '../../../modele';
  import { BoutonNu, enTeinte } from '../../composants/grille';
  import { busDe, placeLibre, premier } from '../../ecrans/mixage/chaine';
  import { courbeEgaliseur } from '../../ecrans/mixage/courbe';
  import { dansLAxe } from '../../ecrans/mixage/general';
  import { atelier } from '../../etat/atelier.svelte';
  import { placeDuNiveau, SILENCE } from '../../etat/niveaux.svelte';
  import { echoDs, nomDuRetour, nomDuSon } from '../../etat/vues';
  import { CADRE } from '../../textes/cadre';
  import { MIXER } from '../../textes/mixer';
  import Diodes from '../jouer/Diodes.svelte';
  import LongFader from '../jouer/LongFader.svelte';
  import Bascule from './Bascule.svelte';
  import Chaine from './Chaine.svelte';
  import { couper, estCoupee, estEntendue, estSeule, isoler } from './gestes';
  import type { Tranche } from './place';
  import Rond from './Rond.svelte';
  import Spectre from './Spectre.svelte';
  import { TEINTES } from './tranches';

  interface Props {
    /** 0 à 4 : les pistes ; 5 et 6 : les retours ; 7 : le général. */
    tranche: number;
    place: Tranche;
    /** La plus haute place atteinte, gauche et droite, en dB. */
    cretes: readonly [number, number];
  }
  let { tranche, place, cretes }: Props = $props();

  const T = MIXER.tranche;
  const R = MIXER.ronds;
  const GENERAL = 7;
  const piste = $derived(tranche <= BATTERIE);
  const general = $derived(tranche === GENERAL);
  const nom = $derived(TRANCHES[tranche]?.nom ?? '');
  const bus = $derived(busDe(atelier.projet, tranche));
  const effets = $derived(bus?.effets ?? []);

  const ici = (id: IdReglage, rang = 0): Adresse => ({ tranche, rang, id });
  const lire = (id: IdReglage, rang = 0): number => atelier.valeur(ici(id, rang));
  const regler =
    (a: Adresse) =>
    (v: number, geste: number): void =>
      atelier.regler(a, v, geste);
  /** De quoi remplir une molette : un réglage de cette tranche, ou d'un de ses effets. */
  const molette = (id: IdReglage, court: string, rang = 0) => ({
    id,
    nom: court,
    etiquette: R.avecNom(court, nom),
    valeur: lire(id, rang),
    changer: regler(ici(id, rang)),
  });
  const ecritAvecUnite = (id: IdReglage, v: number): string => {
    const e = ecrire(reglage(id), v);
    return e.unite === '' ? e.texte : e.texte + FINE + e.unite;
  };

  // Du côté DS, seuls Couper et Écouter seule atteignent la console : le reste est grisé.
  const ds = $derived(piste && lire('piste.cote') === 0);
  /** La console mélange elle-même son écho : couper ce retour ne le tait pas, on le dit. */
  const echoDeLaDs = $derived(
    tranche === 5 &&
      atelier.projet.pistes.some((_, t) => atelier.valeur({ tranche: t, rang: 0, id: 'piste.cote' }) === 0),
  );
  const coupee = $derived(estCoupee(tranche));
  const seule = $derived(estSeule(tranche));
  const entendue = $derived(estEntendue(tranche));
  /** La scène qui joue contredit le muet de la piste : on le dit, sans toucher au bouton, qui est au projet. */
  const scene = $derived(piste ? atelier.parLaScene(tranche) : null);

  // --- L'écran ---
  const bandes = $derived(dansLAxe(atelier.regards.spectre(tranche) ?? []));
  const courbe = $derived(courbeEgaliseur(effets, (rang) => lire('emplacement.actif', rang) !== 0));

  // --- Les retours : l'écho (5) et la réverbe (6) ---
  const sorte = $derived(tranche === 5 ? ('echo' as const) : ('reverbe' as const));
  const effet = $derived(piste || general ? undefined : premier(effets, sorte));
  const synchro = $derived(effet === undefined || lire('echo.synchro', effet.rang) !== 0);
  const libre = $derived(placeLibre(effets));
  function poser(): void {
    if (libre === null) return;
    const reglages: Record<string, number> = {};
    // Un projet venu de la DS garde le temps de son écho.
    const tempsDs = echoDs(atelier.projet);
    if (sorte === 'echo' && tempsDs !== null) reglages['echo.temps_pas'] = tempsDs.temps;
    atelier.faire({ op: 'poser_effet', tranche, emplacement: libre, effet: { sorte, reglages } });
  }

  const sousTitre = $derived.by(() => {
    if (general) return T.sousGeneral;
    if (piste) return nomDuSon(atelier.projet, tranche);
    const porte = nomDuRetour(atelier.projet, tranche === 5 ? 0 : 1);
    if (effet === undefined) return porte;
    if (sorte === 'echo') return T.sousEcho(porte, Math.round(lire('echo.retour', effet.rang)));
    return T.sousReverbe(porte, ecritAvecUnite('reverbe.duree', lire('reverbe.duree', effet.rang)));
  });

  // --- Le fader ---
  const volume = $derived(lire('tranche.volume'));
  const ecrit = $derived(ecrire(reglage('tranche.volume'), volume));
  const voies = $derived(atelier.niveaux.tranches[tranche] ?? [SILENCE, SILENCE]);
  const niveaux = $derived(
    general
      ? ([0, 1] as const).map((v) => ({ niveau: placeDuNiveau(voies[v]), crete: placeDuNiveau(cretes[v]) }))
      : [{ niveau: placeDuNiveau(Math.max(...voies)), crete: placeDuNiveau(Math.max(...cretes)) }],
  );
</script>

<div class={['tranche', { eteinte: !entendue }]} data-tranche={tranche} style={enTeinte(TEINTES[tranche])}>
  <div class="tete" title={scene === null ? undefined : CADRE.pistes.parLaScene[scene]}>
    <div class="nom"><span class="point"></span><span class="texte">{nom}</span></div>
    <span class="sous" title={sousTitre}>{sousTitre}</span>
  </div>
  <Spectre {bandes} {courbe} hauteur={place.spectre} etiquette={T.spectre(nom)} />
  <Chaine {tranche} {nom} hauteur={place.chaine} />
  <div class="ronds" title={ds ? MIXER.ds : undefined}>
    <div class="paire">
      {#if piste}
        <Rond {...molette('tranche.envoi_echo', R.echo)} eteinte={ds} />
        <Rond {...molette('tranche.envoi_reverbe', R.reverbe)} eteinte={ds} />
      {:else if general}
        <Rond {...molette('general.plafond', R.plafond)} />
        <Rond {...molette('tranche.largeur', R.largeur)} />
      {:else if effet === undefined}
        <button type="button" class="vide" title={R.poser[sorte]} aria-label={R.poser[sorte]} onclick={poser}>
          <span class="mot">{sorte === 'echo' ? R.temps : R.lieu}</span><span class="rien">{R.vide}</span>
        </button>
      {:else if sorte === 'echo'}
        <Rond {...molette(synchro ? 'echo.temps_pas' : 'echo.temps', R.temps, effet.rang)} />
        <Rond {...molette('echo.retour', R.retour, effet.rang)} />
      {:else}
        <Rond {...molette('reverbe.lieu', R.lieu, effet.rang)} />
        <Rond {...molette('reverbe.duree', R.duree, effet.rang)} />
      {/if}
    </div>
    <div class="paire">
      {#if general}
        {const limiteur = $derived(lire('general.limiteur') !== 0)}
        {const continu = $derived(lire('general.continu') !== 0)}
        <Bascule
          id="general.limiteur"
          allume={limiteur}
          basculer={() => atelier.basculer(GENERAL, 'general.limiteur')}
          nom={R.limiteur}
          etiquette={R.avecNom(R.limiteur, nom)}
          texte={limiteur ? R.oui : R.non}
          dit={R.limiteurDit}
        />
        <Bascule
          id="general.continu"
          allume={continu}
          basculer={() => atelier.basculer(GENERAL, 'general.continu')}
          nom={R.continu}
          etiquette={R.avecNom(R.continu, nom)}
          texte={continu ? R.coupe : R.garde}
          dit={R.continuDit}
        />
      {:else}
        <Rond
          {...molette('tranche.pano', R.pano)}
          centre
          eteinte={ds}
          texte={lire('tranche.pano') === 0 ? R.centre : undefined}
        />
        <Rond {...molette('tranche.largeur', R.largeur)} eteinte={ds} />
      {/if}
    </div>
  </div>
  <span class="ressort"></span>
  <div class="fader" style:height="{place.fader}px" title={ds ? MIXER.ds : undefined}>
    <LongFader
      id="tranche.volume"
      valeur={volume}
      changer={regler(ici('tranche.volume'))}
      etiquette={T.fader(nom)}
      hauteur={place.fader}
      eteint={ds || !entendue}
    />
    <span class="diodes" aria-label={T.niveau(nom)} role="img">
      {#each niveaux as n, i (i)}<Diodes niveau={n.niveau} crete={n.crete} hauteur={place.fader - 18} />{/each}
    </span>
  </div>
  <div class="pied">
    <span class="volume">
      <span class="nombre">{ecrit.texte}</span>{#if ecrit.unite !== ''}<span class="unite">
          {FINE}{ecrit.unite}
        </span>{/if}
    </span>
    <span class="boutons" title={echoDeLaDs ? T.echoDs : undefined}>
      <span class="couper">
        <BoutonNu
          icone={coupee ? 'coupe' : 'son'}
          etiquette={T.couper(nom)}
          enfonce={coupee}
          ton="second"
          cote={24}
          taille={14}
          onclick={() => couper(tranche)}
        />
      </span>
      <span class="seule" title={general ? T.sansSeule : undefined}>
        <BoutonNu
          icone="casque"
          etiquette={T.seule(nom)}
          disabled={general}
          enfonce={seule}
          ton="second"
          cote={24}
          taille={14}
          onclick={() => isoler(tranche)}
        />
      </span>
    </span>
  </div>
</div>

<style>
  .tranche {
    flex: 1 1 0;
    min-width: 0;
    min-height: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px 6px 10px;
    border-radius: 12px;
    background: var(--panneau);
  }
  .tete {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 0 6px;
    min-width: 0;
  }
  .nom {
    display: flex;
    align-items: center;
    gap: 7px;
    line-height: normal;
    font-size: 14px;
    font-weight: 700;
    color: var(--blanc);
    min-width: 0;
  }
  .point {
    width: 9px;
    height: 9px;
    flex: none;
    border-radius: 50%;
    background: var(--piste);
  }
  .eteinte .point {
    background: none;
    box-shadow: inset 0 0 0 1.5px var(--eteint);
  }
  .texte,
  .sous {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .sous {
    padding-left: 16px;
    line-height: normal;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .ronds {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .paire {
    display: flex;
    gap: 2px;
    height: 63px;
  }
  .vide {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    border-radius: 9px;
    box-shadow: inset 0 0 0 1px var(--filet);
    font-size: 10.5px;
  }
  .vide .mot {
    font-weight: 600;
    color: var(--second);
  }
  .vide .rien {
    color: var(--discret);
  }
  .ressort {
    flex: 1 1 0;
    min-height: 0;
  }
  .fader {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }
  .diodes {
    display: flex;
    gap: 8px;
  }
  .pied {
    flex: none;
    height: 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 8px;
  }
  .volume {
    white-space: nowrap;
  }
  .nombre {
    font-size: 14px;
    font-weight: 680;
  }
  .unite {
    font-size: 10px;
    font-weight: 550;
    color: var(--legende);
  }
  .boutons {
    display: flex;
    gap: 2px;
  }
  .couper :global(button[aria-pressed='true']) {
    color: var(--rouge) !important;
  }
  .seule :global(button[aria-pressed='true']) {
    color: var(--citron) !important;
  }
  /* La plus petite fenêtre : des tranches de 102, le pied resserré. */
  @media (max-width: 1320px) {
    .tete {
      padding: 0 2px;
    }
    /* Sans retrait sous le nom : « tout le morceau » tient. */
    .sous {
      padding-left: 0;
    }
    .pied {
      padding: 0 1px;
    }
    .nombre {
      font-size: 12.5px;
    }
    .boutons {
      gap: 0;
    }
    .boutons :global(button) {
      width: 20px !important;
    }
  }
</style>

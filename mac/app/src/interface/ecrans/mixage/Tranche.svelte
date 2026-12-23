<script lang="ts">
  // Une tranche du mixage, comme un module : à l'écran ce qu'on entend (spectre, égaliseur, répétitions ou
  // traîne d'un retour), puis la chaîne d'effets, les envois, le pano et la largeur, le curseur avec son niveau,
  // et en bas le volume, couper et écouter seule. Tout se lit dans le projet et la télémétrie ; tout s'écrit
  // par l'atelier, donc s'annule.
  import { ecrire, reglage, TRANCHES, type IdReglage } from '../../../gen/registre';
  import { BATTERIE, type Adresse } from '../../../modele';
  import {
    BoutonNu,
    Cellule,
    CelluleLibre,
    enTeinte,
    Fader,
    Module,
    Plaque,
    Rang,
    Spectre,
    type CoucheSpectre,
  } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { SILENCE } from '../../etat/niveaux.svelte';
  import { echoDs } from '../../etat/vues';
  import { CADRE } from '../../textes/cadre';
  import { MIXAGE } from '../../textes/mixage';
  import Baisse from '../effets/Baisse.svelte';
  import AvantPano from './AvantPano.svelte';
  import Bout from './Bout.svelte';
  import Chaine from './Chaine.svelte';
  import { busDe, placeLibre, premier } from './chaine';
  import { courbeEgaliseur } from './courbe';
  import { couchesDuGeneral, dansLAxe } from './general';
  import Retour from './Retour.svelte';

  interface Props {
    /** 0 à 4 : les pistes ; 5 et 6 : les retours ; 7 : le général. */
    tranche: number;
    /** La fenêtre est basse : l'écran se tasse. */
    tasse?: boolean;
    /** La hauteur du curseur, selon celle de la fenêtre. */
    fader?: number;
  }
  let { tranche, tasse = false, fader = 212 }: Props = $props();

  const T = MIXAGE.tranche;
  const GENERAL = 7;
  const piste = $derived(tranche <= BATTERIE);
  const general = $derived(tranche === GENERAL);
  const infos = $derived(TRANCHES[tranche]);
  const nom = $derived(infos?.nom ?? '');
  const bus = $derived(busDe(atelier.projet, tranche));
  const effets = $derived(bus?.effets ?? []);

  const ici = (id: IdReglage, rang = 0): Adresse => ({ tranche, rang, id });
  const lire = (id: IdReglage, rang = 0): number => atelier.valeur(ici(id, rang));
  const regler =
    (a: Adresse) =>
    (v: number, geste: number): void =>
      atelier.regler(a, v, geste);
  const cellule = (id: IdReglage, rang = 0) => ({
    id,
    valeur: lire(id, rang),
    changer: regler(ici(id, rang)),
  });

  const muet = $derived(lire('tranche.muet') !== 0);
  const solo = $derived(lire('tranche.solo') !== 0);
  /** Du côté DS, seuls Muet et Écoute seule atteignent la console : le reste est grisé. */
  const ds = $derived(piste && lire('piste.cote') === 0);
  const entendue = $derived(piste ? (atelier.entendues[tranche] ?? true) : !muet);

  /** La scène qui joue contredit le muet de la piste : on le dit, sans toucher au bouton, qui est au projet. */
  const scene = $derived(piste ? atelier.parLaScene(tranche) : null);

  const hauteurEcran = $derived(tasse ? 80 : 96);
  let largeurFader = $state(121);
  const niveaux = $derived(atelier.niveaux.tranches[tranche] ?? [SILENCE, SILENCE]);

  const courbe = $derived(courbeEgaliseur(effets, (rang) => lire('emplacement.actif', rang) !== 0));
  const spectres = $derived((atelier.magasin.spectres?.tranches ?? []).map((t) => ({ points: dansLAxe(t.points) })));
  const couches = $derived.by((): readonly CoucheSpectre[] => {
    if (general) return couchesDuGeneral(spectres);
    const s = spectres[tranche];
    return s === undefined ? [] : [{ bandes: s.points }];
  });

  // --- Les retours : l'écho (5) et la réverbe (6) ---
  const sorte = $derived(tranche === 5 ? ('echo' as const) : ('reverbe' as const));
  const effetDuRetour = $derived(premier(effets, sorte));
  const synchro = $derived(effetDuRetour === undefined || lire('echo.synchro', effetDuRetour.rang) !== 0);
  const ceQuIlMontre = $derived.by(() => {
    const id = sorte === 'echo' ? 'echo.retour' : 'reverbe.duree';
    return effetDuRetour === undefined ? reglage(id).defaut : lire(id, effetDuRetour.rang);
  });
  const tempsDs = $derived(echoDs(atelier.projet));
  const libre = $derived(placeLibre(effets));

  function poser(): void {
    if (libre === null) return;
    const reglages: Record<string, number> = {};
    // Un projet venu de la DS garde le temps de son écho.
    if (sorte === 'echo' && tempsDs !== null) reglages['echo.temps_pas'] = tempsDs.temps;
    atelier.faire({ op: 'poser_effet', tranche, emplacement: libre, effet: { sorte, reglages } });
  }

  // --- Le général ---
  const DIXIEME = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 0 });
  const mesure = (v: number | undefined, bas: number) => {
    const rien = v === undefined || v <= SILENCE;
    return {
      texte: rien ? T.rien : DIXIEME.format(Math.round(v * 10) / 10 || 0).replace('-', '−'),
      place: rien ? 0 : Math.min(Math.max((v - bas) / -bas, 0), 1),
      connue: !rien,
    };
  };
  const intensite = $derived(mesure(atelier.magasin.niveaux?.intensite, -36));
  const crete = $derived(mesure(atelier.magasin.niveaux?.vraie_crete, -12));

  const volume = $derived(ecrire(reglage('tranche.volume'), lire('tranche.volume')));
</script>

<div
  class={['tranche', { general }]}
  data-tranche={tranche}
  title={scene === null ? undefined : CADRE.pistes.parLaScene[scene]}
>
  <Module titre={nom} teinte={infos?.teinte} hauteur={hauteurEcran} allume={entendue}>
    {#snippet ecran()}
      {#if piste || general}
        <Spectre {couches} {courbe} />
      {:else}
        <Retour {sorte} valeur={ceQuIlMontre} present={effetDuRetour !== undefined} />
      {/if}
    {/snippet}

    {#if general}
      <div class="chaineEtBout"><Chaine {tranche} {nom} /><Bout /></div>
    {:else}
      <Chaine {tranche} {nom} />
    {/if}
    <span class="filet"></span>
    <div class="cellules" title={ds ? MIXAGE.ds : undefined}>
      {#if piste}
        <Rang>
          <Cellule {...cellule('tranche.envoi_echo')} sansEffet={ds} premiere />
          <Cellule {...cellule('tranche.envoi_reverbe')} sansEffet={ds} />
        </Rang>
        <AvantPano {tranche} {ds} />
      {:else if general}
        <Rang>
          <div class="mesure">
            <Plaque
              legende={T.intensite}
              texte={intensite.texte}
              unite={intensite.connue ? T.lufs : ''}
              place={intensite.place}
              premiere
            />
          </div>
          <div class="mesure">
            <Plaque legende={T.crete} texte={crete.texte} unite={crete.connue ? T.db : ''} place={crete.place} />
          </div>
        </Rang>
      {:else if effetDuRetour !== undefined}
        <Rang>
          {#if sorte === 'echo'}
            <Cellule
              {...cellule(synchro ? 'echo.temps_pas' : 'echo.temps', effetDuRetour.rang)}
              legende={T.temps}
              premiere
            />
            <Cellule {...cellule('echo.retour', effetDuRetour.rang)} legende={T.retour} />
          {:else}
            <Cellule {...cellule('reverbe.lieu', effetDuRetour.rang)} legende={T.lieu} premiere />
            <Cellule {...cellule('reverbe.duree', effetDuRetour.rang)} legende={T.duree} />
          {/if}
        </Rang>
      {:else}
        <div title={T.poser[sorte]}>
          <Rang>
            <CelluleLibre
              legende={sorte === 'echo' ? T.temps : T.lieu}
              texte={sorte === 'reverbe' ? T.vide : tempsDs === null ? T.rien : `${tempsDs.temps}/16`}
              sansEffet
              premiere
              onclick={poser}
            />
            <CelluleLibre legende={sorte === 'echo' ? T.retour : T.duree} texte={T.rien} sansEffet onclick={poser} />
          </Rang>
        </div>
      {/if}
      <Rang>
        {#if general}
          <Cellule {...cellule('general.plafond')} premiere />
          <Cellule {...cellule('tranche.largeur')} />
        {:else}
          <Cellule {...cellule('tranche.pano')} sansEffet={ds} premiere />
          <Cellule {...cellule('tranche.largeur')} sansEffet={ds} />
        {/if}
      </Rang>
    </div>
    <span class="filet"></span>
    <div class="curseur">
      {#if general}
        <span class="retient"><Baisse db={atelier.magasin.baisses?.limiteur ?? 0} nom={T.limiteur} /></span>
      {/if}
      <div class={['fader', { grise: ds }]} title={ds ? MIXAGE.ds : undefined} bind:clientWidth={largeurFader}>
        <Fader
          valeur={lire('tranche.volume')}
          changer={regler(ici('tranche.volume'))}
          {nom}
          {niveaux}
          hauteur={fader}
          largeur={Math.min(Math.max(largeurFader, 92), general ? 159 : 121)}
        />
      </div>
    </div>
    <div class="pied" style={enTeinte(infos?.teinte)}>
      <span class="volume">{volume.texte}<span class="unite">{volume.unite}</span></span>
      <span class="boutons">
        <BoutonNu
          icone={muet ? 'coupe' : 'son'}
          etiquette={T.couper(nom)}
          enfonce={muet}
          teinte="rouge"
          onclick={() => atelier.basculer(tranche, 'tranche.muet')}
        />
        <BoutonNu
          icone="casque"
          etiquette={T.seule(nom)}
          enfonce={solo}
          teinte="citron"
          onclick={() => atelier.basculer(tranche, 'tranche.solo')}
        />
      </span>
    </div>
  </Module>
</div>

<style>
  .tranche {
    flex: 133 1 0;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .general {
    flex-grow: 199;
  }
  .filet {
    height: 1px;
    flex: none;
    background: var(--filet);
    margin: 0 9px;
  }
  /* Ses deux bascules prennent sur la chaîne : les cellules restent en face de celles des pistes. */
  .chaineEtBout {
    flex: 0 1 var(--chaine, 162px);
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .chaineEtBout :global(.chaine) {
    flex: 1 1 0;
  }
  .cellules {
    flex: none;
  }
  .mesure {
    flex: 1 1 18px;
    min-width: 0;
    display: flex;
  }
  /* Une mesure ne se règle pas : ni main, ni surbrillance. */
  .mesure :global(.plaque) {
    cursor: default;
  }
  .mesure :global(.plaque:hover) {
    background: none;
  }
  .curseur {
    flex: none;
    padding: 6px 0 0 6px;
  }
  .general .curseur {
    position: relative;
    padding-left: 20px;
  }
  .retient {
    position: absolute;
    --epaisseur: 4px;
    --rail: var(--releve);
    right: 48px;
    top: 10px;
    bottom: 5px;
  }
  /* Comme sur la maquette, le curseur prend 4 points de la marge de droite : son niveau finit au bord. */
  .fader {
    min-width: 0;
    margin-right: -4px;
  }
  .grise {
    opacity: 0.45;
  }
  .pied {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 9px 5px;
  }
  .volume {
    font-size: 15px;
    font-weight: 640;
    white-space: nowrap;
  }
  .unite {
    margin-left: 3px;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .boutons {
    display: flex;
    gap: 9px;
  }
  /* La plus petite fenêtre (1180 de large) : les tranches font 105 points. */
  @media (max-width: 1320px) {
    .tranche :global(.plaque) {
      padding-inline: 4px;
    }
    .tranche :global(.plaque .legende) {
      font-size: 10px;
    }
    .tranche :global(.plaque .valeur) {
      font-size: 13px;
    }
    .tranche :global(.plaque .unite) {
      margin-left: 1px;
      font-size: 10px;
    }
    .curseur,
    .general .curseur {
      padding-left: 2px;
    }
    .pied {
      padding-inline: 4px;
    }
    .boutons {
      gap: 5px;
    }
  }
</style>

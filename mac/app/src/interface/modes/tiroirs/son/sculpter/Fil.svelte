<script lang="ts">
  // Le fil du son (fil_du_son() des maquettes) : le son d'un étage à l'autre. Du mélange aux effets, c'est l'onde que
  // mesure le moteur (deux périodes de la note, ses sondes 1 à 4), toutes à la même échelle : un filtre qui retire, un
  // ampli qui s'éteint se voient. Quand rien ne sonne, ou quand la DS joue la piste, un dessin d'après les réglages.
  // Un clic mène à la page de l'étage ; Sortie mène au mixage.
  import { NOMBRES, reglage, type IdReglage } from '../../../../../gen/registre';
  import { LFOS } from '../../../../../modele';
  import { Carte, Icone } from '../../../../composants/grille';
  import { pointsDe } from '../../../../ecrans/modulation/fils';
  import { formeLfo } from '../../../../ecrans/modulation/lois';
  import { enParallele, enveloppeDe, filtresDe, frequenceNote, noteTenue, oscDe } from '../../../../ecrans/son/piste';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { modes } from '../../../../etat/modes.svelte';
  import { placeDuNiveau } from '../../../../etat/niveaux.svelte';
  import { enDb } from '../../../../etat/vues';
  import { SCULPTER } from '../../../../textes/sculpter';
  import { dessiner, filtrer, harmoniques, salve, salveEtEffets } from './etages';
  import Etape from './Etape.svelte';
  import { sculpter } from './etat.svelte';
  import MiniBarres from './MiniBarres.svelte';
  import MiniOnde from './MiniOnde.svelte';
  import { lire } from './reglages';

  const T = SCULPTER.fil;
  const E = T.etages;
  const tranche = $derived(atelier.piste);
  const page = $derived(sculpter.page);
  const piste = $derived(atelier.projet.pistes[tranche]);

  const macros = $derived(
    Array.from({ length: NOMBRES.macros }, (_, rang) => lire('macro.valeur', rang) / reglage('macro.valeur').max),
  );
  const oscs = $derived(([1, 2, 3] as const).map(oscDe));
  const nbOscs = $derived(oscs.filter((o) => o.niveau > 0).length);
  const filtres = $derived(filtresDe());
  const parallele = $derived(enParallele());
  const env = $derived(enveloppeDe('env_ampli'));
  const effets = $derived((piste?.effets ?? []).filter((e) => e !== null).length);
  const fils = $derived((piste?.son.fils ?? []).filter((f) => f !== null));
  const niveau = $derived(Math.max(...(atelier.niveaux.tranches[tranche] ?? [-200, -200])));
  const coteDs = $derived(lire('piste.cote') < 0.5);

  // Ce que mesure le moteur, du mélange aux effets.
  const mesures = $derived([1, 2, 3, 4].map((etage) => atelier.regards.onde(tranche, etage)));
  const crete = $derived(Math.max(...mesures.flatMap((m) => m ?? []).map(Math.abs), 0));
  /** Sous −60 dB, le bruit de fond n'emplit pas l'étage. */
  const echelle = $derived(1 / Math.max(crete, 0.001));

  const somme = $derived(harmoniques(oscs));
  const N = 160;
  const vus = $derived([
    mesures[0] ?? dessiner(somme, N, 3),
    mesures[1] ?? dessiner(filtrer(somme, filtres, parallele, frequenceNote(noteTenue())), N, 3),
    mesures[2] ?? salve(env, 2 * N),
    mesures[3] ?? salveEtEffets(env, 2 * N, effets),
  ]);

  // Le premier LFO qui mène quelque chose, sinon le premier : sa forme, et où le moteur dit qu'il en est.
  const lfo = $derived(LFOS.find((l) => fils.some((f) => f.source === l)) ?? 'lfo1');
  const phase = $derived(atelier.regards.modulations(tranche)?.phases[LFOS.indexOf(lfo)] ?? null);
  const formeDuLfo = $derived.by(() => {
    const forme = lire(`${lfo}.forme` as IdReglage);
    const points = pointsDe(atelier, tranche, lfo);
    return Float64Array.from({ length: N }, (_, i) => {
      const u = (2 * i) / (N - 1);
      return formeLfo(forme, u >= 2 ? 0.99999 : u % 1, points, Math.min(Math.floor(u), 1));
    });
  });

  const routage = $derived(
    !filtres[0].actif && !filtres[1].actif
      ? T.sansFiltre
      : parallele && filtres[0].actif && filtres[1].actif
        ? T.parallele
        : T.serie,
  );
</script>

<Carte marge="8px" role="group" aria-label={T.nom}>
  <div class="fil">
    <Etape
      nom={E.essentiel}
      detail={T.macros(NOMBRES.macros)}
      ici={page === 'essentiel'}
      base={176}
      aller={() => sculpter.aller('essentiel')}
    >
      <MiniBarres largeur={156} hauteurs={macros} />
    </Etape>
    <span class="filet"></span>
    <Etape
      nom={E.source}
      detail={T.oscillateurs[nbOscs] ?? ''}
      court={T.oscillateursCourts[nbOscs]}
      ici={page === 'source'}
      aller={() => sculpter.aller('source')}
    >
      <MiniOnde points={vus[0] ?? []} mesure={mesures[0] !== null} echelle={mesures[0] ? echelle : 1} />
    </Etape>
    {@render fleche()}
    <Etape nom={E.filtres} detail={routage} ici={page === 'filtres'} aller={() => sculpter.aller('filtres')}>
      <MiniOnde points={vus[1] ?? []} mesure={mesures[1] !== null} echelle={mesures[1] ? echelle : 1} />
    </Etape>
    {@render fleche()}
    <Etape
      nom={E.ampli}
      detail={T.enveloppes}
      court={T.enveloppesCourt}
      ici={page === 'filtres'}
      aller={() => sculpter.aller('filtres')}
    >
      <MiniOnde points={vus[2] ?? []} mesure={mesures[2] !== null} echelle={mesures[2] ? echelle : 1} trait={1.3} />
    </Etape>
    {@render fleche()}
    <Etape
      nom={E.effets}
      detail={T.effets(effets, NOMBRES.emplacements)}
      ici={page === 'effets'}
      aller={() => sculpter.aller('effets')}
    >
      <MiniOnde points={vus[3] ?? []} mesure={mesures[3] !== null} echelle={mesures[3] ? echelle : 1} trait={1.3} />
    </Etape>
    {@render fleche()}
    <Etape
      nom={E.sortie}
      detail={enDb(niveau) || T.silence}
      ici={false}
      base={150}
      etiquette={T.mixer}
      aller={() => modes.deplierLeMixage()}
    >
      <MiniBarres largeur={130} diodes={Math.round(placeDuNiveau(niveau) * 22)} />
    </Etape>
    <span class="filet"></span>
    <Etape
      nom={E.mouvement}
      detail={T.fils(fils.length)}
      ici={page === 'mouvement'}
      base={176}
      citron
      aller={() => sculpter.aller('mouvement')}
    >
      <MiniOnde points={formeDuLfo} largeur={156} trait={1.8} marge={4} tete={phase === null ? undefined : phase / 2} />
    </Etape>
  </div>
  {#if coteDs}<p>{T.coteDs}</p>{/if}
</Carte>

{#snippet fleche()}<span class="fleche"><Icone nom="droite" taille={12} /></span>{/snippet}

<style>
  .fil {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .filet {
    width: 1px;
    height: 44px;
    flex: none;
    margin: 0 4px;
    background: var(--filet);
  }
  .fleche {
    color: var(--eteint);
  }
  p {
    position: absolute;
    left: 50%;
    bottom: 12px;
    transform: translateX(-50%);
    margin: 0;
    padding: 4px 12px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    background: var(--releve);
    color: var(--citron);
    pointer-events: none;
  }
  @media (max-width: 1300px) {
    .fil {
      gap: 3px;
    }
    .filet {
      margin: 0 2px;
    }
  }
</style>

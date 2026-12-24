<script lang="ts">
  // Le volet du général : ce qui sort, mesuré (CeQuiSort.svelte), et ses quatre réglages, ceux de lieux/mixer/Tranche.svelte.
  // Ce qui bouge à chaque relevé du moteur est à part de ce qui dérive du projet.
  import type { IdReglage } from '../../../../gen/registre';
  import { atelier } from '../../../etat/atelier.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import Bascule from '../../../lieux/mixer/Bascule.svelte';
  import Rond from '../../../lieux/mixer/Rond.svelte';
  import { COMPO_SORTIES } from '../../../textes/compo-sorties';
  import { MIXER } from '../../../textes/mixer';
  import { pose } from '../../zones/grille/pose.svelte';
  import CeQuiSort from './CeQuiSort.svelte';
  import Volet from './Volet.svelte';

  let { id, nom, fermer }: { id: string; nom: string; fermer: () => void } = $props();

  const R = MIXER.ronds;
  const GENERAL = 7;
  const lire = (r: IdReglage): number => atelier.valeur({ tranche: GENERAL, rang: 0, id: r });
  // Une note posée ne redit pas les réglages : ils ne se réveillent que s'ils changent (pose).
  const plafond = pose(() => lire('general.plafond'));
  const largeur = pose(() => lire('tranche.largeur'));
  const limite = pose(() => lire('general.limiteur') !== 0);
  const coupe = pose(() => lire('general.continu') !== 0);
  const molette = (r: IdReglage, court: string, valeur: number) => ({
    id: r,
    nom: court,
    etiquette: R.avecNom(court, nom),
    valeur,
    changer: (v: number, geste: number) => atelier.regler({ tranche: GENERAL, rang: 0, id: r }, v, geste),
  });
  const limiteur = $derived(limite.v);
  const continu = $derived(coupe.v);
  /** En Live, lire joue le morceau : la courbe s'y range. En Compo, c'est la boucle : elle dit la dernière minute. */
  const morceau = $derived(atelier.joueLeMorceau || (!atelier.joue && modes.mode === 'live'));
</script>

<Volet
  {id}
  {nom}
  titre={COMPO_SORTIES.titres.general}
  mot={morceau ? MIXER.sortie.fil : COMPO_SORTIES.recent}
  largeur={252}
  {fermer}
>
  <CeQuiSort {morceau} />
  <div class="ronds">
    <Rond {...molette('general.plafond', R.plafond, plafond.v)} />
    <Rond {...molette('tranche.largeur', R.largeur, largeur.v)} />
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
  </div>
</Volet>

<style>
  .ronds {
    flex: none;
    display: flex;
    gap: 2px;
  }
</style>

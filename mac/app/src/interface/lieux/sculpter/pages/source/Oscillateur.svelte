<script lang="ts">
  // Une rangée d'oscillateur : son onde, avec les voix de l'unisson, ou sa table en relief ; puis ses réglages. Le
  // voyant et « Non » dans la liste des ondes le coupent.
  import { reglage, type IdReglage } from '../../../../../gen/registre';
  import { nouveauGeste } from '../../../../composants/grille';
  import { ONDE, onde as dessinerOnde, TORSION } from '../../../../ecrans/son/ondes';
  import { oscDe } from '../../../../ecrans/son/piste';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { Garde, parmi } from '../../../../etat/garder';
  import { SOURCE } from '../../../../textes/sculpter-source';
  import Onde from '../../dessins/Onde.svelte';
  import Rangee from '../../Rangee.svelte';
  import { choixOuNon, lire, regler, type ReglageDeRangee, type UnReglage } from '../../reglages';
  import { copies as lesCopies, cycles, decalages, facesOsc, noteOsc, type NumeroOsc } from './lois';
  import Suite from './Suite.svelte';
  import Table from './Table.svelte';

  interface Props {
    n: NumeroOsc;
  }
  let { n }: Props = $props();

  const T = SOURCE.osc;
  const POINTS = 200;

  const osc = $derived(oscDe(n));
  const table = $derived(osc.onde === ONDE.table);
  const tordu = $derived(osc.torsion !== TORSION.non);
  /** En FM, le premier oscillateur est le porteur : un sinus, à moins qu'il ne soit une table. */
  const porteur = $derived(n === 1 && !table && lire('melange.mode') === 2);
  const montre = $derived(porteur ? { ...osc, onde: ONDE.sinus } : osc);

  /** L'unisson en « Voix » : le moteur ne lit que la stéréo du premier oscillateur (voix/oscillateurs). */
  const enVoix = $derived(n > 1 && lire('melange.unisson') >= 0.5 && lire('osc1.unisson') > 1);

  const faces = $derived(facesOsc(n, { table, tordu }));
  const garde = $derived(new Garde(`sculpter.source.face.osc${n}`, 0, parmi(2)));
  const seconde = $derived(garde.v === 1 && faces.derriere.length > 0);

  function cellule(id: IdReglage): UnReglage {
    const court = id.slice(id.indexOf('.') + 1);
    if (court === 'onde') {
      return {
        ...choixOuNon(id, `osc${n}.actif`, T.ondes, reglage(id).nom),
        pourquoi: porteur ? T.enFm : undefined,
      };
    }
    const seule = (court === 'ecart' || court === 'stereo') && osc.unisson < 2;
    return {
      id,
      nom: court === 'demi_tons' ? T.noms.demi_tons : undefined,
      unite: court === 'demi_tons' ? '' : undefined,
      pourquoi: !osc.actif ? T.eteint(n) : court === 'stereo' && enVoix ? T.enVoix : seule ? T.seul(n) : undefined,
    };
  }
  const reglages = $derived<ReglageDeRangee[]>((seconde ? faces.derriere : faces.devant).map(cellule));

  const tours = $derived(cycles(osc.demiTons));
  const points = $derived(dessinerOnde(montre, POINTS, tours));
  const derriere = $derived(lesCopies(montre, POINTS, tours, decalages(osc.unisson, osc.ecart)));
  const note = $derived(noteOsc({ ...osc, porteur }));
</script>

<Suite nom={T.titre(n)} cachees={faces.derriere.length} ouverte={seconde} basculer={() => (garde.v = seconde ? 0 : 1)}>
  <Rangee
    nom={T.titre(n)}
    {note}
    {reglages}
    allume={osc.actif}
    basculer={() => regler(`osc${n}.actif`, osc.actif ? 0 : 1, nouveauGeste())}
  >
    {#snippet ecran(l, h)}
      <div class={['dessin', { eteint: !osc.actif }]} data-piste={atelier.piste}>
        {#if table}
          <Table {l} {h} osc={montre} etiquette={T.table(n)} />
        {:else}
          <Onde {l} {h} {points} copies={derriere} etiquette={T.dessin(n)} />
        {/if}
      </div>
    {/snippet}
  </Rangee>
</Suite>

<style>
  .eteint {
    opacity: 0.35;
  }
</style>

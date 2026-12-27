<script lang="ts">
  // Le volet d'un retour : le temps (calé ou libre) et le retour de l'écho, le lieu et la durée de la réverbe, puis le
  // pano et la largeur de sa tranche. Ce sont les molettes de modes/tiroirs/mixage/pieces/Tranche.svelte. Un retour sans son effet propose
  // de le poser, comme là-bas.
  import type { IdReglage } from '../../../../gen/registre';
  import { Segments } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { echoDs } from '../../../etat/vues';
  import { busDe, mouille, placeLibre, premier } from './pieces/chaine';
  import Rond from './pieces/Rond.svelte';
  import { COMPO_SORTIES } from '../../../textes/compo-sorties';
  import { MIXER } from '../../../textes/mixer';
  import { pose } from '../../zones/grille/pose.svelte';
  import Volet from './Volet.svelte';

  let { id, tranche, nom, fermer }: { id: string; tranche: number; nom: string; fermer: () => void } = $props();

  const R = MIXER.ronds;
  const T = COMPO_SORTIES;
  const sorte = $derived(tranche === 5 ? ('echo' as const) : ('reverbe' as const));
  const lire = (r: IdReglage, rang = 0): number => atelier.valeur({ tranche, rang, id: r });
  // Une note posée ne redit pas les réglages : ils ne se réveillent que si l'un d'eux change (pose).
  const vue = pose(
    () => {
      const effets = busDe(atelier.projet, tranche)?.effets ?? [];
      const rang = premier(effets, sorte)?.rang ?? null;
      const cale = rang === null || lire('echo.synchro', rang) !== 0;
      const [premiere, seconde] = (
        sorte === 'echo' ? [cale ? 'echo.temps_pas' : 'echo.temps', 'echo.retour'] : ['reverbe.lieu', 'reverbe.duree']
      ) as readonly [IdReglage, IdReglage];
      return {
        libre: placeLibre(effets),
        rang,
        cale,
        premiere,
        seconde,
        a: rang === null ? 0 : lire(premiere, rang),
        b: rang === null ? 0 : lire(seconde, rang),
        pano: lire('tranche.pano'),
        largeur: lire('tranche.largeur'),
      };
    },
    (a, b) => (Object.keys(a) as (keyof typeof a)[]).every((k) => a[k] === b[k]),
  );
  const v = $derived(vue.v);
  const molette = (r: IdReglage, court: string, valeur: number, rang = 0) => ({
    id: r,
    nom: court,
    etiquette: R.avecNom(court, nom),
    valeur,
    changer: (x: number, geste: number) => atelier.regler({ tranche, rang, id: r }, x, geste),
  });

  function poser(): void {
    if (v.libre === null) return;
    const reglages: Record<string, number> = {};
    // Un projet venu de la DS garde le temps de son écho.
    const tempsDs = sorte === 'echo' ? echoDs(atelier.projet) : null;
    if (tempsDs !== null) reglages['echo.temps_pas'] = tempsDs.temps;
    Object.assign(reglages, mouille(tranche, sorte));
    atelier.faire({ op: 'poser_effet', tranche, emplacement: v.libre, effet: { sorte, reglages } });
  }
</script>

<Volet {id} {nom} titre={T.titres[sorte]} largeur={152} {fermer}>
  {#if v.rang === null}
    <button type="button" class="poser" disabled={v.libre === null} onclick={poser}>{R.poser[sorte]}</button>
  {:else}
    {const rang = $derived(v.rang)}
    {#if sorte === 'echo'}
      <Segments
        noms={T.synchro}
        choisi={v.cale ? 0 : 1}
        choisir={(i) => atelier.regler({ tranche, rang, id: 'echo.synchro' }, i === 0 ? 1 : 0)}
        etiquette={T.synchroDit}
        largeur={128}
        hauteur={26}
        corps={11}
        neutre
      />
    {/if}
    <div class="paire">
      <Rond {...molette(v.premiere, sorte === 'echo' ? R.temps : R.lieu, v.a, rang)} />
      <Rond {...molette(v.seconde, sorte === 'echo' ? R.retour : R.duree, v.b, rang)} />
    </div>
  {/if}
  <div class="paire">
    <Rond {...molette('tranche.pano', R.pano, v.pano)} centre texte={v.pano === 0 ? R.centre : undefined} />
    <Rond {...molette('tranche.largeur', R.largeur, v.largeur)} />
  </div>
</Volet>

<style>
  .paire {
    flex: none;
    display: flex;
    gap: 4px;
  }
  .poser {
    flex: none;
    min-height: 40px;
    padding: 6px 8px;
    border: 1.5px dashed var(--creux);
    border-radius: 8px;
    font-size: 11px;
    font-weight: 600;
    color: var(--second);
  }
  .poser:hover:not(:disabled) {
    border-color: var(--eteint);
    color: var(--texte);
  }
  .poser:disabled {
    color: var(--discret);
  }
</style>

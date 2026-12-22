<script lang="ts">
  // Un oscillateur : son onde (avec les voix de son unisson) ou sa table en relief, et ses réglages. Ceux que la
  // forme ou la torsion du moment laisse de côté (la phase d'une table, la stéréo d'une onde tordue) sont sur la
  // seconde face, avec le bouton « ⋯ ».
  import { MODULES, reglage, type IdReglage } from '../../../gen/registre';
  import { Cellule, Menu, Module, nouveauGeste, Onde, Rang, Relief } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { SON as T } from '../../textes/son';
  import { FACES } from './faces';
  import { balayage } from './modulations';
  import { onde, ONDE, TORSION } from './ondes';
  import { changer, lire, oscDe, type NumeroOsc, ouEnSont } from './piste';
  import Plus from './Plus.svelte';

  interface Props {
    n: NumeroOsc;
    /** La hauteur de l'écran. */
    hauteur: number;
    /** On tient une de ses cellules. */
    tenu: boolean;
  }
  let { n, hauteur, tenu }: Props = $props();

  const POINTS = 200;
  const IMAGES = 15;

  const titre = $derived(MODULES.find((m) => m.module === 'osc')?.instances[n - 1]?.nom ?? `osc${n}`);
  const id = (court: string): IdReglage => `osc${n}.${court}` as IdReglage;
  const osc = $derived(oscDe(n));
  const fils = $derived(atelier.projet.pistes[atelier.piste]?.son.fils ?? []);

  const table = $derived(osc.onde === ONDE.table);
  const tordu = $derived(osc.torsion !== TORSION.non);
  /** En FM, le premier oscillateur est le porteur : un sinus, à moins qu'il ne soit une table. */
  const porteur = $derived(n === 1 && !table && lire('melange.mode') === 2);

  const garde = $derived(FACES[`osc${n}`]);
  const face = $derived(garde.v);
  // La seconde face n'existe que s'il reste quelque chose à y mettre.
  const cachees = $derived([...(table ? ['phase'] : []), ...(tordu ? ['stereo'] : [])]);
  const seconde = $derived(face === 1 && cachees.length > 0);

  const rangees = $derived(
    seconde
      ? [cachees, table ? ['table'] : []]
      : [
          ['onde', 'demi_tons', 'fin', table ? 'position' : 'phase'],
          ['torsion', ...(tordu ? ['quantite'] : []), 'unisson', 'ecart', ...(tordu ? [] : ['stereo'])],
        ],
  );
  const sansEffet = (court: string): boolean =>
    !osc.actif || ((court === 'ecart' || court === 'stereo') && osc.unisson < 2) || (court === 'onde' && porteur);

  // --- L'écran ---------------------------------------------------------------------------------------

  const cycles = $derived(Math.min(Math.max(1.5 * 2 ** (osc.demiTons / 12), 0.75), 6));
  const points = $derived(onde(osc, POINTS, cycles));
  /** Les voix de l'unisson, derrière : de part et d'autre, d'autant plus écartées que « écart » l'est. */
  const copies = $derived.by(() => {
    const voix = Math.min(osc.unisson, 7) - 1;
    const ecart = Math.min(Math.max(osc.ecart / 14, 0.2), 2);
    return Array.from({ length: voix }, (_, i) => {
      const rang = Math.floor(i / 2) + 1;
      const cote = i % 2 === 0 ? -1 : 1;
      const pas = (0.045 * rang * ecart) / Math.ceil(voix / 2);
      return { points: onde(osc, POINTS, cycles, cote * pas), force: rang === Math.ceil(voix / 2) ? 0.3 : 0.45 };
    });
  });

  // Une écran bas n'a pas la place du relief : on y voit l'onde qu'on entend.
  const relief = $derived(table && hauteur >= 100);
  const images = $derived(
    Array.from({ length: IMAGES }, (_, i) => onde({ ...osc, position: (100 * i) / (IMAGES - 1) }, 100, 2)),
  );
  const ou = $derived(ouEnSont());
  const mouvement = $derived(balayage(fils, id('position'), osc.position, ou));

  const marges = $derived(hauteur < 100 ? { haut: 30, bas: 6 } : { haut: 34, bas: 14 });

  // --- Le choix de l'en-tête ---------------------------------------------------------------------------

  const nomOnde = $derived(table ? reglage(id('table')).choix[osc.table] : T.osc.formes[osc.onde]);
  const choix = $derived(table ? reglage(id('table')).choix : T.osc.formes);
  let menu = $state<HTMLElement | null>(null);

  const regler = (court: string, v: number): void => changer(id(court))(v, nouveauGeste());
</script>

<Module
  {titre}
  {hauteur}
  {tenu}
  allume={osc.actif}
  basculer={() => regler('actif', osc.actif ? 0 : 1)}
  droite={nomOnde}
  choisir={(ancre) => (menu = ancre)}
>
  {#snippet ecran()}
    <div class={['dessin', { eteint: !osc.actif }]}>
      {#if relief}
        <Relief
          {images}
          courante={onde(osc, 100, 2)}
          position={osc.position / 100}
          plage={mouvement && [mouvement.de, mouvement.a]}
          etiquette={T.osc.dessin(titre)}
        />
      {:else}
        <Onde {points} {copies} {marges} force={n === 2 ? 0.78 : 1} etiquette={T.osc.dessin(titre)} />
      {/if}
    </div>
    {#if cachees.length > 0}
      <Plus
        etiquette={seconde ? T.osc.moins(titre) : T.osc.plus(titre)}
        enfonce={seconde}
        basculer={() => (garde.v = seconde ? 0 : 1)}
      />
    {/if}
  {/snippet}

  {#each rangees as rangee, r (r)}
    <Rang>
      {#each rangee as court, i (court)}
        <Cellule
          id={id(court)}
          valeur={lire(id(court))}
          changer={changer(id(court))}
          modulation={balayage(fils, id(court), lire(id(court)), ou)}
          sansEffet={sansEffet(court)}
          premiere={i === 0}
        />
      {/each}
      <!-- Une rangée plus courte garde la largeur de ses cellules. -->
      {#each { length: 4 - rangee.length }, i (i)}<span class="vide"></span>{/each}
    </Rang>
  {/each}
</Module>

{#if menu}
  <Menu
    etiquette={table ? T.osc.table(titre) : T.osc.onde(titre)}
    options={choix}
    choisi={table ? osc.table : osc.onde}
    ancre={menu}
    choisir={(i) => regler(table ? 'table' : 'onde', i)}
    fermer={(rendre) => {
      if (rendre) menu?.focus();
      menu = null;
    }}
  />
{/if}

<style>
  .dessin {
    position: absolute;
    inset: 0;
  }
  .eteint {
    opacity: 0.35;
  }
  .vide {
    flex: 1 1 18px;
    min-width: 0;
  }
</style>

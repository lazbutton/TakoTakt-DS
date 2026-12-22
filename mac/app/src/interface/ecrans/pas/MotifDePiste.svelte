<script lang="ts">
  // Le motif de la piste : seize pas à la hauteur de leurs notes, et ses réglages (ecran_motif des
  // maquettes). La batterie y a ses fûts, et ceux des réglages qui la concernent.
  import { NOMBRES, reglage, type IdReglage } from '../../../gen/registre';
  import { auMorceau, BATTERIE } from '../../../modele';
  import { Cellule, Module, Rang, Toile } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { PAGE } from '../../etat/vues';
  import { PAS } from '../../textes/pas';
  import { dessinerMotif, MOTIF } from './dessins';
  import { edition } from './edition.svelte';
  import { SENS } from './partition';

  let { hauteur }: { hauteur: number } = $props();

  const q = $derived(edition.partition);
  const batterie = $derived(atelier.piste === BATTERIE);
  /** On montre la page où passe la lecture ; à l'arrêt, celle du pas choisi. */
  const k = $derived(edition.joue ?? edition.vue.ici);
  const tour = $derived(k - q.rang(k));
  const page = $derived(Math.floor(q.rang(k) / PAGE) * PAGE);
  const nombre = $derived(Math.min(PAGE, q.longueur - page));
  const pas = $derived.by(() =>
    Array.from({ length: nombre }, (_, i) => {
      const ici = tour + page + i;
      if (!q.joue(ici)) return [];
      const { notes } = q.notes(ici);
      return batterie ? notes.map((f) => NOMBRES.futs - f) : notes;
    }),
  );
  /** L'arpège se relie tant qu'il va dans son sens ; il se coupe là où il repart. */
  const coupes = $derived.by(() => {
    if (!edition.arpege || batterie || q.sens === SENS.hasard) return null;
    if (q.sens === SENS.allerRetour) return new Set<number>();
    const sens = q.sens === SENS.descend ? -1 : 1;
    let avant: number | undefined;
    return new Set(
      pas.flatMap(([n], i) => {
        const coupe = n !== undefined && avant !== undefined && (n - avant) * sens <= 0;
        if (n !== undefined) avant = n;
        return coupe ? [i - 1] : [];
      }),
    );
  });
  const ici = $derived(edition.joue === null ? -1 : q.rang(edition.joue) - page);
  const choisi = $derived.by(() => {
    const i = q.rang(edition.vue.ici) - page;
    return batterie || i < 0 || i >= nombre ? -1 : i;
  });
  const donnees = $derived({ pas, ici, choisi, coupes });

  const changer = (id: IdReglage) => (v: number, g: number) => edition.reglerMotif(id, v, g);
  const v = (id: IdReglage): number => edition.valeurDuMotif(id);

  // Un swing à son minimum suit celui du morceau : c'est lui qu'on montre, en gris
  const SWING = reglage('motif.swing');
  const swing = $derived(v('motif.swing'));
  const suitLeMorceau = $derived(swing <= SWING.min);
  /** Ce qui étend les notes : des octaves pour un arpège, l'égrenage pour un accord, sinon l'octave. */
  const etendue = $derived<IdReglage>(
    q.sens === SENS.accord ? 'motif.egrenage' : q.sens === SENS.joue ? 'motif.octave' : 'motif.octaves',
  );
</script>

{#snippet ecran()}
  <Toile dessin={dessinerMotif} {donnees} />
  <div class="pas" role="group" aria-label={PAS.leMotif} style:left="{MOTIF.cote}px" style:right="{MOTIF.cote}px">
    {#each { length: nombre }, i (i)}
      <button
        type="button"
        tabindex="-1"
        aria-label={PAS.pas(q.nom(tour + page + i), 0)}
        aria-pressed={i === choisi}
        disabled={batterie}
        onclick={() => edition.choisir(tour + page + i)}
        ondblclick={() => edition.basculer()}
      >
        <span class={{ ici: i === ici }}>{i % 4 === 0 ? page + i + 1 : ''}</span>
      </button>
    {/each}
  </div>
{/snippet}

{#snippet cellule(id: IdReglage, premiere = false, part = 1)}
  <Cellule {id} valeur={v(id)} changer={changer(id)} {premiere} {part} />
{/snippet}

{#snippet leSwing(premiere = false)}
  <Cellule
    id="motif.swing"
    valeur={suitLeMorceau ? atelier.valeur(auMorceau('morceau.swing')) : swing}
    changer={changer('motif.swing')}
    sansEffet={suitLeMorceau}
    {premiere}
  />
{/snippet}

<Module titre={PAS.motif} {ecran} {hauteur}>
  {#if batterie}
    <Rang>
      {@render cellule('motif.longueur', true)}
      {@render cellule('motif.division')}
      {@render cellule('motif.humain')}
      {@render leSwing()}
    </Rang>
  {:else}
    <Rang>
      {@render cellule('motif.sens', true)}
      {@render cellule(etendue)}
      {@render cellule('motif.longueur')}
      {@render cellule('motif.division')}
    </Rang>
    <Rang>
      {@render cellule('motif.suit', true, 1.25)}
      {@render cellule('motif.humain')}
      {@render leSwing()}
      {@render cellule('motif.transposition')}
    </Rang>
  {/if}
</Module>

<style>
  .pas {
    position: absolute;
    top: 30px;
    bottom: 0;
    display: flex;
  }
  button {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    align-items: center;
    border-radius: 4px;
  }
  button:hover:not(:disabled) {
    background: color-mix(in srgb, var(--blanc) 7%, transparent);
  }
  button:disabled {
    cursor: default;
  }
  span {
    height: 14px;
    margin-bottom: 4px;
    font-size: 11px;
    line-height: 14px;
    font-weight: 500;
    color: var(--legende);
  }
  .ici {
    font-weight: 650;
    color: var(--texte);
  }
</style>

<script lang="ts">
  // L'invite d'un motif sans note : trois idées à entendre puis à écrire, et les deux autres chemins. Elle tient dans
  // l'en-tête : la grille reste entière, ses pads touchables.
  import { atelier } from '../../../etat/atelier.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { SIMPLE_GRILLE as T } from '../../../textes/simple-grille';
  import { traitsDUneMesure } from '../pistes/geometrie';
  import { ecriture } from './ecriture.svelte';
  import { Audition, type Proposee } from './invite';

  const HAUTEUR = 26;
  const audition = new Audition(atelier);
  const largeur = $derived(modes.taille.grille[0] < 900 ? 56 : 80);
  let groupe: HTMLDivElement | undefined = $state();

  // La piste change, ou l'invite s'en va : ce qu'on faisait entendre se tait.
  $effect(() => {
    void atelier.piste;
    return () => audition.rendre();
  });

  /** ← et → vont d'une idée à l'autre, qui se fait entendre. */
  function fleche(e: KeyboardEvent, i: number): void {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    const tous = groupe?.querySelectorAll('button');
    tous?.[(i + d + tous.length) % tous.length]?.focus();
  }
  /** La souris s'en va : on revient à l'idée que tient le clavier, sinon au morceau. */
  function quitter(): void {
    const e = document.activeElement;
    const tenu = e instanceof HTMLElement && groupe?.contains(e) === true && e.matches(':focus-visible');
    const p = tenu ? ecriture.propositions[Number(e.dataset['idee'])] : undefined;
    if (p === undefined) audition.rendre();
    else audition.entendre(p);
  }
  function sortir(e: FocusEvent): void {
    if (!(e.relatedTarget instanceof Node && groupe?.contains(e.relatedTarget))) audition.rendre();
  }
  function ecrire(p: Proposee): void {
    audition.garder();
    ecriture.ecrireIdee(p.operation);
  }
</script>

<div class="invite" role="group" aria-label={T.idees} bind:this={groupe} onpointerleave={quitter} onfocusout={sortir}>
  {#each ecriture.propositions as p, i (i)}
    {const traits = $derived(traitsDUneMesure(p.mini.notes, p.mini.rangees, 0, largeur, HAUTEUR))}
    <button
      type="button"
      aria-label={T.idee(i + 1)}
      title={T.ideeDit}
      data-aide="grille-idee"
      data-idee={i}
      onpointerenter={() => audition.entendre(p)}
      onfocus={() => audition.entendre(p)}
      onkeydown={(e) => fleche(e, i)}
      onclick={() => ecrire(p)}
    >
      <svg width={largeur} height={HAUTEUR} viewBox="0 0 {largeur} {HAUTEUR}" aria-hidden="true">
        <path d={traits[0]} />
        <path class="moyen" d={traits[1]} />
        <path class="doux" d={traits[2]} />
      </svg>
    </button>
  {/each}
</div>
<p class="autres" title={T.autres}><span>{T.pad}</span><span>{T.jouer}</span></p>

<style>
  .invite {
    display: flex;
    gap: 4px;
    flex: none;
  }
  button {
    height: 32px;
    padding: 3px 4px;
    display: flex;
    border-radius: 8px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
  }
  button:hover,
  button:focus-visible {
    background: color-mix(in srgb, var(--piste) 13%, var(--ecran));
  }
  svg {
    fill: var(--piste);
  }
  .moyen {
    opacity: 0.78;
  }
  .doux {
    opacity: 0.55;
  }
  .autres {
    margin: 0;
    min-width: 0;
    font-size: 11px;
    line-height: 13px;
    color: var(--legende);
    white-space: nowrap;
  }
  .autres span {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>

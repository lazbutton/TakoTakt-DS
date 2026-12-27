<script lang="ts">
  // « Essayer » (bas_sculpter() des maquettes) : un petit clavier qui montre ce qui sonne et qui joue la piste. Il
  // change d'octave tout seul quand on joue hors de lui (les touches du Mac, un clavier). Sur un kit, chaque fût
  // est sur sa note (fut.note) : les autres touches ne font rien. « seul » : les touches sans leur ligne de mots, pour la
  // tête du tiroir hors « Expert ».
  import { untrack } from 'svelte';

  import { ecrireEnLigne, FUTS, NOMBRES, reglage } from '../../../../../gen/registre';
  import { Cap, Touche } from '../../../../composants/grille';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { SCULPTER } from '../../../../textes/sculpter';
  import { premiereQuiMontre, sousLeDoigt, touchesDe } from './clavier';

  let { seul = false }: { seul?: boolean } = $props();

  const T = SCULPTER.essayer;
  const [L, H] = [430, 40];
  /** Le si de départ de chaque piste : la basse une octave et demie plus bas, un kit là où sont ses fûts. */
  const DEPARTS = [59, 35, 59, 59];
  const DU_KIT = 35;

  const tranche = $derived(atelier.piste);
  const kit = $derived(atelier.kit);
  const notesDesFuts = $derived(
    kit ? Array.from({ length: NOMBRES.futs }, (_, rang) => atelier.valeur({ tranche, rang, id: 'fut.note' })) : [],
  );
  const tenues = $derived(kit ? atelier.jeu.futs.map((f) => notesDesFuts[f] ?? -1) : atelier.jeu.notes);
  let premiere = $derived(kit ? DU_KIT : (DEPARTS[tranche] ?? 59));
  $effect(() => {
    const notes = tenues;
    // Pas sous le doigt : le clavier ne se déplace pas pendant qu'on joue dessus.
    untrack(() => {
      if (doigts.size === 0)
        premiere = premiereQuiMontre(
          premiere,
          notes.filter((n) => n >= 0),
        );
    });
  });
  const touches = $derived(touchesDe(premiere, L, H));

  // Ce que tient chaque doigt ; rien ne s'affiche d'après lui.
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  const doigts = new Map<number, { note: number; lever: () => void }>();

  function jouer(note: number, velocite: number): (() => void) | null {
    if (!kit) {
      atelier.jeu.jouer(tranche, note, velocite);
      return () => atelier.jeu.relacher(note);
    }
    const fut = notesDesFuts.indexOf(note);
    if (fut < 0) return null;
    atelier.jeu.frapper(tranche, fut, velocite);
    return () => atelier.jeu.lever(fut);
  }
  function suivre(e: PointerEvent & { currentTarget: HTMLElement }): void {
    const r = e.currentTarget.getBoundingClientRect();
    const sous = sousLeDoigt(touches, ((e.clientX - r.left) * L) / r.width, ((e.clientY - r.top) * H) / r.height);
    const avant = doigts.get(e.pointerId);
    if (sous?.note === avant?.note) return;
    avant?.lever();
    doigts.delete(e.pointerId);
    const lever = sous === null ? null : jouer(sous.note, sous.velocite);
    if (sous !== null && lever !== null) doigts.set(e.pointerId, { note: sous.note, lever });
  }
  function lever(e: PointerEvent): void {
    doigts.get(e.pointerId)?.lever();
    doigts.delete(e.pointerId);
  }

  // Au clavier : les flèches vont d'une note à l'autre, Entrée la tient.
  let choisie = $state(60);
  let auClavier = $state(false);
  let entree: (() => void) | null = null;
  const lacher = (): void => {
    entree?.();
    entree = null;
  };
  function touche(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const pas = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key];
    if (pas !== undefined) {
      e.preventDefault();
      choisie = Math.min(Math.max(choisie + pas, 0), 127);
      premiere = premiereQuiMontre(premiere, [choisie]);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat && entree === null) entree = jouer(choisie, 100);
    }
  }
  const dite = $derived(
    kit ? (FUTS[notesDesFuts.indexOf(choisie)]?.[0] ?? '') : ecrireEnLigne(reglage('pas.note'), choisie),
  );
</script>

<div class="essayer">
  {#if !seul}
    <div class="ligne">
      <Cap>{T.titre}</Cap>
      <span class="ressort"></span>
      {#each T.touches as t (t)}<Touche>{t}</Touche>{/each}
      <span class="ou">{T.ou}</span>
    </div>
  {/if}
  <div
    class="clavier"
    role="slider"
    tabindex="0"
    aria-label={T.clavier}
    aria-valuemin={0}
    aria-valuemax={127}
    aria-valuenow={choisie}
    aria-valuetext={dite}
    data-premiere={premiere}
    onpointerdown={(e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      suivre(e);
    }}
    onpointermove={(e) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) suivre(e);
    }}
    onpointerup={lever}
    onpointercancel={lever}
    onfocus={(e) => (auClavier = e.currentTarget.matches(':focus-visible'))}
    onblur={() => {
      auClavier = false;
      lacher();
    }}
    onkeydown={touche}
    onkeyup={(e) => {
      if (e.key === 'Enter') lacher();
    }}
  >
    <svg width={L} height={H} aria-hidden="true">
      {#each touches as k (k.note)}
        <rect
          class={{
            noire: k.noire,
            sonne: tenues.includes(k.note),
            visee: auClavier && k.note === choisie,
          }}
          x={k.noire ? k.x : k.x + 0.75}
          y="0"
          width={k.noire ? k.l : k.l - 1.5}
          height={k.h}
          rx={k.noire ? 2 : 2.5}
        />
      {/each}
    </svg>
  </div>
</div>

<style>
  .essayer {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .ligne {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .ressort {
    flex: 1;
  }
  .ou {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .clavier {
    border-radius: 3px;
    touch-action: none;
    cursor: pointer;
  }
  svg {
    display: block;
  }
  rect {
    fill: var(--ivoire);
  }
  .noire {
    fill: var(--nuit);
    stroke: var(--nuit);
  }
  .sonne {
    fill: var(--piste);
  }
  .visee {
    stroke: var(--piste);
    stroke-width: 2;
  }
</style>

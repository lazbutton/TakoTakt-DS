<!-- La ligne du haut de l'établi : le nom du morceau (il ouvre le plan), les cinq sections, défaire et refaire, la
     lecture, le tempo. Partout pareille, l'iPhone compris. -->
<script lang="ts">
  import { auMorceau } from '../../modele';
  import { atelier } from '../etat/atelier.svelte';
  import { etabli, SECTIONS } from '../etat/etabli.svelte';
  import { magasin } from '../etat/magasin.svelte';
  import { ETABLI } from '../textes/etabli';
  import { annulation } from './defaire';
  import { mesure } from './mesure.svelte';
  import Mot from './Mot.svelte';
  import type { Taille } from './taille';
  import { toileLibre } from './toile';

  const { t }: { t: Taille } = $props();

  const court = $derived(t.facon === 'court');
  /** Les pixels par point des grandes lettres de la ligne. */
  const k = $derived(court || t.etroit ? 1.8 : 2.2 * t.z);
  const kDesSections = $derived(t.etroit ? 1.5 : mesure.largeur < 1080 ? 1.8 : 2.2 * t.z);
  const tempo = $derived(Math.round(atelier.valeur(auMorceau('morceau.tempo')) * 10) / 10);

  /** Sans moteur, ▶ ne peut rien : il mène à ce qui le relance. */
  function lire(): void {
    if (magasin.moteur.etat === 'absent') etabli.ouvrir('panne');
    else atelier.basculerLecture();
  }

  type Trait = [number, number][];
  /** Un demi-tour, de haut en bas par la droite. */
  const demiTour = (cx: number, cy: number, r: number): Trait =>
    Array.from({ length: 16 }, (_, i) => {
      const a = (i / 15) * Math.PI;
      return [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
    });

  let lecture = $state<HTMLCanvasElement>();
  $effect(() => {
    if (lecture === undefined) return;
    const T = toileLibre(lecture).regler(28 * t.z, 28 * t.z, 2.4 * t.z);
    const trait: Trait = atelier.joue
      ? [
          [2, 2],
          [9, 2],
          [9, 9],
          [2, 9],
          [2, 2],
        ]
      : [
          [2, 1],
          [10, 5.5],
          [2, 10],
          [2, 1],
        ];
    T.trait(trait, 15, { e: 1.1 });
    T.finir();
  });

  /** Une flèche qui revient : vers la gauche, on défait ; vers la droite, on refait. */
  function fleche(canvas: HTMLCanvasElement | undefined, sens: 1 | -1, gris: number): void {
    if (canvas === undefined) return;
    const T = toileLibre(canvas).regler(26 * t.z, 26 * t.z, 2 * t.z);
    const x = (u: number): number => (sens > 0 ? u : 13 - u);
    T.trait(
      [
        [x(4.6), 1.8],
        [x(2), 4.2],
        [x(4.6), 6.6],
      ],
      gris,
      { e: 1.1 },
    );
    T.trait(
      [[x(2), 4.2], ...demiTour(7.6, 7.2, 3).map(([u, v]): [number, number] => [x(u), v]), [x(4.2), 10.2]],
      gris,
      {
        e: 1.1,
      },
    );
    T.finir();
  }
  let defaire = $state<HTMLCanvasElement>();
  let refaire = $state<HTMLCanvasElement>();
  // Celle qui défait s'éteint quand il n'y a rien à défaire ; celle qui refait ne paraît que s'il y a à refaire.
  // Pendant que l'app propose quelque chose, défaire le retire : la flèche est allumée, l'autre ne paraît pas.
  $effect(() => fleche(defaire, 1, annulation.aDefaire ? 12 : 4));
  $effect(() => fleche(refaire, -1, 12));
</script>

<button
  type="button"
  class="titre"
  aria-label={ETABLI.dire.plan}
  aria-pressed={etabli.choix === 'plan'}
  onclick={() => etabli.ouvrir('plan')}
>
  <Mot texte={atelier.titre} r={2} {k} />
  <span class="sr">{atelier.titre}</span>
</button>
<div class="sections" role="tablist" aria-label={ETABLI.dire.sections}>
  {#each SECTIONS as s (s)}
    {const la = $derived(s === etabli.section)}
    <button
      type="button"
      role="tab"
      aria-selected={la}
      aria-label={ETABLI.sections[s]}
      data-section={s}
      onclick={() => etabli.aller(s)}
    >
      <Mot texte={ETABLI.sections[s]} r={2} k={kDesSections} gris={la ? 15 : 7} />
    </button>
  {/each}
</div>
<div class="transport">
  <button
    type="button"
    aria-label={ETABLI.dire.annuler}
    disabled={!annulation.aDefaire}
    onclick={() => annulation.defaire()}
  >
    <canvas bind:this={defaire} aria-hidden="true"></canvas>
  </button>
  <button
    type="button"
    class={{ rien: !annulation.aRefaire }}
    aria-label={ETABLI.dire.refaire}
    disabled={!annulation.aRefaire}
    onclick={() => annulation.refaire()}
  >
    <canvas bind:this={refaire} aria-hidden="true"></canvas>
  </button>
  <button
    type="button"
    aria-label={atelier.joue ? ETABLI.dire.arreter : ETABLI.dire.lire}
    aria-pressed={atelier.joue}
    data-lecture
    onclick={lire}
  >
    <canvas bind:this={lecture} aria-hidden="true"></canvas>
  </button>
  <span class="tempo" role="status" aria-label={ETABLI.dire.tempo} data-tempo={tempo}>
    <Mot texte={String(tempo)} r={2} {k} />
  </span>
</div>

<style>
  button {
    position: relative;
    display: grid;
    place-items: center;
  }
  .titre {
    grid-area: titre;
    justify-items: start;
    padding-left: 22px;
    min-width: 44px;
    overflow: hidden;
  }
  .sections {
    grid-area: sections;
    display: flex;
    justify-content: center;
    gap: clamp(20px, 3.4vw, 60px);
  }
  .sections button {
    padding: 0 4px;
    min-width: 48px;
  }
  .sections [aria-selected='true']::after {
    content: '';
    position: absolute;
    left: 4px;
    right: 4px;
    bottom: 11px;
    height: 2px;
    border-radius: 1px;
    background: var(--etabli-vif);
  }
  .transport {
    grid-area: transport;
    display: flex;
    align-items: center;
    gap: 16px;
    padding-right: 26px;
  }
  .transport button {
    width: 44px;
    height: 44px;
  }
  .transport .rien {
    visibility: hidden;
  }
  .tempo {
    display: grid;
    place-items: center;
  }

  @media (max-width: 1099px) {
    .titre {
      padding-left: 17px;
    }
    .transport {
      padding-right: 18px;
      gap: 6px;
    }
    .sections {
      gap: clamp(6px, 1.6vw, 30px);
    }
  }
  /* La fenêtre réduite de l'iPad : resserrée, comme sur un téléphone. */
  :global([data-etroit]) .titre {
    padding-left: 12px;
  }
  :global([data-etroit]) .transport {
    padding-right: 8px;
    gap: 2px;
  }
  :global([data-etroit]) .sections {
    gap: clamp(0px, 1.4vw, 14px);
  }

  /* L'iPhone, à l'horizontal. */
  @media (max-height: 519px) and (orientation: landscape) {
    .titre {
      padding-left: 12px;
    }
    .transport {
      padding-right: 8px;
      gap: 2px;
    }
    .sections {
      gap: clamp(0px, 1.4vw, 22px);
    }
    .sections [aria-selected='true']::after {
      bottom: 4px;
    }
  }
</style>

<!-- Les pistes, à gauche : un petit écran chacune, elle à l'instrument de la piste, son nom dessous. Celle qu'on a
     choisie est allumée, cerclée de blanc ; la toucher encore mène à son son. Après elles, le « + » (la feuille des
     pistes, S414). Huit au plus ; sur un téléphone, deux colonnes au-delà de cinq. -->
<script lang="ts">
  import { onMount } from 'svelte';

  import { aUnKit, lesPistes, sorteDe, type Projet } from '../../modele';
  import { atelier } from '../etat/atelier.svelte';
  import { etabli } from '../etat/etabli.svelte';
  import { nomDuSon } from '../etat/vues';
  import { court as ecritCourt } from './lettres';
  import { ECRANS } from '../pupitre/ecrans/tous.js';
  import { mesureDe, secondes } from '../pupitre/morceau';
  import { ETABLI } from '../textes/etabli';
  import { battement, type Dessinable } from './battement.svelte';
  import Mot from './Mot.svelte';
  import type { Taille } from './taille';
  import { icone, toileLibre } from './toile';

  const { t }: { t: Taille } = $props();

  /** Ceux d'une piste qui chante : la première prend la trompette, comme sur les planches, puis les autres. */
  const DU_CHANT = ['joue-trompette', 'joue-violon', 'joue-micro'] as const;
  /** L'instrument que prend la pieuvre pour une piste : selon ce qu'elle joue. */
  function instrumentDe(p: Projet, tranche: number): string {
    if (aUnKit(p, tranche)) return 'joue-batterie';
    if (p.pistes[tranche]?.son.sample !== undefined) return 'joue-platine';
    const sorte = sorteDe(p, tranche);
    if (sorte === 'accords') return 'joue-piano';
    if (sorte === 'basse') return 'joue-contrebasse';
    if (sorte === 'arpege') return 'joue-harpe';
    const chants = lesPistes(p).filter((x) => sorteDe(p, x.tranche) === 'melodie' && x.piste.son.sample === undefined);
    const rang = Math.max(
      chants.findIndex((x) => x.tranche === tranche),
      0,
    );
    return DU_CHANT[rang % DU_CHANT.length] ?? 'joue-trompette';
  }
  /** Les bras posés : elle attend. */
  const MUETTES = [
    { p: 0, n: 65, l: 0, f: 0 },
    { p: 8, n: 86, l: 0, f: 0 },
  ];

  const p = $derived(atelier.projet);
  const mince = $derived(t.pistes.h < 60);
  /** La place du dessin dans une vignette, son nom ôté. */
  const image = $derived({
    l: t.pistes.l - (mince ? 8 : 22),
    h: t.pistes.h - 7 * t.pistes.k - (mince ? 9 : 20),
  });

  const toiles: (HTMLCanvasElement | undefined)[] = $state([]);
  function peindre(place: number, vive: boolean): void {
    const tranche = atelier.places[place];
    const canvas = toiles[place];
    if (tranche === undefined || canvas === undefined) return;
    const dessin = ECRANS[instrumentDe(p, tranche)];
    if (dessin === undefined) return;
    const la = tranche === atelier.piste;
    icone(canvas, dessin, { piste: '', son: '', notes: vive ? mesureDe(tranche) : MUETTES }, image.l, image.h, {
      t: vive ? secondes(battement.direct?.pas ?? 0) : 0,
      lueur: la ? 1 : 0.55,
      epais: t.pistes.l < 90 ? 1.15 : 1.5 * t.z,
    });
  }
  // Elles se redessinent quand le morceau, la piste choisie ou leur taille changent ; celle qu'on a choisie joue avec
  // la lecture.
  const dessin: Dessinable = {
    sale: true,
    vivante: () => false,
    dessiner() {
      atelier.places.forEach((tranche, place) => peindre(place, battement.joue && tranche === atelier.piste));
    },
  };
  onMount(() => battement.inscrire(dessin));
  $effect(() => {
    void [p, atelier.piste, image, toiles.length, t.z];
    dessin.sale = true;
    battement.reveiller();
  });

  function toucher(tranche: number): void {
    if (tranche !== atelier.piste) atelier.choisirPiste(tranche);
    else if (etabli.section !== 'sound') etabli.aller('sound');
    else etabli.fermer();
  }

  let plus = $state<HTMLCanvasElement>();
  $effect(() => {
    if (plus === undefined) return;
    const [l, h] = [t.pistes.l, t.pistes.plus];
    const T = toileLibre(plus).regler(l, h, 2.4);
    const [cx, cy, d] = [l / 4.8, h / 4.8, 3.2];
    const gris = etabli.choix === 'pistes' ? 15 : 9;
    T.trait(
      [
        [cx - d, cy],
        [cx + d, cy],
      ],
      gris,
      { e: 1.2 },
    );
    T.trait(
      [
        [cx, cy - d],
        [cx, cy + d],
      ],
      gris,
      { e: 1.2 },
    );
    T.finir();
  });
</script>

<div
  class={['pistes', { double: t.pistes.double }]}
  role="tablist"
  aria-label={ETABLI.dire.pistes}
  aria-orientation="vertical"
  style:gap="{t.pistes.ecart}px"
>
  {#each atelier.places as tranche, place (tranche)}
    {const la = $derived(tranche === atelier.piste)}
    {const nom = $derived(atelier.nomDe(tranche))}
    <button
      type="button"
      role="tab"
      class={['vignette', { mince }]}
      aria-selected={la}
      aria-label={ETABLI.piste(nom, nomDuSon(p, tranche))}
      data-piste={place + 1}
      data-tranche={tranche}
      style:width="{t.pistes.l}px"
      style:height="{t.pistes.h}px"
      onclick={() => toucher(tranche)}
    >
      <canvas bind:this={toiles[place]} aria-hidden="true"></canvas>
      <Mot texte={ecritCourt(nom, 9)} k={t.pistes.k} gris={la ? 15 : 9} />
    </button>
  {/each}
  <button
    type="button"
    class="plus"
    aria-label={ETABLI.dire.plus}
    aria-pressed={etabli.choix === 'pistes'}
    data-plus
    style:width="{t.pistes.l}px"
    style:height="{t.pistes.plus}px"
    onclick={() => etabli.ouvrir('pistes')}
  >
    <canvas bind:this={plus} aria-hidden="true"></canvas>
  </button>
</div>

<style>
  .pistes {
    grid-area: pistes;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: center;
    margin: 2px 0 20px;
    min-height: 0;
  }
  button {
    display: grid;
    justify-items: center;
    flex: none;
    background: var(--etabli-fond);
    border-radius: var(--etabli-coin);
  }
  /* Un petit écran : son dessin, son nom. Celui qu'on a choisi est cerclé de blanc. */
  .vignette {
    justify-content: center;
    align-content: space-between;
    padding: 9px 0 8px;
    box-sizing: border-box;
  }
  .vignette:hover {
    filter: brightness(1.35);
  }
  .vignette[aria-selected='true'] {
    box-shadow: 0 0 0 2px var(--etabli-vif);
    filter: none;
  }
  .mince {
    padding: 5px 0;
  }
  .plus {
    align-content: center;
    opacity: 0.9;
  }
  .plus:hover {
    filter: brightness(1.5);
  }
  /* L'iPhone, à l'horizontal : en colonne depuis le haut ; deux colonnes au-delà de cinq pistes. */
  @media (max-height: 519px) and (orientation: landscape) {
    .pistes {
      margin: 0 0 6px;
      padding: 0 2px 0 10px;
      justify-content: flex-start;
      align-items: flex-start;
    }
    .pistes.double {
      display: grid;
      grid-template-columns: repeat(2, auto);
      align-content: start;
      justify-content: start;
    }
    .vignette {
      padding: 5px 0;
    }
    .vignette[aria-selected='true'] {
      box-shadow: 0 0 0 1.5px var(--etabli-vif);
    }
  }
</style>

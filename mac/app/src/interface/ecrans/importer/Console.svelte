<script lang="ts">
  // Une DS ouverte, en ivoire (dessin_ds() des maquettes), et ses deux vrais écrans pour le projet qu'on
  // regarde : c'est le code de la DS qui les dessine (principal/apercu.ts). En attendant, ou s'il n'y en a
  // pas, l'écran du haut porte son nom.
  import { untrack } from 'svelte';

  import { imports } from '../../etat/import.svelte';
  import { APERCU as T } from '../../textes/apercu';

  let { nom }: { nom: string } = $props();

  // La console n'est là que si la fenêtre en a la place : sans elle, rien ne se dessine.
  $effect(() => {
    if (imports.lecture.etat === 'lu') untrack(() => void imports.dessinerApercu());
  });

  const L = 328;
  const H = 212;
  const COTES = [22, L - 22];
  const trous = COTES.flatMap((x) =>
    Array.from({ length: 12 }, (_, i) => [x - 8 + (i % 3) * 8, 72 + Math.floor(i / 3) * 8] as const),
  );
  const [CROIX, BOUTONS, Y] = [22, L - 22, 92];
  const boutons = [
    [0, -10, 5],
    [0, 10, 5],
    [-10, 0, 5],
    [10, 0, 5],
    [-5, 42, 2.6],
    [6, 42, 2.6],
  ] as const;
</script>

{#snippet ecran(titre: string, bas: boolean)}
  <span class="ecran">
    {#if typeof imports.apercu === 'string'}
      <span class="vue"><img class={{ dessous: bas }} src={imports.apercu} alt={titre} draggable="false" /></span>
    {:else if !bas}
      <span class="nom" aria-hidden="true">{nom}</span>
    {:else if imports.apercu === null}
      <span class="manque">{T.manque}</span>
    {/if}
  </span>
{/snippet}

<div class="console">
  <div class="coque haut">
    <svg width={L} height={H} aria-hidden="true">
      {#each trous as [x, y], i (i)}<circle class="trou" cx={x} cy={y} r="1.7" />{/each}
    </svg>
    {@render ecran(T.haut, false)}
  </div>
  <div class="charniere" aria-hidden="true"><span></span><span></span><span></span></div>
  <div class="coque bas">
    <svg width={L} height={H} aria-hidden="true">
      <rect class="touche" x={CROIX - 14} y={Y - 5} width="28" height="10" rx="2.5" />
      <rect class="touche" x={CROIX - 5} y={Y - 14} width="10" height="28" rx="2.5" />
      {#each boutons as [dx, dy, r], i (i)}<circle class="touche" cx={BOUTONS + dx} cy={Y + dy} {r} />{/each}
    </svg>
    {@render ecran(T.bas, true)}
  </div>
</div>

<style>
  .console {
    --plastique: color-mix(in srgb, var(--ivoire_ombre) 52%, var(--ivoire));
    width: 328px;
    flex: none;
  }
  .coque {
    position: relative;
    height: 212px;
    background: var(--ivoire);
    box-shadow: inset 0 -5px 0 var(--ivoire_ombre);
  }
  .haut {
    border-radius: 20px 20px 8px 8px;
  }
  .bas {
    border-radius: 8px 8px 20px 20px;
  }
  svg {
    position: absolute;
    left: 0;
    top: 0;
  }
  .trou {
    fill: color-mix(in srgb, var(--encre_ivoire) 27%, var(--ivoire_ombre));
  }
  .touche {
    fill: var(--plastique);
  }
  /* 224 × 168, et 8 de bord. */
  .ecran {
    position: absolute;
    left: 44px;
    top: 12px;
    width: 240px;
    height: 184px;
    box-sizing: border-box;
    padding: 8px 16px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--nuit);
  }
  /* L'image a les deux écrans l'un sous l'autre, 512 × 384 chacun et 12 lignes entre eux. */
  .vue {
    position: absolute;
    left: 8px;
    top: 8px;
    width: 224px;
    height: 168px;
    overflow: hidden;
  }
  img {
    position: absolute;
    left: 0;
    top: 0;
    display: block;
    width: 224px;
    height: 341.25px;
  }
  .dessous {
    top: -173.25px;
  }
  .manque {
    font-size: 13px;
    font-weight: 500;
    color: var(--legende);
  }
  .nom {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 20px;
    font-weight: 700;
    color: var(--second);
  }
  .charniere {
    height: 16px;
    display: flex;
    justify-content: center;
    gap: 3px;
  }
  .charniere span {
    width: 48px;
    border-radius: 3px;
    background: var(--ivoire_ombre);
  }
  .charniere span:nth-child(2) {
    width: 190px;
    background: var(--plastique);
  }
</style>

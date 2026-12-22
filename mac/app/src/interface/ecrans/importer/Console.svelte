<script lang="ts">
  // Une DS ouverte, en ivoire (dessin_ds() des maquettes). Ses écrans sont noirs et portent le nom du
  // projet : les vrais, dessinés par le code de la DS, viendront s'y poser (S28).
  let { nom }: { nom: string } = $props();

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

<div class="console" aria-hidden="true">
  <div class="coque haut">
    <svg width={L} height={H}>
      {#each trous as [x, y], i (i)}<circle class="trou" cx={x} cy={y} r="1.7" />{/each}
    </svg>
    <span class="ecran"><span class="nom">{nom}</span></span>
  </div>
  <div class="charniere"><span></span><span></span><span></span></div>
  <div class="coque bas">
    <svg width={L} height={H}>
      <rect class="touche" x={CROIX - 14} y={Y - 5} width="28" height="10" rx="2.5" />
      <rect class="touche" x={CROIX - 5} y={Y - 14} width="10" height="28" rx="2.5" />
      {#each boutons as [dx, dy, r], i (i)}<circle class="touche" cx={BOUTONS + dx} cy={Y + dy} {r} />{/each}
    </svg>
    <span class="ecran"></span>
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

<script lang="ts">
  // La pieuvre de TakoTakt : l'onde d'un coup de kick, d'un seul trait ; la tête est l'attaque. Sous 24 points, un dessin à
  // elle : plus gras, sans yeux, sinon tout se bouche. Celle de l'icône : ressources/icone/.
  import { TEXTES_COMPOSANTS } from '../textes/composants';

  let { taille = 20 }: { taille?: number } = $props();
  const PETITE =
    'M.9 11.4C1.92 11.4 1.58 9.5 2.6 9.5 4.16 9.5 3.12 14.5 5.2 14.5 6.4 14.5 6.7 12.2 6.7 10.5 6.7 8.6 3.85 8.2 3.85 5.2 3.85 2.908 5.708 1.05 8 1.05 10.292 1.05 12.15 2.908 12.15 5.2 12.15 8.2 9.3 8.6 9.3 10.5 9.3 12.2 9.6 14.5 10.8 14.5 12.88 14.5 11.84 9.5 13.4 9.5 14.42 9.5 14.08 11.4 15.1 11.4';
  const GRANDE =
    'M1.6 22.6C3.76 22.6 3.04 19 5.2 19 8.44 19 6.28 28.9 10.6 28.9 13.1 28.9 13.4 24.8 13.4 21 13.4 17.1 8 16 8 10.4 8 5.982 11.582 2.4 16 2.4 20.418 2.4 24 5.982 24 10.4 24 16 18.6 17.1 18.6 21 18.6 24.8 18.9 28.9 21.4 28.9 25.72 28.9 23.56 19 26.8 19 28.96 19 28.24 22.6 30.4 22.6';
  const petite = $derived(taille < 24);
</script>

<svg
  width={taille}
  height={taille}
  viewBox={petite ? '0 0 16 16' : '0 0 32 32'}
  role="img"
  aria-label={TEXTES_COMPOSANTS.logo}
>
  <path d={petite ? PETITE : GRANDE} stroke-width={petite ? 1.4 : 2} />
  {#if !petite}<circle cx="13" cy="11" r="1.35" /><circle cx="19" cy="11" r="1.35" />{/if}
</svg>

<style>
  svg {
    display: block;
    flex: none;
  }
  path {
    fill: none;
    stroke: var(--blanc);
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  circle {
    fill: var(--blanc);
  }
</style>

<script lang="ts">
  // Une colonne de diodes : le niveau, du vert au rouge (niveaux() des maquettes). Un dessin seul.
  interface Props {
    /** De 0 à 1. */
    niveau: number;
    /** La plus haute place atteinte, d'une diode blanche. */
    crete?: number | undefined;
    hauteur?: number;
    largeur?: number;
  }
  let { niveau, crete, hauteur = 150, largeur = 5 }: Props = $props();

  const n = $derived(Math.max(Math.floor(hauteur / 5), 2));
  const pas = $derived(hauteur / n);
  function teinte(k: number): string {
    const f = k / (n - 1);
    if (crete !== undefined && crete > 0 && Math.abs(f - crete) < 0.5 / n) return 'crete';
    if (niveau <= 0 || f > niveau) return '';
    return f > 0.93 ? 'rouge' : f > 0.8 ? 'citron' : 'vert';
  }
</script>

<svg width={largeur} height={hauteur} viewBox="0 0 {largeur} {hauteur}" aria-hidden="true">
  {#each { length: n }, k (k)}
    <rect class={teinte(k)} x="0" y={hauteur - (k + 1) * pas + 1} width={largeur} height={pas - 2} rx="1" />
  {/each}
</svg>

<style>
  svg {
    display: block;
    flex: none;
  }
  rect {
    fill: var(--releve);
  }
  .vert {
    fill: var(--vert);
  }
  .citron {
    fill: var(--citron);
  }
  .rouge {
    fill: var(--rouge);
  }
  .crete {
    fill: var(--blanc);
  }
</style>

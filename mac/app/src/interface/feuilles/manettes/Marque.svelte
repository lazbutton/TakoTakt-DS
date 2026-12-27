<script lang="ts">
  // Un numéro posé sur un dessin, que la légende reprend (repere() des maquettes), centré sur (x, y).
  let { n, x, y, teinte }: { n: number; x: number; y: number; teinte: string } = $props();
</script>

<span style:left="{x - 11}px" style:top="{y - 11}px" style:--marque="var(--{teinte})">{n}</span>

<style>
  span {
    position: absolute;
    width: 22px;
    height: 22px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: var(--marque);
    color: var(--nuit);
    font-size: 12px;
    font-weight: 800;
    box-shadow: 0 0 0 2.5px var(--nuit);
  }
</style>

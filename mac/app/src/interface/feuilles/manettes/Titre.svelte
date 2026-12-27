<script lang="ts">
  // Le titre d'une page : un grand, une phrase dessous. « grand » : celui du duo, plus gros.
  let { titre, sous, grand = false }: { titre: string; sous: string; grand?: boolean } = $props();
</script>

<div class={['titre', { grand }]}>
  <h2>{titre}</h2>
  <p>{sous}</p>
</div>

<style>
  .titre {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 6px;
  }
  h2 {
    margin: 0;
    font-size: 30px;
    font-weight: 760;
    letter-spacing: -0.02em;
    line-height: 36px;
    color: var(--blanc);
    white-space: nowrap;
  }
  .grand h2 {
    font-size: 34px;
    letter-spacing: -0.025em;
    line-height: 40px;
  }
  p {
    margin: 0;
    font-size: 15px;
    font-weight: 500;
    color: var(--legende);
    white-space: nowrap;
  }
</style>

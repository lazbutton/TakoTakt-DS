<script lang="ts">
  // La place d'un lieu ou d'une feuille qui n'est pas encore là : un mot.
  let { mot }: { mot: string } = $props();
</script>

<div class="vide"><p>{mot}</p></div>

<style>
  .vide {
    flex: 1;
    min-height: 0;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 14px;
    background: var(--facade);
  }
  p {
    margin: 0;
    font-size: 13px;
    font-weight: 500;
    color: var(--legende);
  }
</style>

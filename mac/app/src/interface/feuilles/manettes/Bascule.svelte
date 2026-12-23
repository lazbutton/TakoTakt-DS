<script lang="ts">
  // Un interrupteur : on s'en sert, ou non (bascule() des maquettes).
  let {
    mis,
    basculer,
    etiquette,
    disabled = false,
  }: { mis: boolean; basculer: (mis: boolean) => void; etiquette: string; disabled?: boolean } = $props();
</script>

<button type="button" role="switch" aria-checked={mis} aria-label={etiquette} {disabled} onclick={() => basculer(!mis)}>
  <span></span>
</button>

<style>
  button {
    position: relative;
    flex: none;
    width: 40px;
    height: 24px;
    padding: 0;
    border-radius: 12px;
    background: var(--releve);
    box-shadow: inset 0 0 0 1px var(--creux);
  }
  button[aria-checked='true'] {
    background: var(--vert);
    box-shadow: none;
  }
  button:disabled {
    cursor: default;
    opacity: 0.5;
  }
  span {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--blanc);
  }
  button[aria-checked='true'] span {
    left: 19px;
  }
</style>

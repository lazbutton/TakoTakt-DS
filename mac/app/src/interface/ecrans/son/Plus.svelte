<script lang="ts">
  // Le bouton « ⋯ » d'un écran de module : la façade montre les réglages qui n'y tiennent pas tous.
  interface Props {
    etiquette: string;
    enfonce: boolean;
    basculer: () => void;
  }
  let { etiquette, enfonce, basculer }: Props = $props();
</script>

<button type="button" aria-label={etiquette} aria-pressed={enfonce} onclick={basculer}>⋯</button>

<style>
  button {
    position: absolute;
    right: 6px;
    bottom: 4px;
    width: 26px;
    height: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 7px;
    font-size: 16px;
    font-weight: 700;
    line-height: 1;
    color: var(--legende);
  }
  button:hover,
  button[aria-pressed='true'] {
    background: color-mix(in srgb, var(--piste) 30%, var(--ecran));
    color: var(--blanc);
  }
</style>

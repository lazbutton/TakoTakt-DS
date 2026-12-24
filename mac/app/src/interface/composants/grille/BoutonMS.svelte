<script lang="ts">
  // Couper une piste (M), l'écouter seule (S) : les deux petits boutons d'une place et d'une tranche (bouton_ms()
  // d'outils/maquettes_compo.py). Allumé, M est rouge et S citron. Sa lettre et son nom viennent de textes/.
  interface Props {
    sorte: 'couper' | 'seule';
    lettre: string;
    etiquette: string;
    actif: boolean;
    disabled?: boolean;
    onclick?: (e: MouseEvent) => void;
  }
  let { sorte, lettre, etiquette, actif, disabled = false, onclick }: Props = $props();
</script>

<button type="button" class={[sorte, { actif }]} aria-label={etiquette} aria-pressed={actif} {disabled} {onclick}>
  {lettre}
</button>

<style>
  button {
    width: 23px;
    height: 20px;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--bord);
    font-size: 11px;
    font-weight: 780;
    color: var(--legende);
  }
  button:hover:not(:disabled):not(.actif) {
    color: var(--texte);
  }
  button:disabled {
    color: var(--eteint);
    cursor: default;
  }
  .actif {
    box-shadow: none;
    color: var(--encre);
  }
  .couper.actif {
    background: var(--rouge);
  }
  .seule.actif {
    background: var(--citron);
  }
</style>

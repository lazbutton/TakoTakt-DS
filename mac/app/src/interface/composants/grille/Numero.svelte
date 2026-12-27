<script lang="ts">
  // Le numéro d'une piste : sa place, de 1 à 8, sur un carré de sa teinte (place() et tranche_large()
  // d'outils/maquettes_compo.py). Éteint quand on ne l'entend pas : coupée, ou une autre s'écoute seule.
  interface Props {
    n: number;
    /** Le côté du carré : 18 dans une place, 20 dans une tranche. */
    taille?: number;
    eteint?: boolean;
  }
  let { n, taille = 18, eteint = false }: Props = $props();
</script>

<span
  class={{ numero: true, eteint }}
  style:width="{taille}px"
  style:height="{taille}px"
  style:font-size="{taille - 7}px"
>
  {n}
</span>

<style>
  .numero {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    border-radius: 6px;
    background: var(--piste);
    font-weight: 800;
    color: var(--encre);
  }
  .eteint {
    background: var(--eteint);
  }
</style>

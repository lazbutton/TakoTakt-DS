<script lang="ts">
  // Une rangée de diodes fixes : les voix prises, à la teinte de leur piste. Pour un niveau qui bouge :
  // Niveau.
  interface Props {
    nombre: number;
    /** La teinte de chaque diode allumée, depuis la première. */
    teintes: readonly string[];
    largeur?: number;
    hauteur?: number;
    ecart?: number;
    eteinte?: 'releve' | 'creux';
    etiquette?: string | undefined;
  }
  let { nombre, teintes, largeur = 5, hauteur = 6, ecart = 2, eteinte = 'releve', etiquette }: Props = $props();
</script>

<span
  class="diodes"
  role={etiquette === undefined ? undefined : 'img'}
  aria-label={etiquette}
  aria-hidden={etiquette === undefined ? 'true' : undefined}
  style:gap="{ecart}px"
>
  {#each { length: nombre }, i (i)}
    <span style:width="{largeur}px" style:height="{hauteur}px" style:background="var(--{teintes[i] ?? eteinte})"></span>
  {/each}
</span>

<style>
  .diodes {
    display: flex;
  }
  .diodes span {
    border-radius: 1.5px;
  }
</style>

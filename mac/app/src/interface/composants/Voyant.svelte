<script lang="ts">
  // Le voyant : plein à la teinte de la piste (ou à la sienne), un anneau quand c'est éteint.
  import { enTeinte } from './teintes';

  interface Props {
    allume?: boolean;
    taille?: number;
    teinte?: string | undefined;
  }
  let { allume = true, taille = 8, teinte }: Props = $props();
</script>

<span class={{ allume }} style={enTeinte(teinte)} style:width="{taille}px" style:height="{taille}px"></span>

<style>
  span {
    display: block;
    flex: none;
    box-sizing: border-box;
    border-radius: 50%;
    border: 1.5px solid var(--eteint);
  }
  .allume {
    border: 0;
    background: var(--piste);
  }
</style>

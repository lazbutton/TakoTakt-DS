<script lang="ts">
  // Une carte de « New song » : un style, ou « Empty » (large). Un clic crée le morceau.
  import { enTeinte } from '../../composants/grille';

  interface Props {
    id: string;
    nom: string;
    quoi: string;
    tempo: string;
    teinte: string;
    large?: boolean;
    onclick: () => void;
  }
  let { id, nom, quoi, tempo, teinte, large = false, onclick }: Props = $props();
</script>

<button type="button" class={{ large }} data-depart={id} style={enTeinte(teinte)} {onclick}>
  <span class="ligne"><span class="nom">{nom}</span><span class="tempo">{tempo}</span></span>
  <span class="quoi">{quoi}</span>
</button>

<style>
  button {
    min-width: 0;
    height: 80px;
    box-sizing: border-box;
    padding: 0 18px;
    border-radius: 16px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 4px;
    text-align: left;
    white-space: nowrap;
    background: var(--piste);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--blanc) 16%, var(--piste));
    color: var(--encre);
  }
  button:hover {
    background: color-mix(in srgb, var(--blanc) 10%, var(--piste));
  }
  .large {
    grid-column: 1 / -1;
    height: 56px;
    background: var(--panneau);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--blanc) 16%, var(--panneau));
    color: var(--blanc);
  }
  .large:hover {
    background: var(--releve);
  }
  .ligne {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }
  .nom {
    font-size: 18px;
    font-weight: 720;
    letter-spacing: -0.01em;
  }
  .tempo {
    font-size: 12px;
    font-weight: 640;
  }
  .quoi {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    font-weight: 500;
  }
  .large .quoi,
  .large .tempo {
    color: var(--legende);
  }
</style>

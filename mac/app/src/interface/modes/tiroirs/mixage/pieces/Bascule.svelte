<script lang="ts">
  // Une bascule habillée en molette (le limiteur et le coupe-continu du général, sur la planche) : toute la couronne
  // allumée, ou aucune ; un clic l'inverse, en une annulation.
  import type { IdReglage } from '../../../../../gen/registre';
  import { Couronne } from '../../../../composants/grille';

  interface Props {
    id: IdReglage;
    allume: boolean;
    basculer: () => void;
    nom: string;
    etiquette: string;
    texte: string;
    dit: string;
  }
  let { id, allume, basculer, nom, etiquette, texte, dit }: Props = $props();
</script>

<button
  type="button"
  role="switch"
  aria-checked={allume}
  aria-label={etiquette}
  data-reglage={id}
  title={dit}
  onclick={basculer}
>
  <Couronne place={allume ? 1 : 0} taille={36} eteinte={!allume} />
  <span class="nom">{nom}</span>
  <span class="valeur">{texte}</span>
</button>

<style>
  button {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1px;
    border-radius: 8px;
  }
  .nom,
  .valeur {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 10.5px;
  }
  .nom {
    line-height: 13px;
    font-weight: 600;
    color: var(--second);
  }
  .valeur {
    line-height: 12px;
    font-weight: 550;
    color: var(--legende);
  }
</style>

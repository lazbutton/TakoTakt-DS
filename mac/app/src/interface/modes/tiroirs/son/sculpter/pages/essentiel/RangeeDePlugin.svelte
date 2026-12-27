<script lang="ts">
  // Un plugin dans la rangée d'effets de L'essentiel (S223), à la place de ses huit réglages : les siens sont dans sa
  // fenêtre. Son nom, son éditeur, « Open », et son mélange, qui est à l'emplacement et se mène comme celui d'un autre effet.
  import type { Effet, PluginPose } from '../../../../../../../modele';
  import { nouveauGeste, Voyant } from '../../../../../../composants/grille';
  import { atelier } from '../../../../../../etat/atelier.svelte';
  import { SCULPTER } from '../../../../../../textes/sculpter';
  import EtatDePlugin from '../../../../mixage/EtatDePlugin.svelte';
  import Reglage from '../../Reglage.svelte';
  import { couper, estAllume } from '../effets/chaine';

  interface Props {
    tranche: number;
    rang: number;
    effet: Effet;
    plugin: PluginPose;
  }
  let { tranche, rang, effet, plugin }: Props = $props();

  const nom = $derived(atelier.plugins.nomDe(tranche, rang, effet) ?? plugin.nom);
  const allume = $derived(estAllume(effet));
</script>

<div class="rangee" role="group" aria-label={nom}>
  <div class="tete">
    <span class="titre">
      <button
        type="button"
        class="voyant"
        aria-label={SCULPTER.rangee.allumer(nom)}
        aria-pressed={allume}
        onclick={() => atelier.faire(couper(tranche, rang, effet), nouveauGeste())}
      >
        <Voyant {allume} taille={9} />
      </button>
      <span class="nom" title={nom}>{nom}</span>
    </span>
    <span class="note">{plugin.editeur}</span>
  </div>
  <div class="milieu"><EtatDePlugin {tranche} {rang} {plugin} /></div>
  <div class="dose">
    {#key `${tranche} ${rang}`}<Reglage id="plugin.melange" {rang} rangee={nom} />{/key}
  </div>
</div>

<style>
  .rangee {
    flex: none;
    display: flex;
    align-items: center;
    gap: 16px;
    padding-inline: 12px;
  }
  .tete {
    flex: 0 1 260px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .titre {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
  }
  .nom,
  .note {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .nom {
    font-size: 14px;
    font-weight: 700;
    color: var(--blanc);
  }
  .note {
    font-size: 11px;
    line-height: 14px;
    font-weight: 500;
    color: var(--legende);
  }
  /* Le voyant est petit, sa cible non. */
  .voyant {
    flex: none;
    margin: -8px;
    padding: 8px;
    border-radius: 9px;
  }
  .voyant:hover {
    background: var(--releve);
  }
  .milieu {
    flex: 1;
    min-width: 0;
  }
  .dose {
    --large: 152px;
    flex: none;
    display: flex;
    width: 152px;
  }
</style>

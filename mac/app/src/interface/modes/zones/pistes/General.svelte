<script lang="ts">
  // Le général, au bout des places (place_general() des maquettes) : son fader, ses deux voies, sa plus haute crête
  // depuis que la lecture est partie. Le neuvième fader de l'APC le tient, quelle que soit la banque.
  import { ecrire, reglage } from '../../../../gen/registre';
  import { enTeinte, FaderDePlace } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { SILENCE } from '../../../etat/niveaux.svelte';
  import { COMPO_PISTES as T } from '../../../textes/compo-pistes';
  import { bande, PLACES } from './bande.svelte';
  import type { Disposition } from './geometrie';
  import Niveau from './Niveau.svelte';

  let { d }: { d: Disposition } = $props();
  const GENERAL = 7;
  const VOLUME = reglage('tranche.volume');

  const fader = $derived(bande.general());
  const crete = $derived(atelier.niveaux.crete);
  const dite = $derived(crete <= SILENCE ? '' : T.crete(ecrire(VOLUME, crete).texte));
  const hauteur = $derived(d.hauteur - 20);
</script>

<div class="general" style={enTeinte('ivoire')} style:height="{d.hauteur}px" data-place="general">
  <div class="gauche">
    <div class="tete"><b>{T.general}</b><span class="crete">{dite}</span></div>
    <span class="valeur">{fader.texte}</span>
  </div>
  <div class="fader">
    <FaderDePlace
      id={fader.adresse.id}
      valeur={fader.valeur}
      etiquette={fader.etiquette}
      {hauteur}
      tenu={bande.tenus.includes(PLACES)}
      changer={(v, geste) => atelier.regler(fader.adresse, v, geste)}
    />
    <Niveau tranche={GENERAL} {hauteur} deux />
  </div>
</div>

<style>
  .general {
    flex: 1;
    min-width: 0;
    box-sizing: border-box;
    padding: 10px 8px 10px 10px;
    display: flex;
    gap: 6px;
    border-radius: 12px;
    background: var(--panneau);
  }
  .gauche {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .tete {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  b {
    font-size: 13px;
    font-weight: 650;
    color: var(--texte);
  }
  .crete,
  .valeur {
    font-size: 10.5px;
    font-weight: 500;
    color: var(--legende);
    white-space: nowrap;
  }
  .valeur {
    font-weight: 600;
  }
  .fader {
    flex: none;
    display: flex;
    gap: 4px;
  }
</style>

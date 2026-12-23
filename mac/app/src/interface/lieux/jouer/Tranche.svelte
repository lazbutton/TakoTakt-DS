<script lang="ts">
  // Sous une colonne (tranche_bas() des maquettes) : couper, écouter seule, puis son long fader et son niveau. Ce que
  // règle le fader dépend de la banque : le volume, le pano, l'envoi à l'écho ou à la réverbe de la colonne ; ou une
  // des huit macros de la piste choisie, à sa teinte.
  import { ecrire, FINE, reglage, TRANCHES } from '../../../gen/registre';
  import { Bouton, enTeinte } from '../../composants/grille';
  import { atelier } from '../../etat/atelier.svelte';
  import { live } from '../../etat/live.svelte';
  import { JOUER } from '../../textes/jouer';
  import { adresseDeFader, estCoupee, sEntend, type Colonne } from './colonnes';
  import Diodes from './Diodes.svelte';
  import { couper, estIsolee, isoler } from './gestes';
  import LongFader from './LongFader.svelte';

  interface Props {
    colonne: Colonne;
    /** De 0 à 1 (mesures.svelte.ts). */
    niveau: number;
    largeur?: number;
    /** Celle du fader. */
    hauteur?: number;
  }
  let { colonne: c, niveau, largeur = 100, hauteur = 168 }: Props = $props();

  const T = JOUER.faders;
  const macros = $derived(live.banque === 'macros');
  const adresse = $derived(adresseDeFader(c.rang, live.banque, atelier.piste));
  const r = $derived(reglage(adresse.id));
  const valeur = $derived(atelier.valeur(adresse));
  const teinte = $derived(macros ? (TRANCHES[atelier.piste]?.teinte ?? c.teinte) : c.teinte);
  const pano = $derived(live.banque === 'panos');

  const coupee = $derived(estCoupee(atelier.projet, c));
  const seule = $derived(estIsolee(c));
  const entendue = $derived(sEntend(c, atelier.entendues, atelier.futsEntendus));

  const ecrit = $derived(ecrire(r, valeur));
  const texte = $derived(pano && valeur === 0 ? T.centre : ecrit.texte);
  const nomDeLaMacro = $derived(
    macros ? atelier.projet.pistes[atelier.piste]?.son.macros[c.rang]?.nom || `${r.nom} ${c.rang + 1}` : '',
  );
  const etiquette = $derived(macros ? nomDeLaMacro : `${r.nomLong}, ${c.nom}`);
</script>

<div class="tranche" data-colonne={c.rang} style={enTeinte(teinte)} style:width="{largeur}px">
  <div class="boutons">
    <Bouton
      icone={coupee ? 'coupe' : 'son'}
      hauteur={28}
      teinte="rouge"
      colore={coupee}
      enfonce={coupee}
      etiquette={T.couper(c.nom)}
      onclick={() => couper(c)}
    />
    <Bouton
      icone="casque"
      hauteur={28}
      teinte="citron"
      colore={seule}
      enfonce={seule}
      etiquette={T.isoler(c.nom)}
      onclick={() => isoler(c)}
    />
  </div>
  <div class="fader" style:height="{hauteur + 4}px">
    <LongFader
      id={adresse.id}
      {valeur}
      {etiquette}
      {hauteur}
      centre={pano}
      eteint={!macros && !entendue}
      changer={(v, geste) => atelier.regler(adresse, v, geste)}
    />
    <!-- Une macro n'a pas de niveau : celui de la colonne, à côté d'elle, tromperait. -->
    <span class={{ cache: macros }}><Diodes {niveau} hauteur={hauteur - 18} /></span>
  </div>
  <div class={['valeur', { eteinte: !macros && !entendue }]} title={macros ? nomDeLaMacro : undefined}>
    <span class="nombre">{texte}</span>
    {#if macros}<span class="macro">{nomDeLaMacro}</span>
    {:else if ecrit.unite !== ''}<span class="unite">{FINE}{ecrit.unite}</span>{/if}
  </div>
</div>

<style>
  .tranche {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .boutons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .boutons > :global(button) {
    padding: 0 !important;
  }
  .fader {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }
  .cache {
    visibility: hidden;
  }
  .valeur {
    display: flex;
    justify-content: center;
    white-space: nowrap;
  }
  .nombre {
    font-size: 13px;
    font-weight: 650;
  }
  .eteinte .nombre {
    color: var(--discret);
  }
  .unite,
  .macro {
    align-self: flex-end;
    margin-bottom: 1px;
    white-space: pre;
    font-size: 10px;
    font-weight: 550;
    color: var(--legende);
  }
  .macro {
    min-width: 0;
    margin-left: 5px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>

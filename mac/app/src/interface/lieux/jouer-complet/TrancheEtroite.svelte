<script lang="ts">
  // Sous une colonne, en étroit (jouer_complet() des maquettes) : couper et écouter seule en deux icônes, un fader de 30
  // de large et ses diodes, la valeur. Recopiée de lieux/jouer/Tranche.svelte, qui ne peut pas servir ici : elle prend
  // le réglage d'un fader de l'APC (adresseDeFader), qui n'a que huit colonnes et mène au général à partir de la
  // neuvième. Celle-ci prend le réglage de la colonne (adresseDeColonne), jusqu'à la treizième.
  import { ecrire, FINE, reglage, TRANCHES } from '../../../gen/registre';
  import { adresseDeColonne, adresseDeMacro } from '../../../modele/manettes/vues';
  import { Icone } from '../../composants/grille';
  import { atelier } from '../../etat/atelier.svelte';
  import { live } from '../../etat/live.svelte';
  import { JOUER } from '../../textes/jouer';
  import type { Colonne } from '../jouer/colonnes';
  import Diodes from '../jouer/Diodes.svelte';
  import { couper, estEntendue, estIsolee, isoler } from '../jouer/gestes';
  import LongFader from '../jouer/LongFader.svelte';
  import { TEINTES_EN_PLUS } from './teintes';

  interface Props {
    colonne: Colonne;
    /** De 0 à 1 (lieux/jouer/mesures.svelte.ts). */
    niveau: number;
    largeur?: number;
    /** Celle du fader. */
    hauteur?: number;
  }
  let { colonne: c, niveau, largeur = 62, hauteur = 150 }: Props = $props();

  const T = JOUER.faders;
  const QUOI = { volumes: 'volume', panos: 'pano', echo: 'echo', reverbe: 'reverbe' } as const;
  const macros = $derived(live.banque === 'macros');
  /** Une piste n'a que huit macros : les cinq dernières colonnes n'en ont pas. */
  const vide = $derived(live.banque === 'macros' && c.rang >= 8);
  const adresse = $derived(
    live.banque === 'macros' ? adresseDeMacro(atelier.piste, c.rang % 8) : adresseDeColonne(QUOI[live.banque], c.rang),
  );
  const r = $derived(reglage(adresse.id));
  const valeur = $derived(atelier.valeur(adresse));
  const pano = $derived(live.banque === 'panos');

  const coupee = $derived(estCoupee());
  const seule = $derived(estIsolee(c));
  const entendue = $derived(estEntendue(c));
  function estCoupee(): boolean {
    return atelier.valeur(adresseDeColonne('muet', c.rang)) !== 0;
  }

  const ecrit = $derived(ecrire(r, valeur));
  /** Les dB ne s'écrivent pas, faute de place (la planche non plus) ; le reste garde son unité. */
  const texte = $derived(
    pano && valeur === 0
      ? T.centre
      : ecrit.unite === '' || ecrit.unite === 'dB'
        ? ecrit.texte
        : `${ecrit.texte}${FINE}${ecrit.unite}`,
  );
  const nomDeLaMacro = $derived(
    macros ? atelier.projet.pistes[atelier.piste]?.son.macros[c.rang]?.nom || `${r.nom} ${c.rang + 1}` : '',
  );
  const etiquette = $derived(macros ? nomDeLaMacro : `${r.nomLong}, ${c.nom}`);
  const teinte = $derived(macros ? (TRANCHES[atelier.piste]?.teinte ?? c.teinte) : c.teinte);
  const enPlus = $derived(macros ? undefined : TEINTES_EN_PLUS[c.rang]);
</script>

<div class="tranche" data-colonne={c.rang} style:--piste={enPlus ?? `var(--${teinte})`} style:width="{largeur}px">
  <div class="boutons">
    <button
      type="button"
      class={['bouton', { coupee }]}
      aria-label={T.couper(c.nom)}
      aria-pressed={coupee}
      onclick={() => couper(c)}
    >
      <Icone nom={coupee ? 'coupe' : 'son'} taille={13} />
    </button>
    <button
      type="button"
      class={['bouton', { seule }]}
      aria-label={T.isoler(c.nom)}
      aria-pressed={seule}
      onclick={() => isoler(c)}
    >
      <Icone nom="casque" taille={13} />
    </button>
  </div>
  <div class={['fader', { vide }]} style:height="{hauteur}px">
    {#if !vide}
      <LongFader
        id={adresse.id}
        {valeur}
        {etiquette}
        {hauteur}
        largeur={30}
        centre={pano}
        eteint={!macros && !entendue}
        changer={(v, geste) => atelier.regler(adresse, v, geste)}
      />
      <!-- Une macro n'a pas de niveau : celui de la colonne, à côté d'elle, tromperait. -->
      <span class={{ cache: macros }}><Diodes {niveau} hauteur={hauteur - 16} largeur={4} /></span>
    {/if}
  </div>
  <div class={['valeur', { eteinte: !macros && !entendue }]}>{vide ? '' : texte}</div>
  {#if macros}
    <div class="macro" title={nomDeLaMacro}>{vide ? '' : nomDeLaMacro}</div>
  {/if}
</div>

<style>
  .tranche {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .boutons {
    display: flex;
    justify-content: center;
    gap: 3px;
  }
  .bouton {
    width: 22px;
    height: 22px;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 8px;
    color: var(--second);
  }
  .bouton:hover {
    background: var(--releve);
  }
  .coupee {
    color: var(--rouge);
  }
  .seule {
    background: var(--releve);
    color: var(--citron);
  }
  .fader {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
  }
  .cache {
    visibility: hidden;
  }
  .valeur,
  .macro {
    height: 14px;
    overflow: hidden;
    text-align: center;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 11.5px;
    font-weight: 650;
  }
  .eteinte {
    color: var(--discret);
  }
  .macro {
    height: 12px;
    font-size: 9.5px;
    font-weight: 500;
    color: var(--legende);
  }
</style>

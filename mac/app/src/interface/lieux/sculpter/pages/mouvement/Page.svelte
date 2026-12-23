<script lang="ts">
  // Mouvement (grille/SculpterMouvement) : trois rangées de LFO et d'enveloppe, la table des fils à droite. La planche
  // dessine trois LFO et une enveloppe ; le moteur en a quatre et un suiveur : la troisième rangée montre le LFO 3 ou 4,
  // la quatrième l'enveloppe Mod, celle du filtre, celle du volume ou le suiveur, au choix sur leur écran. La batterie
  // n'a que le suiveur.
  import type { Json } from '../../../../../modele';
  import { BATTERIE } from '../../../../../modele';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { Garde } from '../../../../etat/garder';
  import { MOUVEMENT as T } from '../../../../textes/sculpter-mouvement';
  import Corps from '../../Corps.svelte';
  import Fils from './Fils.svelte';
  import { MONTREES, type Montree } from './mouvement';
  import RangeeEnveloppe from './RangeeEnveloppe.svelte';
  import RangeeLfo from './RangeeLfo.svelte';

  /** Le LFO de la troisième rangée. */
  const troisieme = new Garde('sculpter.lfo', 3, (v: Json): v is number => v === 3 || v === 4);
  const enveloppe = new Garde('sculpter.enveloppe', 'env_mod', (v: Json): v is Montree =>
    MONTREES.includes(v as Montree),
  );

  const batterie = $derived(atelier.piste === BATTERIE);

  /** Un fil choisi dans la table fait voir ce qui le mène. */
  function montrer(source: string): void {
    if (source === 'lfo3' || source === 'lfo4') troisieme.v = Number(source.slice(3));
    else if (MONTREES.includes(source as Montree)) enveloppe.v = source as Montree;
  }
</script>

<Corps etiquette={T.nom}>
  {#if batterie}
    <RangeeEnveloppe montree="suiveur" />
    <p>{T.batterie}</p>
  {:else}
    <RangeeLfo numero={1} />
    <RangeeLfo numero={2} />
    <RangeeLfo numero={troisieme.v} choisirNumero={(n) => (troisieme.v = n)} />
    <RangeeEnveloppe montree={enveloppe.v} choisir={(m) => (enveloppe.v = m)} />
  {/if}
</Corps>
<Fils {montrer} />

<style>
  p {
    margin: 0;
    padding: 4px 12px;
    font-size: 12px;
    color: var(--discret);
  }
  /* La petite fenêtre : huit cellules de front, leurs valeurs restent entières. */
  @media (max-width: 1300px) {
    :global(.sculpter[data-page='mouvement'] .rangee .corps) {
      padding-inline: 5px;
    }
    :global(.sculpter[data-page='mouvement'] .rangee .valeur) {
      font-size: 13px;
    }
  }
</style>

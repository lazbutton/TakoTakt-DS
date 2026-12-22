<script lang="ts">
  // L'écran Mixage (mac/maquettes/Mixage.png) : le morceau en une vue, puis une tranche par piste, les deux
  // retours et le général. En haut, le côté de tout le morceau et « Exporter les pistes ».
  import { untrack } from 'svelte';

  import { NOMBRES, TRANCHES } from '../../../gen/registre';
  import { Bouton, Choix, nouveauGeste } from '../../composants';
  import EntetePage from '../../cadre/EntetePage.svelte';
  import { atelier } from '../../etat/atelier.svelte';
  import { MIXAGE } from '../../textes/mixage';
  import { exporterLesPistes } from './exporter';
  import Morceau from './Morceau.svelte';
  import Tranche from './Tranche.svelte';

  /** La hauteur de l'écran à 1440 × 900, celle de la maquette, et les siennes : le curseur, la chaîne d'effets. */
  const HAUT = 836;
  const FADER = 212;
  const CHAINE = 162;
  /** En dessous (la plus petite fenêtre en laisse 696), le morceau, les écrans et les curseurs se tassent. */
  const BASSE = 780;

  let hauteur = $state(0);
  const tasse = $derived(hauteur > 0 && hauteur < BASSE);
  // Une fenêtre plus haute donne la moitié de ce qu'elle a en plus au curseur, le reste à la chaîne.
  const plus = $derived(Math.max(0, hauteur - HAUT));
  const fader = $derived(tasse ? 170 : Math.round(Math.min(FADER + plus / 2, 380)));
  const chaine = $derived(CHAINE + plus - (tasse ? 0 : fader - FADER));

  const PISTES = TRANCHES.slice(0, NOMBRES.pistes).map((_, t) => t);
  /** 0 : tout est du côté DS ; 1 : tout est à l'Atelier ; −1 : les deux. */
  const cote = $derived.by(() => {
    const cotes = PISTES.map((t) => atelier.valeur({ tranche: t, rang: 0, id: 'piste.cote' }));
    return cotes.every((c) => c === cotes[0]) ? (cotes[0] ?? -1) : -1;
  });
  function choisirLeCote(c: number): void {
    const geste = nouveauGeste();
    for (const t of PISTES) atelier.regler({ tranche: t, rang: 0, id: 'piste.cote' }, c, geste);
  }

  // Les spectres ne sont mesurés que pour qui les regarde : on les demande en arrivant, et on les rend en
  // partant. Un moteur neuf est un moteur qui ne sait rien : on les lui redemande.
  $effect(() => {
    if (!atelier.magasin.pret) return;
    const demander = (spectres: 0 | 1): void =>
      untrack(() => void atelier.magasin.envoyer({ type: 'ecoute', sondes: 255, spectres }));
    demander(1);
    return () => demander(0);
  });
</script>

<div class="mixage" bind:clientHeight={hauteur} style:--chaine="{chaine}px">
  <EntetePage titre={MIXAGE.titre}>
    <Choix forme="pastilles" noms={MIXAGE.cotes} choisi={cote} choisir={choisirLeCote} etiquette={MIXAGE.cote} />
    <Bouton
      icone="sortir"
      hauteur={34}
      disabled={!atelier.magasin.pret || atelier.exporte}
      onclick={() => void exporterLesPistes()}
    >
      {MIXAGE.exporter}
    </Bouton>
  </EntetePage>

  <Morceau hauteur={tasse ? 80 : 104} />

  <div class="tranches">
    {#each TRANCHES as t (t.n)}
      <Tranche tranche={t.n} {tasse} {fader} />
    {/each}
  </div>
</div>

<style>
  .mixage {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .tranches {
    flex: 1;
    min-height: 0;
    margin-top: 10px;
    display: flex;
    gap: 10px;
  }
  @media (max-width: 1320px) {
    .tranches {
      gap: 6px;
    }
  }
</style>

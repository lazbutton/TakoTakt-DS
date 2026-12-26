<script lang="ts">
  // Les huit molettes du fût choisi, ou de la seule frappe qu'on tient : celles qu'elle verrouille sont en citron. Elles
  // disent la valeur qui en résulte (modele/futs/huit.ts) ; un double-clic, Suppr ou Option-clic rendent celle du son.
  import { FINE, reglage, versNorme, deNorme } from '../../../../gen/registre';
  import {
    auMilieu,
    HUIT_D_UN_KIT,
    HUIT_DU_FUT,
    placeDesHuit,
    sansEffet,
    valeurDesHuit,
    valeurParmi,
    type RangDesHuit,
  } from '../../../../modele';
  import { enTeinte, Etiquette, Molette } from '../../../composants/grille';
  import { lieux } from '../../../etat/lieux.svelte';
  import { FENETRE } from '../../../textes/fenetre';
  import { FUTS_PANNEAU as T } from '../../../textes/futs-panneau';
  import type { Disposition } from './disposition';
  import { panneau, reglageMontre } from './panneau.svelte';

  let { d, largeur }: { d: Disposition; largeur: number } = $props();

  const case_ = $derived(Math.floor(largeur / 4));
  // Celles du MiniLab, quand le panneau est à ce fût : leur cadre, et celle qu'une main tourne se montre tenue.
  const auMinilab = $derived(lieux.manettes.minilab && lieux.manettes.molettesAuFut === true);
  const repere = $derived(auMinilab && lieux.manettes.reperes);
  const tournees = $derived(auMinilab ? (lieux.manettes.molettes ?? []) : []);
  const deLaFrappe = $derived(panneau.tenue !== null);
  const huit = $derived(
    HUIT_D_UN_KIT.map((nom, i) => {
      const rang = i as RangDesHuit;
      const r = panneau.reglages;
      const id = reglageMontre(r, rang);
      const ecart = HUIT_DU_FUT[rang];
      const { texte, unite } = valeurDesHuit(r, rang);
      return {
        nom,
        rang,
        id,
        valeur: id === ecart ? valeurParmi(r, reglage(ecart)) : deNorme(reglage(id), placeDesHuit(r, rang)),
        repos: reglage(ecart).defaut === valeurParmi(r, reglage(ecart)),
        dit: unite === '' ? texte : `${texte}${FINE}${unite}`,
        verrou: Object.hasOwn(panneau.verrous, ecart),
        place: versNorme(reglage(ecart), valeurParmi(r, reglage(ecart))),
        sourde: sansEffet(r, rang) === 'sansBruit',
      };
    }),
  );

  /** Ce qui rend la valeur du son : la molette, elle, rendrait la valeur par défaut du réglage qu'elle montre. */
  function rendre(e: Event, rang: RangDesHuit): void {
    if (e.target instanceof HTMLInputElement) return;
    e.preventDefault();
    e.stopPropagation();
    panneau.rendre(rang);
  }
</script>

<div
  class={['huit', { repere }]}
  role="group"
  aria-label={T.molettes}
  style:grid-template-columns="repeat(4, {case_}px)"
  style:row-gap="{d.rangees}px"
>
  {#each huit as m (m.rang)}
    <div
      class={['une', { verrou: m.verrou }]}
      role="presentation"
      style={m.verrou ? enTeinte('citron') : undefined}
      title={m.sourde ? T.sansBruit : undefined}
      data-huit={m.rang}
      data-aide={deLaFrappe ? 'futs-molette-frappe' : 'futs-molette'}
      ondblclickcapture={(e) => rendre(e, m.rang)}
      onpointerdowncapture={(e) => {
        if (e.altKey) rendre(e, m.rang);
      }}
      onkeydowncapture={(e) => {
        if (!e.metaKey && (e.key === 'Delete' || e.key === 'Backspace')) rendre(e, m.rang);
      }}
    >
      <Molette
        id={m.id}
        nom={m.nom}
        etiquette={deLaFrappe ? T.moletteDeLaFrappe(m.nom) : T.molette(m.nom)}
        numero={m.rang + 1}
        valeur={m.valeur}
        dit={m.dit}
        taille={d.molette}
        largeur={case_}
        centre={auMilieu(m.rang) && m.rang !== 5}
        eteinte={m.sourde}
        tenue={tournees.includes(m.rang)}
        changer={(v, geste) => panneau.tourner(m.rang, v, geste)}
      />
    </div>
  {/each}
  {#if repere}<Etiquette gauche={12}>{FENETRE.dock.molettes}</Etiquette>{/if}
</div>

<style>
  .huit {
    position: relative;
    display: grid;
    flex: none;
    padding-top: 2px;
  }
  .une {
    border-radius: 8px;
  }
  /* Autour, sans rien déplacer. */
  .repere {
    margin: -5px -8px -5px;
    padding: 7px 8px 5px;
    border-radius: 12px;
    box-shadow: inset 0 0 0 1.5px var(--bord);
  }
  .verrou :global(.nom) {
    color: var(--citron);
  }
</style>

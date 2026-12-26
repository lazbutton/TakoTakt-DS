<script lang="ts">
  // Le milieu de la tête d'un kit : ce qui charge et allège le rythme sans rien écrire (S321). Energy, une réglette dont le
  // milieu dit « as written » ; « Write it » paraît dès que ce qu'on entend n'est plus ce qui est écrit. Une scène ou la main
  // y ajoute la sienne : un point citron dit alors où l'énergie est vraiment. Fill, à tenir, et tous les combien il vient
  // seul.
  import { BATTERIE, ecrireLEnergie } from '../../../../../modele';
  import { enTeinte, Segments } from '../../../../composants/grille';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { live } from '../../../../etat/live.svelte';
  import { modes } from '../../../../etat/modes.svelte';
  import { FUTS_ENERGIE as T } from '../../../../textes/futs-energie';
  import { pose } from '../../grille/pose.svelte';
  import Energie from '../Energie.svelte';
  import { jeuMontre } from '../jeu.svelte';
  import { Tenue } from '../tenue.svelte';

  const large = $derived(modes.taille.futs.dedans[0]);
  const serre = $derived(large < 900);
  const tranche = $derived(atelier.piste);
  const adresse = $derived({ tranche, rang: 0, id: 'motif.energie' } as const);
  const laSienne = pose(() => atelier.valeur({ tranche: atelier.piste, rang: 0, id: 'motif.energie' }));
  const sienne = $derived(laSienne.v);
  const energie = $derived(jeuMontre.energie);
  const tousLes = pose(() => atelier.valeur({ tranche: atelier.piste, rang: 0, id: 'motif.relance' }));

  function ecrire(): void {
    const o = ecrireLEnergie(atelier.projet, tranche, { scene: jeuMontre.scene, main: live.energie });
    if (o === null) return;
    atelier.faire(o);
    live.energie = 0;
  }
  const fill = new Tenue({ prendre: () => live.relancer(true), lacher: () => live.relancer(false) });
</script>

<div class="energie" data-aide="futs-energie">
  <span class="nom">{T.nom}</span>
  <Energie
    id="motif.energie"
    valeur={sienne}
    changer={(v, geste) => atelier.regler(adresse, v, geste)}
    largeur={large >= 2000 ? 190 : serre ? 84 : 128}
    etiquette={T.nom}
    entendue={energie}
  />
  <div class="dit" data-energie={energie}>
    {#if sienne !== 0 || energie !== 0}
      <button
        type="button"
        class="ecrire"
        data-aide="futs-ecrire"
        title={energie === sienne ? undefined : T.ailleurs(energie)}
        onclick={ecrire}
      >
        {T.ecrire}
      </button>
    {:else}
      <span>{T.ecrit}</span>
    {/if}
  </div>
</div>
<span class="filet"></span>
<div class="fills" style={enTeinte('citron')}>
  <button
    type="button"
    class={['fill', { tenu: live.fill !== null && tranche === BATTERIE, vient: jeuMontre.fill !== null }]}
    aria-pressed={live.fill !== null && tranche === BATTERIE}
    data-aide="futs-fill"
    disabled={tranche !== BATTERIE}
    title={tranche === BATTERIE ? undefined : T.fillPasIci}
    {...fill.evenements}
  >
    {T.fill}
  </button>
  {#if !serre}<span class="tous">{T.tousLes}</span>{/if}
  <div data-aide="futs-tous-les">
    <Segments
      noms={T.combien}
      choisi={tousLes.v}
      choisir={(i) => atelier.regler({ tranche, rang: 0, id: 'motif.relance' }, i)}
      etiquette={T.tousLesDit}
      hauteur={28}
      corps={11.5}
      largeur={serre ? 116 : undefined}
    />
  </div>
</div>

<style>
  .energie,
  .fills {
    display: flex;
    align-items: center;
    flex: none;
  }
  .energie {
    gap: 13px;
  }
  .fills {
    gap: 6px;
  }
  .nom {
    font-size: 12px;
    font-weight: 620;
    color: var(--second);
  }
  .dit {
    width: 62px;
    display: flex;
    font-size: 11px;
    font-weight: 550;
    white-space: nowrap;
    color: var(--legende);
  }
  .ecrire {
    height: 24px;
    padding: 0 9px;
    display: flex;
    align-items: center;
    border-radius: 7px;
    background: color-mix(in srgb, var(--citron) 24%, var(--panneau));
    color: var(--citron);
    font-weight: 680;
  }
  .ecrire:hover {
    background: color-mix(in srgb, var(--citron) 34%, var(--panneau));
  }
  .filet {
    width: 1px;
    height: 18px;
    flex: none;
    background: var(--filet);
  }
  .fill {
    --fond: color-mix(in srgb, var(--citron) 20%, var(--panneau));
    height: 30px;
    padding: 0 12px;
    display: flex;
    align-items: center;
    border-radius: 8px;
    background: var(--fond);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--citron) 40%, var(--panneau));
    color: color-mix(in srgb, var(--blanc) 30%, var(--citron));
    font-size: 12px;
    font-weight: 700;
    touch-action: none;
  }
  .fill:hover:not(:disabled) {
    --fond: color-mix(in srgb, var(--citron) 30%, var(--panneau));
  }
  .fill:disabled {
    opacity: 0.4;
    cursor: default;
  }
  /* Celui qui finit la mesure en cours, même si l'on en regarde une autre. */
  .fill.vient {
    outline: 1.5px solid var(--citron);
    outline-offset: 1px;
  }
  .fill.tenu {
    --fond: var(--citron);
    color: var(--encre);
  }
  .tous {
    font-size: 11px;
    font-weight: 550;
    color: var(--legende);
  }
</style>

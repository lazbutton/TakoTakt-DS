<script lang="ts">
  // Le fil de la batterie (fil_du_kit() des maquettes) : le kit, puis ses huit fûts, chacun avec sa forme. Un clic sur
  // un fût le choisit et ouvre sa page ; « Le kit » ouvre ses macros, sa tranche, et de là ses effets et ses fils.
  // Le fût choisi est celui de l'ancien écran Batterie (ecrans/batterie/choix.ts), gardé avec le projet.
  import { FUTS, NOMBRES, NOMS_MODELES, reglage } from '../../../gen/registre';
  import { BATTERIE } from '../../../modele';
  import { Carte } from '../../composants/grille';
  import { choix } from '../../ecrans/batterie/choix';
  import { batterieDe, modeleDe } from '../../ecrans/batterie/fut';
  import { atelier } from '../../etat/atelier.svelte';
  import { nomDuSon } from '../../etat/vues';
  import { SCULPTER } from '../../textes/sculpter';
  import Etape from './Etape.svelte';
  import { sculpter } from './etat.svelte';
  import { frappeDe } from './kit';
  import MiniBarres from './MiniBarres.svelte';
  import MiniOnde from './MiniOnde.svelte';
  import { lire } from './reglages';

  const T = SCULPTER.fil;
  const [L, H] = [120, 28];
  const PAS = 3.4;
  const futs = $derived(batterieDe(atelier.projet).futs);
  const macros = $derived(
    Array.from({ length: NOMBRES.macros }, (_, rang) => lire('macro.valeur', rang) / reglage('macro.valeur').max),
  );
  const frappes = $derived(futs.map((f, k) => frappeDe(k, f.reglages, 240, Math.floor((L - 16) / PAS))));
</script>

<Carte marge="8px" role="group" aria-label={T.kit}>
  <div class="fil">
    <Etape
      nom={T.leKit}
      detail={nomDuSon(atelier.projet, BATTERIE)}
      ici={sculpter.page !== 'fut'}
      base={132}
      aller={() => sculpter.aller('essentiel')}
    >
      <MiniBarres largeur={112} hauteurs={macros} />
    </Etape>
    {#each futs as f, k (k)}
      {const nom = $derived(FUTS[k]?.[0] ?? '')}
      {const frappe = $derived(frappes[k])}
      <Etape
        {nom}
        detail={NOMS_MODELES[nom]?.[modeleDe(f.reglages)] ?? ''}
        ici={sculpter.page === 'fut' && choix.fut === k}
        aller={() => {
          choix.fut = k;
          sculpter.aller('fut');
        }}
      >
        {#if frappe?.sorte === 'corps'}
          <MiniOnde points={frappe.points} largeur={L} trait={1.5} />
        {:else if frappe}
          <svg viewBox="0 0 {L} {H}" style:width="{L}px" height={H} preserveAspectRatio="none" aria-hidden="true">
            {#each frappe.barres as a, i (i)}
              <rect x={8 + i * PAS} y={H / 2 - a * (H / 2 - 4)} width="2" height={2 * a * (H / 2 - 4)} rx="1" />
            {/each}
          </svg>
        {/if}
      </Etape>
    {/each}
  </div>
</Carte>

<style>
  .fil {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  svg {
    display: block;
    flex: none;
    max-width: 100%;
  }
  rect {
    fill: currentColor;
  }
</style>

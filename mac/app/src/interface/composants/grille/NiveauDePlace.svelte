<script lang="ts">
  // Le niveau d'une place, en diodes de 4 × 3 : du vert au citron (au-dessus de 80 %) puis au rouge (93 %), comme
  // dans fader_piste() et place_general() d'outils/maquettes_compo.py. Une colonne par voie : une pour une piste,
  // deux pour le général. Un niveau va de 0 à 1 (placeDb de composants/courbes le donne d'un niveau en dB) ; à 0 ou
  // moins, rien ne s'allume.
  //
  // Les diodes allumées sont dessinées une fois ; le niveau ne fait que les découvrir, d'une hauteur calée sur une
  // diode : un relevé du moteur ne change qu'un nombre par colonne.
  interface Props {
    niveaux: readonly number[];
    hauteur?: number;
    /** On ne l'entend pas : tout reste éteint. */
    eteint?: boolean;
  }
  let { niveaux, hauteur = 92, eteint = false }: Props = $props();

  /** Une diode et son écart ; l'écart entre deux colonnes. */
  const [PAS, LARGE, ENTRE] = [4, 4, 2];
  const n = $derived(Math.floor((hauteur - 4) / PAS));
  const diodes = $derived(
    Array.from({ length: n }, (_, i) => {
      const f = i / (n - 1);
      return { y: hauteur - 2 - (i + 1) * PAS + 1, ton: f > 0.93 ? 'rouge' : f > 0.8 ? 'citron' : 'vert' };
    }),
  );
  /** Les diodes allumées d'une colonne : celles dont la place ne dépasse pas le niveau. */
  const allumees = (niveau: number): number =>
    eteint || !(niveau > 0) ? 0 : Math.min(n, Math.floor(Math.min(niveau, 1) * (n - 1) + 1e-9) + 1);
</script>

<div
  class="niveau"
  aria-hidden="true"
  style:width="{niveaux.length * LARGE + (niveaux.length - 1) * ENTRE}px"
  style:height="{hauteur}px"
>
  {#each niveaux as niveau, voie (voie)}
    <div class="voie" style:left="{voie * (LARGE + ENTRE)}px">
      <svg width={LARGE} height={hauteur} viewBox="0 0 {LARGE} {hauteur}">
        {#each diodes as d (d.y)}<rect class="eteinte" x="0" y={d.y} width={LARGE} height="3" rx="1" />{/each}
      </svg>
      <div class="allume" style:height="{allumees(niveau) === 0 ? 0 : 2 + allumees(niveau) * PAS - 1}px">
        <svg width={LARGE} height={hauteur} viewBox="0 0 {LARGE} {hauteur}">
          {#each diodes as d (d.y)}<rect class={d.ton} x="0" y={d.y} width={LARGE} height="3" rx="1" />{/each}
        </svg>
      </div>
    </div>
  {/each}
</div>

<style>
  .niveau {
    position: relative;
    flex: none;
  }
  .voie {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 4px;
  }
  svg {
    display: block;
  }
  /* Ce qui est allumé se découvre par le bas. */
  .allume {
    position: absolute;
    left: 0;
    bottom: 0;
    width: 4px;
    overflow: hidden;
  }
  .allume svg {
    position: absolute;
    left: 0;
    bottom: 0;
  }
  .eteinte {
    fill: var(--releve);
  }
  .vert {
    fill: var(--vert);
  }
  .citron {
    fill: var(--citron);
  }
  .rouge {
    fill: var(--rouge);
  }
</style>

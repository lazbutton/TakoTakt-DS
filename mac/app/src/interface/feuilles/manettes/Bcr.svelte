<script lang="ts">
  // La BCR32 (grille/Bcr) : ce qu'elle fera, sur son dessin. Elle n'a aucun profil : la page le dit, et ne promet rien
  // de plus. Seules les huit molettes du haut montrent quelque chose du morceau : les macros de la piste choisie.
  import { Cap, Voyant } from '../../composants/grille';
  import { MANETTES_PAGES } from '../../textes/manettes-pages';
  import { montreDuBcr } from './bcr';
  import DessinBcr from './DessinBcr.svelte';
  import Legende from './Legende.svelte';
  import Marque from './Marque.svelte';
  import { mesuresBcr } from './mesures';
  import Titre from './Titre.svelte';

  const T = MANETTES_PAGES.bcr;
  const e = 1.22;
  const m = mesuresBcr(e);
  const z = m.zones;

  const montre = $derived(montreDuBcr());
  const points = T.points.map(([titre, texte], k) => ({
    n: k + 1,
    teinte: ['piste', 'rouge', 'citron', 'piste', 'blanc'][k] ?? 'blanc',
    titre,
    texte,
  }));
</script>

<div class="page" style:--piste="var(--{montre.teinte})">
  <Titre titre={T.titre} sous={T.sous} />

  <div class="rangee">
    <div class="gauche">
      <div class="dessin">
        {#each T.rangees as nom, r (nom)}
          <span class={['rang', { second: r > 0 }]} style:top="{m.y0 + r * m.rang}px" style:height="{m.rang}px">
            {nom}
          </span>
        {/each}
        <DessinBcr
          {e}
          teinte={montre.teinte}
          choisie={montre.colonne}
          macros={montre.macros}
          etiquette={MANETTES_PAGES.dessins.bcr}
        >
          <Marque n={1} x={z.haut.x - 8} y={z.haut.y + 8} teinte="piste" />
          <Marque n={2} x={z.bas.x - 8} y={z.bas.y + 10} teinte="rouge" />
          <Marque n={3} x={z.pages.x + z.pages.w + 6} y={z.pages.y + 2} teinte="citron" />
          <Marque n={4} x={z.molettes.x - 6} y={z.molettes.y + 16} teinte="piste" />
          <Marque n={5} x={z.droite.x + z.droite.w + 6} y={z.droite.y + 4} teinte="blanc" />
        </DessinBcr>
      </div>
    </div>

    <div class="droite">
      <span class="cap"><Cap>{T.prevu}</Cap></span>
      <div class="liste"><Legende {points} ecart={14} /></div>
      <div class="pas" data-pas-encore>
        <p class="titre"><Voyant allume={false} teinte="legende" taille={9} />{T.pas}</p>
        <p>{T.pasDit}</p>
      </div>
    </div>
  </div>
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    gap: 22px;
  }
  .rangee {
    display: flex;
    align-items: flex-start;
    gap: 40px;
  }
  .gauche {
    flex: none;
    padding-left: 82px;
  }
  .dessin {
    position: relative;
  }
  .rang {
    position: absolute;
    left: -82px;
    width: 74px;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    font-size: 12px;
    font-weight: 650;
    color: var(--texte);
  }
  .rang.second {
    color: var(--second);
  }
  .droite {
    position: relative;
    display: flex;
    flex: 1 1 0;
    min-width: 0;
    flex-direction: column;
  }
  /* Au-dessus de la légende, sans la déplacer de sa place de la planche. */
  .cap {
    position: absolute;
    top: -22px;
    left: 0;
  }
  .liste {
    width: 340px;
    max-width: 100%;
  }
  .pas {
    display: flex;
    width: 340px;
    max-width: 100%;
    box-sizing: border-box;
    flex-direction: column;
    gap: 6px;
    margin-top: 22px;
    padding: 14px 16px;
    border-radius: 12px;
    background: var(--panneau);
  }
  p {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    font-size: 12.5px;
    font-weight: 500;
    line-height: 17px;
    color: var(--legende);
  }
  p.titre {
    font-size: 13px;
    font-weight: 680;
    color: var(--blanc);
  }
</style>

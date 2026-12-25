<script lang="ts">
  // Le panneau du son, à droite de la grille (panneau2() d'outils/maquettes_compo.py, allégé par S220) : ‹ le son de la
  // piste choisie ›, « Vary » et « Keep », puis ses huit macros, comme le MiniLab les tient ; dessous, le motif, ou le
  // pas tenu qui prend sa place (au-dessus
  // de lui dans une grande fenêtre). Sa largeur et sa hauteur viennent de modes.taille ; disposition.ts choisit à
  // quel point il se resserre. Le mode d'emploi : LISEZMOI.md.
  import { untrack } from 'svelte';

  import { Carte, Cap, Icone } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { GrilleDePiste } from '../grille/lois/grille';
  import { COMPO_SON } from '../../../textes/compo-son';
  import { detail } from './detail.svelte';
  import ToutRegler from './ToutRegler.svelte';
  import { disposer } from './disposition';
  import LeMotif from './LeMotif.svelte';
  import LePas from './LePas.svelte';
  import LeSon from './LeSon.svelte';
  import LesMacros from './LesMacros.svelte';
  import { macros } from './macros.svelte';
  import { pasDuPanneau } from './pas';
  import VoletDesMacros from './VoletDesMacros.svelte';

  const T = COMPO_SON;
  /** Les rangées du motif : un pas, le swing, l'humain, et ce qui est à la sorte de la piste. */
  const RANGEES = { arpege: 5, accords: 4, batterie: 3, basse: 3, melodie: 3 } as const;
  /** Les rangées d'un pas : la force, la durée ou la répétition, la chance ; chaque verrou en ajoute une. */
  const DU_PAS = 3;

  const t = $derived(modes.taille);
  const tranche = $derived(atelier.piste);
  const grille = $derived(
    atelier.projet.pistes[tranche] === undefined ? null : new GrilleDePiste(atelier.projet, tranche),
  );
  const tenu = $derived(grille === null ? null : pasDuPanneau(grille, lieux.pasTenu));
  const disposition = $derived(
    disposer(
      t.zones.son.hauteur,
      t.panneauDuSon,
      t.grand,
      tenu === null ? null : DU_PAS + tenu.verrous.length,
      grille === null ? 0 : RANGEES[grille.genre],
      lieux.manettes.minilab && lieux.manettes.reperes,
    ),
  );
  const d = $derived(disposition.degre);

  // Une macro est à sa piste : en changer ferme le volet. Une feuille, un autre tiroir, Live aussi ; le son en grand, lui,
  // reprend le volet et ce qu'il attend.
  $effect(() => {
    void atelier.piste;
    return () => untrack(() => macros.fermer());
  });
  $effect(() => {
    if (lieux.feuille !== null || (modes.tiroir !== null && modes.tiroir !== 'son')) untrack(() => macros.fermer());
  });
  // Assigner une macro n'est qu'à Expert : quitter Expert ferme le volet, et ce qu'il attendait.
  $effect(() => {
    if (!modes.expert) untrack(() => macros.fermer());
  });
</script>

{#if grille !== null}
  <Carte souple marge="{d.marge}px 16px">
    <div class="panneau" style:gap="{d.ecart}px">
      <div class="entete" style:height="{d.entete}px">
        <Cap>{T.leSon}</Cap>
        <span class="ressort"></span>
        <button type="button" class="sculpter" style:height="{d.entete}px" onclick={() => modes.ouvrirTiroir('son')}>
          <Icone nom="reglages" taille={13} />{T.sculpter}
        </button>
      </div>
      <LeSon degre={d} grande={t.grand} />
      <LesMacros degre={d} largeur={t.panneauDuSon} verrous={tenu?.verrous ?? []} />
      {#if tenu !== null}
        <span class="filet"></span>
        <LePas degre={d} largeur={t.panneauDuSon} genre={grille.genre} {tenu} />
      {/if}
      {#if tenu === null || disposition.lesDeux}
        <span class="filet"></span>
        <LeMotif degre={d} largeur={t.panneauDuSon} genre={grille.genre} />
      {/if}
    </div>
  </Carte>
  {#if detail.ouvert}<ToutRegler />{/if}
  {#if modes.expert && macros.montree !== null && modes.tiroir !== 'son'}<VoletDesMacros />{/if}
{/if}

<style>
  /* La marge rendue à la carte est reprise : le cadre du son et des macros (S111) déborde de 8 px sans être rogné. */
  .panneau {
    padding: 0 8px;
    margin: 0 -8px;
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    overflow: hidden;
  }
  .entete {
    display: flex;
    flex: none;
    align-items: center;
    gap: 8px;
  }
  .ressort {
    flex: 1;
  }
  .sculpter {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 0 8px;
    border-radius: 7px;
    font-size: 11px;
    font-weight: 620;
    color: var(--legende);
  }
  .sculpter:hover {
    background: var(--releve);
    color: var(--texte);
  }
  .filet {
    height: 1px;
    flex: none;
    background: var(--filet);
  }
</style>

<script lang="ts">
  // Le panneau d'un kit, à la place de celui du son (S312 ; panneauDuSon() d'outils/maquettes_batterie/ecrans.js) : deux
  // onglets, le fût choisi et le kit entier. Rien n'y défile : disposition.ts serre ce qu'il faut, la carte prend ce qui
  // reste. Le mode d'emploi : LISEZMOI.md.
  import { untrack } from 'svelte';

  import { Carte, enTeinte, Icone, Segments } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { futs } from '../../../etat/futs.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { FUTS } from '../../../textes/futs';
  import { FUTS_PANNEAU as T } from '../../../textes/futs-panneau';
  import { pieceDesFuts } from '../../trouver';
  import { detail } from '../son/detail.svelte';
  import { macros } from '../son/macros.svelte';
  import ToutRegler from '../son/ToutRegler.svelte';
  import VoletDesMacros from '../son/VoletDesMacros.svelte';
  import { disposer } from './disposition';
  import LeFut from './LeFut.svelte';
  import LeKit from './LeKit.svelte';

  const t = $derived(modes.taille);
  const largeur = $derived(t.panneauDuSon - 32);
  const d = $derived(disposer(t.zones.fut.hauteur, t.grand));
  const surKit = $derived(futs.onglet === 'kit');

  /** La frappe en grand (S320) ; tant qu'elle manque, le son en grand d'aujourd'hui. */
  function laForme(): void {
    if (pieceDesFuts('forme') === undefined) modes.ouvrirTiroir('son');
    else futs.vue = futs.vue === 'forme' ? 'lignes' : 'forme';
  }

  // Assigner une macro : comme au panneau du son (son/Zone.svelte).
  $effect(() => {
    void atelier.piste;
    return () => untrack(() => macros.fermer());
  });
  $effect(() => {
    const ailleurs = lieux.feuille !== null || (modes.tiroir !== null && modes.tiroir !== 'son');
    if (ailleurs || !modes.expert || !surKit) untrack(() => macros.fermer());
  });
</script>

<Carte souple marge="{d.haut}px 16px {d.bas}px">
  <div class="panneau" style:gap="{d.ecart}px" style={surKit ? undefined : enTeinte(futs.teinte(futs.choisi))}>
    <div class="tete">
      <Segments
        etiquette={T.onglets}
        noms={[FUTS.nom(futs.choisi), T.kit]}
        choisi={surKit ? 1 : 0}
        choisir={(i) => (futs.onglet = i === 1 ? 'kit' : 'fut')}
        hauteur={30}
        corps={12}
      />
      <span class="ressort"></span>
      <button
        type="button"
        class={['forme', { ouverte: futs.vue === 'forme' }]}
        title={T.formeDit}
        aria-pressed={futs.vue === 'forme'}
        data-aide="futs-shape"
        onclick={laForme}
      >
        <Icone nom="reglages" taille={13} />{T.forme}
      </button>
    </div>
    {#if surKit}<LeKit {d} {largeur} />{:else}<LeFut {d} {largeur} />{/if}
  </div>
</Carte>
{#if detail.ouvert}<ToutRegler />{/if}
{#if modes.expert && macros.montree !== null && modes.tiroir !== 'son'}<VoletDesMacros />{/if}

<style>
  /* La marge de côté se reprend : le cadre que pose le MiniLab sur les macros déborde de 8 px sans être rogné. */
  .panneau {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    padding: 0 8px;
    margin: 0 -8px;
    overflow: hidden;
  }
  .tete {
    display: flex;
    flex: none;
    align-items: center;
    height: 30px;
  }
  .ressort {
    flex: 1;
  }
  .forme {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 26px;
    padding: 0 9px;
    border-radius: 7px;
    font-size: 11.5px;
    font-weight: 640;
    color: var(--legende);
  }
  .forme:hover {
    background: var(--releve);
    color: var(--texte);
  }
  .ouverte {
    color: var(--blanc);
    background: color-mix(in srgb, var(--piste) 36%, var(--panneau));
  }
</style>

<script lang="ts">
  // La tête d'un kit : le nom de sa piste, celui du kit (qui ouvre les kits), au milieu ce qui charge et allège le rythme
  // (Energie.svelte, S321) ou l'invite d'un motif vide, puis « Ideas » et vider.
  import { futsDAilleurs } from '../../../../../modele';
  import { Bouton, Icone } from '../../../../composants/grille';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { futs } from '../../../../etat/futs.svelte';
  import { lieux } from '../../../../etat/lieux.svelte';
  import { modes } from '../../../../etat/modes.svelte';
  import { nomDuSon } from '../../../../etat/vues';
  import { COMPO_GRILLE } from '../../../../textes/compo-grille';
  import { COMPOSER } from '../../../../textes/composer';
  import { FUTS_LIGNES as T } from '../../../../textes/futs-lignes';
  import { pieceDesFuts } from '../../../trouver';
  import { ecriture } from '../../grille/ecriture.svelte';
  import Invite from '../../grille/Invite.svelte';
  import { pose } from '../../grille/pose.svelte';
  import Milieu from './Milieu.svelte';

  const serre = $derived(modes.taille.futs.dedans[0] < 900);
  /** « Béton + 1 » : un fût vient d'ailleurs. */
  const leKit = pose(() =>
    T.leKit(nomDuSon(atelier.projet, atelier.piste), futsDAilleurs(atelier.projet, atelier.piste).length),
  );
  const kit = $derived(leKit.v);
  const ouverts = $derived(futs.vue === 'kits');
  const sansNote = pose(() => ecriture.sansNote);
  const vide = pose(() => ecriture.vide);

  /** Les kits prennent la place des lignes ; tant que leur pièce manque, la feuille des sons. */
  function lesKits(): void {
    if (pieceDesFuts('kits') === undefined) lieux.ouvrir('sons');
    else futs.vue = ouverts ? 'lignes' : 'kits';
  }
</script>

<div class="tete">
  <span class="icone"><Icone nom="grille" taille={17} epaisseur={1.8} /></span>
  <h2>{atelier.nomDe(atelier.piste)}</h2>
  <button
    type="button"
    class={['kit', { ouverts }]}
    aria-label={ouverts ? T.revenir : T.kit(kit)}
    aria-expanded={ouverts}
    data-aide="futs-nom-du-kit"
    onclick={lesKits}
  >
    <span>{kit}</span><Icone nom={ouverts ? 'haut' : 'bas'} taille={12} />
  </button>
  <div class="milieu">
    {#if sansNote.v && futs.vue === 'lignes'}<Invite />{:else}<Milieu />{/if}
  </div>
  <div class="outils">
    <Bouton
      icone="de"
      hauteur={30}
      corps={12}
      etiquette={COMPOSER.idees}
      title={COMPOSER.ideesDit}
      onclick={() => ecriture.proposer()}
    >
      {#if !serre}{COMPOSER.idees}{/if}
    </Bouton>
    <Bouton
      icone="corbeille"
      hauteur={30}
      etiquette={COMPO_GRILLE.vider}
      title={COMPO_GRILLE.vider}
      disabled={vide.v}
      onclick={() => ecriture.vider()}
    />
  </div>
</div>

<style>
  .tete {
    height: 36px;
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }
  .icone {
    width: 32px;
    height: 32px;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    background: var(--piste);
    color: var(--encre);
  }
  h2 {
    margin: 0;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 21px;
    font-weight: 730;
    letter-spacing: -0.015em;
    white-space: nowrap;
    color: var(--blanc);
  }
  .kit {
    height: 28px;
    min-width: 0;
    max-width: 220px;
    padding: 0 9px 0 12px;
    display: flex;
    align-items: center;
    gap: 5px;
    border-radius: 28px;
    background: color-mix(in srgb, var(--piste) 26%, var(--panneau));
    color: color-mix(in srgb, var(--blanc) 35%, var(--piste));
    font-size: 12.5px;
    font-weight: 680;
    white-space: nowrap;
  }
  .kit:hover {
    background: color-mix(in srgb, var(--piste) 34%, var(--panneau));
  }
  .kit.ouverts {
    background: color-mix(in srgb, var(--piste) 55%, var(--panneau));
    color: color-mix(in srgb, var(--blanc) 80%, var(--piste));
  }
  .kit span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .milieu {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }
  .outils {
    display: flex;
    flex: none;
    gap: 6px;
  }
</style>

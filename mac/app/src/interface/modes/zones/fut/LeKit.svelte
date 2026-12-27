<script lang="ts">
  // L'onglet « Kit » : ‹ son nom ›, les fûts qui restent quand il change, « Vary » et « Keep », ses huit macros (celles que
  // tient le MiniLab), la colle et l'humain. « Effects » ouvre son son en grand.
  import { ecrireEnLigne, reglage } from '../../../../gen/registre';
  import { coller, colleDuKit, futsDAilleurs } from '../../../../modele';
  import { Bouton, enTeinte, Glissiere } from '../../../composants/grille';
  import { sonotheque } from '../../../ecrans/sonotheque/sonotheque.svelte';
  import { atelier } from '../../../etat/atelier.svelte';
  import { futs } from '../../../etat/futs.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { nomDuSon } from '../../../etat/vues';
  import { FUTS } from '../../../textes/futs';
  import { FUTS_PANNEAU as T } from '../../../textes/futs-panneau';
  import { pieceDesFuts } from '../../trouver';
  import { degres } from '../son/disposition';
  import LesMacros from '../son/LesMacros.svelte';
  import type { Disposition } from './disposition';
  import Epingle from './Epingle.svelte';
  import Nom from './Nom.svelte';
  import Rangee from './Rangee.svelte';

  let { d, largeur }: { d: Disposition; largeur: number } = $props();

  const rail = $derived(largeur - 138);
  const tranche = $derived(atelier.piste);
  const p = $derived(atelier.projet);
  const nom = $derived(T.plus(nomDuSon(p, tranche), futsDAilleurs(p, tranche).length));
  const mots = $derived(sonotheque.deLaPiste(p, tranche)?.son.description ?? T.partiDe);
  const [planche] = $derived(degres(modes.taille.panneauDuSon, modes.taille.grand));
  const repere = $derived(lieux.manettes.minilab && lieux.manettes.reperes && lieux.manettes.molettesAuFut !== true);
  const degre = $derived(
    planche === undefined
      ? undefined
      : { ...planche, molette: d.molette, haut: repere ? 10 : 2, bas: 0, rangees: d.rangees },
  );
  const humain = $derived(atelier.valeur({ tranche, rang: 0, id: 'motif.humain' }));
  const colle = $derived(colleDuKit(p, tranche));

  function serrer(q: number, geste: number): void {
    const o = coller(atelier.projet, tranche, q);
    if (o !== null) atelier.faire(o, geste);
    else if (q > 0) atelier.annoncer(T.pleine);
  }
  function lesKits(): void {
    if (pieceDesFuts('kits') === undefined) lieux.ouvrir('sons');
    else futs.vue = futs.vue === 'kits' ? 'lignes' : 'kits';
  }
</script>

<Nom
  {nom}
  {repere}
  dessous={mots}
  precedent={T.kitPrecedent}
  suivant={T.kitSuivant}
  voisin={(sens) => void sonotheque.voisin(sens)}
  ouvrir={{ etiquette: T.lesKits, ouvert: futs.vue === 'kits', faire: lesKits }}
/>
<div class="epingles" role="group" aria-label={T.epingles}>
  <span class="titre"><Epingle taille={13} />{T.epingles}</span>
  <div class="huit">
    {#each futs.epingles as oui, f (f)}
      <button
        type="button"
        aria-pressed={oui}
        aria-label={T.epingler(FUTS.nom(f))}
        data-aide="futs-epingle"
        data-epingle={f}
        style={enTeinte(futs.teinte(f))}
        style:height="{d.epingle}px"
        onclick={() => futs.epingler(f)}
      >
        {#if oui}<Epingle taille={11} />{/if}{FUTS.nom(f)}
      </button>
    {/each}
  </div>
</div>
<div class="gestes">
  <span>
    <Bouton hauteur={28} corps={12} colore title={T.varyLeKit} data-aide="son-vary" onclick={() => sonotheque.varier()}>
      {T.vary}
    </Bouton>
  </span>
  <span>
    <Bouton hauteur={28} corps={12} title={T.keepLeKit} data-aide="son-keep" onclick={() => sonotheque.garder()}>
      {T.keep}
    </Bouton>
  </span>
  <span>
    <Bouton hauteur={28} corps={12} title={T.effetsDit} onclick={() => modes.ouvrirTiroir('son')}>{T.effets}</Bouton>
  </span>
</div>
{#if degre}<LesMacros {degre} largeur={modes.taille.panneauDuSon} verrous={[]} />{/if}
<span class="filet"></span>
<div class="bas">
  <Rangee
    nom={T.colle}
    hauteur={d.ligne}
    aide="futs-colle"
    valeur={colle === 0 ? T.non : ecrireEnLigne(reglage('grondement.quantite'), colle)}
  >
    <Glissiere id="grondement.quantite" valeur={colle} changer={serrer} largeur={rail} etiquette={T.colle} />
  </Rangee>
  <Rangee nom={T.humain} hauteur={d.ligne} valeur={ecrireEnLigne(reglage('motif.humain'), humain)}>
    <Glissiere
      id="motif.humain"
      valeur={humain}
      changer={(v, geste) => atelier.regler({ tranche, rang: 0, id: 'motif.humain' }, v, geste)}
      largeur={rail}
      etiquette={T.humain}
    />
  </Rangee>
</div>

<style>
  .epingles {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 7px;
    padding: 9px 10px 10px;
    border-radius: 12px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
  }
  .titre {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    font-weight: 600;
    line-height: 14px;
    color: var(--second);
  }
  .huit {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  .huit button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    border-radius: 8px;
    font-size: 11.5px;
    font-weight: 650;
    color: var(--legende);
    background: var(--panneau);
    box-shadow: inset 0 0 0 1px var(--filet);
  }
  .huit button:hover {
    color: var(--texte);
  }
  .huit button[aria-pressed='true'] {
    color: var(--blanc);
    background: color-mix(in srgb, var(--piste) 50%, var(--panneau));
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--piste) 80%, var(--panneau));
  }
  .gestes {
    display: flex;
    flex: none;
    gap: 6px;
  }
  .gestes span {
    display: flex;
    flex: 1 1 0;
  }
  .gestes :global(button) {
    flex: 1;
  }
  .filet {
    flex: none;
    height: 1px;
    background: var(--filet);
  }
  .bas {
    display: flex;
    flex: none;
    flex-direction: column;
  }
</style>

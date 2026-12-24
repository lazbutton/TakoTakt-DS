<script lang="ts">
  // L'en-tête de Sculpter (tete_sculpter() des maquettes) : la piste, son son, le côté qui la joue. Précédent, suivant
  // et Garder sont ceux de la sonothèque (ecrans/sonotheque/), comme au dock ; Varier, Croiser et le nom du son ouvrent
  // la feuille des sons. DS | ATELIER est un réglage de la piste (piste.cote) : il s'annule.
  import { NOMBRES, TRANCHES } from '../../../gen/registre';
  import { BATTERIE } from '../../../modele';
  import { Bouton, enTeinte, nouveauGeste, Segments, Voyant } from '../../composants/grille';
  import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
  import { atelier } from '../../etat/atelier.svelte';
  import { lieux } from '../../etat/lieux.svelte';
  import { nomDuSon } from '../../etat/vues';
  import { CADRE } from '../../textes/cadre';
  import { SCULPTER } from '../../textes/sculpter';

  const T = SCULPTER.tete;
  const pistes = TRANCHES.slice(0, NOMBRES.pistes_ds);
  const tranche = $derived(atelier.piste);
  const ecoute = $derived(sonotheque.ecoute);
  const nom = $derived(ecoute?.nom ?? nomDuSon(atelier.projet, tranche));
  const vides = $derived(tranche === BATTERIE && sonotheque.liste.length === 0);
  const cote = $derived(atelier.valeur({ tranche, rang: 0, id: 'piste.cote' }));

  // Le son d'origine se lit à part, pour dire si on s'en est écarté.
  const origine = $derived(atelier.projet.pistes[tranche]?.son.origine ?? '');
  $effect(() => {
    if (origine !== '') void sonotheque.fichier(origine);
  });
  const modifie = $derived(ecoute === null && sonotheque.modifie(atelier.projet, tranche));

  function ouvrir(pour: 'varier' | 'croiser'): void {
    sonotheque.rendre();
    if (pour === 'varier') sonotheque.encore();
    lieux.ouvrirSons(pour);
  }
</script>

<div class="tete">
  <div class="pistes" role="group" aria-label={T.pistes}>
    {#each pistes as p, i (p.id)}
      <button
        type="button"
        class={{ ici: i === tranche }}
        aria-pressed={i === tranche}
        aria-label={p.nom}
        style={enTeinte(p.teinte)}
        onclick={() => lieux.choisirPiste(i)}
      >
        <Voyant taille={9} />
        <span class="piste">{p.nom}</span>
        {#if i === tranche}<span class="son">{nom}</span>{/if}
      </button>
    {/each}
  </div>
  <span class="ressort"></span>
  <Bouton
    icone="gauche"
    etiquette={CADRE.onglets.precedent}
    disabled={vides}
    onclick={() => void sonotheque.voisin(-1)}
  />
  <button
    type="button"
    class="choisi"
    aria-label={T.son(nom)}
    title={modifie ? `${nom}, ${T.modifie}` : nom}
    onclick={() => lieux.ouvrirSons()}
  >
    {nom}
  </button>
  <Bouton icone="droite" etiquette={CADRE.onglets.suivant} disabled={vides} onclick={() => void sonotheque.voisin(1)} />
  <Bouton icone="de" onclick={() => ouvrir('varier')}>{CADRE.onglets.varier}</Bouton>
  <Bouton icone="lien" onclick={() => ouvrir('croiser')}>{T.croiser}</Bouton>
  <Bouton icone="entrer" onclick={() => sonotheque.garder()}>{CADRE.onglets.garder}</Bouton>
  <Segments
    forme="pastilles"
    hauteur={30}
    noms={CADRE.onglets.cotes}
    choisi={cote}
    choisir={(i) => atelier.regler({ tranche, rang: 0, id: 'piste.cote' }, i, nouveauGeste())}
    etiquette={CADRE.onglets.cote}
  />
</div>

<style>
  .tete,
  .pistes {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .tete {
    height: 36px;
    flex: none;
  }
  .pistes {
    min-width: 0;
  }
  .ressort {
    flex: 1;
  }
  .pistes button {
    height: 36px;
    min-width: 0;
    padding: 0 12px 0 10px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 13px;
    font-weight: 560;
    white-space: nowrap;
    color: var(--second);
  }
  .pistes button:hover:not(.ici) {
    background: var(--panneau);
  }
  .pistes .ici {
    background: var(--releve);
    box-shadow: inset 0 1px 0 var(--bord);
    font-weight: 680;
    color: var(--blanc);
  }
  .son {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .choisi {
    width: 150px;
    height: 32px;
    box-sizing: border-box;
    padding: 0 13px;
    border-radius: 9px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: left;
    font-size: 13px;
    font-weight: 620;
    background: var(--releve);
    box-shadow: inset 0 1px 0 var(--bord);
    color: var(--texte);
  }
  .choisi:hover {
    background: var(--survol);
  }
  /* Une fenêtre étroite : le nom du son est déjà dans sa boîte. */
  @media (max-width: 1340px) {
    .pistes .son {
      display: none;
    }
    .choisi {
      width: 124px;
    }
  }
</style>

<script lang="ts">
  // La ligne d'une piste : ses pages, son son, le côté qui la joue (entete() des maquettes). Le choix d'un
  // son, Varier et Garder attendent la sonothèque (S30, S31) ; le côté Atelier, son moteur (S06 à S14).
  import { Bouton, Choix, Icone, Voyant } from '../composants';
  import { atelier, ONGLETS } from '../etat/atelier.svelte';
  import { nomDuSon } from '../etat/vues';
  import { CADRE } from '../textes/cadre';

  const T = CADRE.onglets;
  const noms = ONGLETS.map((o) => T.noms[o]);
  const son = $derived(nomDuSon(atelier.projet, atelier.piste));
  /** Tout joue par la console DS ; l'autre côté se grise. */
  const COTE_DS = 0;
  const COTE_ATELIER = 1;
</script>

<div class="entete">
  <Choix
    forme="pages"
    {noms}
    choisi={ONGLETS.indexOf(atelier.onglet)}
    choisir={(i) => (atelier.onglet = ONGLETS[i] ?? 'son')}
    etiquette={T.nom}
  />
  <span class="vide"></span>
  <span class="son">
    <Bouton icone="gauche" hauteur={34} etiquette={T.precedent} disabled />
    <button type="button" class="nom" aria-label={T.choisir(son)} onclick={() => (atelier.onglet = 'sonotheque')}>
      <Voyant /><span class="texte">{son}</span><Icone nom="bas" taille={14} />
    </button>
    <Bouton icone="droite" hauteur={34} etiquette={T.suivant} disabled />
  </span>
  <Choix
    forme="pastilles"
    noms={T.cotes}
    choisi={COTE_DS}
    choisir={() => undefined}
    grises={[COTE_ATELIER]}
    etiquette={T.cote}
  />
  <Bouton icone="de" hauteur={34} disabled>{T.varier}</Bouton>
  <Bouton icone="garder" hauteur={34} disabled>{T.garder}</Bouton>
</div>

<style>
  .entete {
    height: 56px;
    flex: none;
    display: flex;
    align-items: center;
    gap: 22px;
  }
  .vide {
    flex: 1;
  }
  .son {
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .nom {
    width: 246px;
    min-width: 120px;
    height: 34px;
    box-sizing: border-box;
    padding: 0 12px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    gap: 8px;
    background: var(--releve);
    box-shadow: inset 0 1px 0 var(--bord);
    color: var(--legende);
  }
  .nom:hover {
    background: var(--survol);
  }
  .texte {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: left;
    font-size: 14px;
    font-weight: 620;
    color: var(--texte);
  }
  @media (max-width: 1400px) {
    .entete {
      gap: 14px;
    }
    .nom {
      width: 160px;
    }
  }
</style>

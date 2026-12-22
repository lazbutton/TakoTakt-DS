<script lang="ts">
  // La ligne d'une piste : ses pages, son son, le côté qui la joue (entete() des maquettes). Passer d'un côté à
  // l'autre est un réglage de la piste (piste.cote) : il s'enregistre et s'annule, et ne coupe rien. Le son
  // précédent et suivant, Varier et Garder attendent la sonothèque (S26, S30, S31).
  import { Bouton, Choix, Icone, nouveauGeste, Voyant } from '../composants';
  import { atelier, ONGLETS } from '../etat/atelier.svelte';
  import { choix } from '../ecrans/batterie/choix.svelte';
  import { CADRE } from '../textes/cadre';
  import { nomDansLaBoite } from './boite';

  const T = CADRE.onglets;
  const noms = ONGLETS.map((o) => T.noms[o]);
  const son = $derived(nomDansLaBoite(atelier.projet, atelier.piste, choix.fut));
  /** 0 : la console DS joue la piste ; 1 : le moteur Atelier. */
  const cote = $derived(atelier.valeur({ tranche: atelier.piste, rang: 0, id: 'piste.cote' }));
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
      <Voyant allume={atelier.entendues[atelier.piste] ?? true} /><span class="texte">{son}</span><Icone
        nom="bas"
        taille={14}
      />
    </button>
    <Bouton icone="droite" hauteur={34} etiquette={T.suivant} disabled />
  </span>
  <Choix
    forme="pastilles"
    noms={T.cotes}
    choisi={cote}
    choisir={(i) => atelier.regler({ tranche: atelier.piste, rang: 0, id: 'piste.cote' }, i, nouveauGeste())}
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

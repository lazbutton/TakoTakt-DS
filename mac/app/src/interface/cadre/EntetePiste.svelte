<script lang="ts">
  // La ligne d'une piste : ses pages, son son, le côté qui la joue (entete() des maquettes). Passer d'un côté à
  // l'autre est un réglage de la piste (piste.cote) : il s'enregistre et s'annule, et ne coupe rien. Le son
  // précédent et suivant, Varier et Garder sont ceux de la sonothèque (ecrans/sonotheque/).
  import { BATTERIE } from '../../modele';
  import { Bouton, Choix, Icone, nouveauGeste, Voyant } from '../composants';
  import { atelier, ONGLETS } from '../etat/atelier.svelte';
  import { choix } from '../ecrans/batterie/choix';
  import { sonotheque } from '../ecrans/sonotheque/sonotheque.svelte';
  import { CADRE } from '../textes/cadre';
  import { SONOTHEQUE } from '../textes/sonotheque';
  import { nomDansLaBoite } from './boite';

  const T = CADRE.onglets;
  const noms = ONGLETS.map((o) => T.noms[o]);
  // Ce qu'on écoute passe devant : on lit le nom de ce qu'on entend.
  const ecoute = $derived(sonotheque.ecoute);
  const son = $derived(ecoute?.nom ?? nomDansLaBoite(atelier.projet, atelier.piste, choix.fut));
  const origine = $derived(atelier.projet.pistes[atelier.piste]?.son.origine ?? '');
  // Le son d'origine se lit à part, pour dire si on s'en est écarté.
  $effect(() => {
    if (origine !== '') void sonotheque.fichier(origine);
  });
  const marque = $derived(
    ecoute !== null
      ? SONOTHEQUE.ecoute.marque
      : sonotheque.modifie(atelier.projet, atelier.piste)
        ? SONOTHEQUE.ecoute.modifie
        : '',
  );
  /** La sonothèque n'a pas encore de kit : la batterie n'a pas de son suivant. */
  const vides = $derived(atelier.piste === BATTERIE && sonotheque.liste.length === 0);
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
    <Bouton
      icone="gauche"
      hauteur={34}
      etiquette={T.precedent}
      disabled={vides}
      onclick={() => void sonotheque.voisin(-1)}
    />
    <button type="button" class="nom" aria-label={T.choisir(son)} onclick={() => (atelier.onglet = 'sonotheque')}>
      <Voyant allume={atelier.entendues[atelier.piste] ?? true} /><span class="texte">
        {son}
      </span>{#if marque !== ''}<span class={['marque', { seule: ecoute === null }]}>{marque}</span>{/if}<span
        class="chevron"
      >
        <Icone nom="bas" taille={14} />
      </span>
    </button>
    <Bouton
      icone="droite"
      hauteur={34}
      etiquette={T.suivant}
      disabled={vides}
      onclick={() => void sonotheque.voisin(1)}
    />
  </span>
  <Choix
    forme="pastilles"
    noms={T.cotes}
    choisi={cote}
    choisir={(i) => atelier.regler({ tranche: atelier.piste, rang: 0, id: 'piste.cote' }, i, nouveauGeste())}
    etiquette={T.cote}
  />
  <Bouton icone="de" hauteur={34} disabled={atelier.piste === BATTERIE} onclick={() => sonotheque.varier()}>
    {T.varier}
  </Bouton>
  <Bouton icone="garder" hauteur={34} onclick={() => sonotheque.garder()}>{T.garder}</Bouton>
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
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: left;
    font-size: 14px;
    font-weight: 620;
    color: var(--texte);
  }
  .chevron {
    display: flex;
    margin-left: auto;
  }
  /* Faute de place, la marque cède avant le nom. */
  .marque {
    min-width: 0;
    flex: 0 100 auto;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  @media (max-width: 1400px) {
    .entete {
      gap: 14px;
    }
    .nom {
      width: 160px;
      gap: 6px;
      padding: 0 9px;
    }
  }
  /* Dans une fenêtre étroite, le nom du son prime sur « modifié » ; « écoute » reste. */
  @media (max-width: 1300px) {
    .marque.seule {
      display: none;
    }
  }
</style>

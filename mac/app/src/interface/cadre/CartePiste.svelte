<script lang="ts">
  // Une piste dans la colonne : son nom, son son, son motif en miniature, muet, écoute seule, son niveau
  // (carte_piste() des maquettes). Toute la carte la choisit, sauf ses deux touches.
  import { TRANCHES } from '../../gen/registre';
  import { BoutonNu, enTeinte, Niveau, Voyant } from '../composants';
  import { atelier } from '../etat/atelier.svelte';
  import { magasin } from '../etat/magasin.svelte';
  import { placeDuNiveau, SILENCE } from '../etat/niveaux.svelte';
  import { miniature, nomDePiste, nomDuSon } from '../etat/vues';
  import { CADRE } from '../textes/cadre';
  import Motif from './Motif.svelte';

  interface Props {
    tranche: number;
    /** Elle s'entend : ni coupée (par elle-même ou par la scène), ni mise à l'écart par une écoute seule. */
    entendue: boolean;
  }
  let { tranche, entendue }: Props = $props();

  const T = CADRE.pistes;
  const nom = $derived(nomDePiste(tranche));
  const choisie = $derived(atelier.page === 'piste' && atelier.piste === tranche);
  const muette = $derived(atelier.valeur({ tranche, rang: 0, id: 'tranche.muet' }) !== 0);
  const seule = $derived(atelier.valeur({ tranche, rang: 0, id: 'tranche.solo' }) !== 0);
  // Une écoute joue un autre projet : sa place et ses niveaux ne disent rien de cette piste.
  const ici = $derived(atelier.ecoute === null);
  const pas = $derived(ici && atelier.joue ? Math.floor(magasin.position?.pas_morceau ?? 0) : null);
  const motif = $derived(miniature(atelier.projet.pistes[tranche], pas));
  const scene = $derived(atelier.parLaScene(tranche));
  const niveau = $derived(
    placeDuNiveau(ici ? Math.max(...(atelier.niveaux.tranches[tranche] ?? [SILENCE, SILENCE])) : SILENCE),
  );
</script>

<div class={['carte', { choisie, tue: !entendue }]} style={enTeinte(TRANCHES[tranche]?.teinte)}>
  <button
    type="button"
    class="choisir"
    aria-current={choisie}
    title={scene === null ? undefined : T.parLaScene[scene]}
    onclick={() => atelier.choisirPiste(tranche)}
  >
    <span class="nom"><Voyant allume={entendue} />{nom}</span>
    <span class="son">{nomDuSon(atelier.projet, tranche)}</span>
    <span class="motif"><Motif {motif} force={choisie ? 0.9 : 0.62} /></span>
  </button>
  <span class="touches">
    <BoutonNu
      icone={muette ? 'coupe' : 'son'}
      taille={15}
      etiquette={T.couper(nom)}
      enfonce={muette}
      teinte="rouge"
      ton={choisie ? 'second' : 'legende'}
      onclick={() => atelier.basculer(tranche, 'tranche.muet')}
    />
    <BoutonNu
      icone="casque"
      taille={15}
      etiquette={T.seule(nom)}
      enfonce={seule}
      teinte="citron"
      ton={choisie ? 'second' : 'legende'}
      onclick={() => atelier.basculer(tranche, 'tranche.solo')}
    />
  </span>
  <span class="niveau">
    <Niveau valeurs={[niveau]} vertical longueur={3} largeur={4} ecart={1.5} rayon={1} />
  </span>
</div>

<style>
  .carte {
    position: relative;
    display: flex;
    gap: 8px;
    padding: 12px 10px 12px 12px;
    border-radius: 10px;
    background: var(--panneau);
    box-shadow: inset 0 1px 0 var(--filet);
  }
  .carte:hover {
    background: color-mix(in srgb, var(--releve) 50%, var(--panneau));
  }
  .choisie,
  .choisie:hover {
    background: color-mix(in srgb, var(--piste) 22%, var(--panneau));
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--piste) 62%, var(--panneau));
  }
  .choisir {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
    text-align: left;
  }
  /* Le clic prend toute la carte, sous les deux touches. */
  .choisir::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 10px;
  }
  .choisir:focus-visible {
    outline: none;
  }
  .choisir:focus-visible::after {
    outline: 2px solid var(--blanc);
    outline-offset: 2px;
  }
  .nom {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 14px;
    font-weight: 620;
    white-space: nowrap;
    color: var(--texte);
  }
  .choisie .nom {
    color: var(--blanc);
  }
  .son {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .choisie .son {
    color: var(--second);
  }
  .motif {
    margin-top: 5px;
  }
  .tue .motif {
    opacity: 0.4;
  }
  .tue .nom {
    color: var(--legende);
  }
  .touches {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: center;
  }
  .niveau {
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  /* Une fenêtre basse : tout tient encore dans la colonne. */
  @media (max-height: 860px) {
    .carte {
      padding-block: 7px;
    }
  }
</style>

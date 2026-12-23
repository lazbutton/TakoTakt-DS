<script lang="ts">
  // Le dock : le son de la piste choisie (dock() des maquettes). Son dessin et son nom, précédent, suivant, Changer,
  // Varier ; ses huit macros en couronnes ; sa tranche : Volume, Pano, Écho, Réverbe ; couper, écouter seule.
  //
  // Précédent, suivant et Varier sont ceux de la sonothèque (ecrans/sonotheque/), tels quels ; Changer ouvre la
  // feuille des sons. Quand le MiniLab est branché, ce qu'il tient est entouré et nommé.
  import { NOMBRES, TRANCHES } from '../../gen/registre';
  import { BATTERIE } from '../../modele';
  import { Bouton, Carte, Etiquette, Molette, PetitFader, Puce } from '../composants/grille';
  import { sonotheque } from '../ecrans/sonotheque/sonotheque.svelte';
  import { atelier } from '../etat/atelier.svelte';
  import { lieux } from '../etat/lieux.svelte';
  import { nomDuSon } from '../etat/vues';
  import { CADRE } from '../textes/cadre';
  import { FENETRE } from '../textes/fenetre';
  import { SONOTHEQUE } from '../textes/sonotheque';

  const T = FENETRE.dock;
  /** Les barres du dessin : la forme du son, une colonne sur deux (forme() des maquettes). */
  const BARRES = 22;
  const [LARGEUR, HAUTEUR] = [44, 30];

  const tranche = $derived(atelier.piste);
  const piste = $derived(TRANCHES[tranche]?.nom ?? '');
  /** Le son de la sonothèque d'où vient celui de la piste : sa famille, ses deux mots, sa forme. */
  const fiche = $derived(sonotheque.deLaPiste(atelier.projet, tranche)?.son ?? null);
  const ecoute = $derived(sonotheque.ecoute);
  const nom = $derived(ecoute?.nom ?? nomDuSon(atelier.projet, tranche));
  const mots = $derived(
    fiche?.description ?? T.sansFiche[tranche === BATTERIE ? 2 : atelier.projet.origine === null ? 0 : 1],
  );
  const FAMILLES: Readonly<Record<string, string>> = SONOTHEQUE.familles.noms;
  const famille = $derived(fiche === null ? '' : (FAMILLES[fiche.famille] ?? ''));
  const barres = $derived.by(() => {
    const f = fiche?.forme ?? [];
    const pas = Math.max(Math.floor(f.length / BARRES), 1);
    return Array.from({ length: BARRES }, (_, k) => f[k * pas] ?? 0);
  });
  /** La batterie ne va qu'aux kits : sans aucun dans la liste, elle n'a pas de son suivant. */
  const vides = $derived(tranche === BATTERIE && sonotheque.liste.length === 0);

  const macros = $derived(
    Array.from({ length: NOMBRES.macros }, (_, rang) => ({
      nom: atelier.projet.pistes[tranche]?.son.macros[rang]?.nom || CADRE.dock.macro(rang + 1),
      valeur: atelier.valeur({ tranche, rang, id: 'macro.valeur' }),
    })),
  );
  const v = (id: 'tranche.volume' | 'tranche.pano' | 'tranche.envoi_echo' | 'tranche.envoi_reverbe'): number =>
    atelier.valeur({ tranche, rang: 0, id });
  const regler = (id: Parameters<typeof v>[0], valeur: number, geste: number): void =>
    atelier.regler({ tranche, rang: 0, id }, valeur, geste);
  const coupee = $derived(atelier.valeur({ tranche, rang: 0, id: 'tranche.muet' }) !== 0);
  const seule = $derived(atelier.valeur({ tranche, rang: 0, id: 'tranche.solo' }) !== 0);
  const mini = $derived(lieux.manettes.minilab && lieux.manettes.reperes);

  function varier(): void {
    sonotheque.rendre();
    sonotheque.encore();
    lieux.ouvrirSons('varier');
  }
</script>

<Carte marge="0 16px 0 10px" role="group" aria-label={T.nom(piste)}>
  <div class="dock">
    <div class={['son', { entoure: mini }]}>
      <span class="tuile">
        <svg width={LARGEUR} height={HAUTEUR} aria-hidden="true">
          {#each barres as b, k (k)}
            {const h = $derived(Math.max(1.5, (b / 100) * HAUTEUR))}
            <rect
              x={(k * LARGEUR) / BARRES + (LARGEUR / BARRES) * 0.18}
              y={(HAUTEUR - h) / 2}
              width={(LARGEUR / BARRES) * 0.64}
              height={h}
              rx={Math.min((LARGEUR / BARRES) * 0.32, 1.6)}
              fill-opacity={b > 2 ? 1 : 0.45}
            />
          {/each}
        </svg>
      </span>
      <div class="dit">
        <span class="titre">
          <span class="nom">{nom}</span>{#if famille !== ''}<Puce hauteur={20} corps={10}>{famille}</Puce>{/if}
        </span>
        <span class="mots">{ecoute !== null ? SONOTHEQUE.ecoute.marque : mots}</span>
        <span class="gestes">
          <Bouton
            icone="gauche"
            hauteur={26}
            etiquette={CADRE.onglets.precedent}
            disabled={vides}
            onclick={() => void sonotheque.voisin(-1)}
          />
          <Bouton
            icone="droite"
            hauteur={26}
            etiquette={CADRE.onglets.suivant}
            disabled={vides}
            onclick={() => void sonotheque.voisin(1)}
          />
          <Bouton hauteur={26} corps={12} colore onclick={() => lieux.ouvrirSons()}>{T.changer}</Bouton>
          <Bouton icone="de" hauteur={26} etiquette={T.varier} onclick={varier} />
        </span>
      </div>
      {#if mini}<Etiquette>{T.molette}</Etiquette>{/if}
    </div>

    <span class="filet"></span>

    <div class={['macros', { entoure: mini }]} role="group" aria-label={T.macros}>
      {#each macros as m, rang (rang)}
        <div class="macro">
          <Molette
            id="macro.valeur"
            nom={m.nom}
            etiquette={T.macro(rang + 1, m.nom)}
            numero={rang + 1}
            valeur={m.valeur}
            largeur={82}
            changer={(valeur, geste) => atelier.regler({ tranche, rang, id: 'macro.valeur' }, valeur, geste)}
          />
        </div>
      {/each}
      {#if mini}<Etiquette>{T.molettes}</Etiquette>{/if}
    </div>

    <span class="filet"></span>

    <div class="tranche" role="group" aria-label={T.tranche}>
      <PetitFader id="tranche.volume" valeur={v('tranche.volume')} changer={(x, g) => regler('tranche.volume', x, g)} />
      <PetitFader
        id="tranche.pano"
        centre
        texte={Math.round(v('tranche.pano')) === 0 ? T.centre : undefined}
        valeur={v('tranche.pano')}
        changer={(x, g) => regler('tranche.pano', x, g)}
      />
      <PetitFader
        id="tranche.envoi_echo"
        valeur={v('tranche.envoi_echo')}
        changer={(x, g) => regler('tranche.envoi_echo', x, g)}
      />
      <PetitFader
        id="tranche.envoi_reverbe"
        valeur={v('tranche.envoi_reverbe')}
        changer={(x, g) => regler('tranche.envoi_reverbe', x, g)}
      />
    </div>

    <span class="ressort"></span>

    <div class="coupes">
      <Bouton
        icone={coupee ? 'coupe' : 'son'}
        hauteur={26}
        teinte="rouge"
        colore={coupee}
        etiquette={CADRE.pistes.couper(piste)}
        enfonce={coupee}
        onclick={() => atelier.basculer(tranche, 'tranche.muet')}
      />
      <Bouton
        icone="casque"
        hauteur={26}
        teinte="citron"
        colore={seule}
        etiquette={T.isoler(piste)}
        enfonce={seule}
        onclick={() => atelier.basculer(tranche, 'tranche.solo')}
      />
    </div>
  </div>
</Carte>

<style>
  .dock {
    height: 104px;
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .son {
    position: relative;
    flex: 0 1 268px;
    min-width: 200px;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 6px;
    border-radius: 12px;
  }
  .entoure {
    box-shadow: inset 0 0 0 1.5px var(--bord);
  }
  .tuile {
    width: 58px;
    height: 58px;
    flex: none;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: color-mix(in srgb, var(--piste) 26%, var(--panneau));
  }
  .tuile svg {
    display: block;
  }
  .tuile rect {
    fill: var(--piste);
  }
  .dit {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .titre {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
  }
  .nom {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 16px;
    font-weight: 700;
    color: var(--blanc);
  }
  .mots {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .gestes {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .filet {
    width: 1px;
    height: 64px;
    flex: none;
    background: var(--filet);
  }
  .macros {
    position: relative;
    flex: 0 1 664px;
    min-width: 0;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    padding: 8px 4px 4px;
    border-radius: 12px;
  }
  .macro {
    flex: 1 1 82px;
    min-width: 58px;
    display: flex;
    justify-content: center;
  }
  /* Dans une fenêtre étroite, une molette garde sa place au milieu de la sienne, plus serrée. */
  .macro :global(.molette) {
    width: 100% !important;
    max-width: 82px;
  }
  .tranche {
    flex: none;
    display: flex;
    align-items: center;
    padding: 8px 4px 4px;
    border-radius: 12px;
  }
  .ressort {
    flex: 1;
    min-width: 0;
  }
  .coupes {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  @media (max-width: 1380px) {
    .dock {
      gap: 8px;
    }
    .tranche :global(.fader) {
      width: 48px !important;
    }
  }
  @media (max-width: 1260px) {
    .tuile {
      display: none;
    }
    .son {
      min-width: 150px;
    }
  }
  @media (max-height: 820px) {
    .dock {
      height: 96px;
    }
  }
</style>

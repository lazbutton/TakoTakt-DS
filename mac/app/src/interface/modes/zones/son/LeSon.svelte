<script lang="ts">
  // Le son de la piste choisie (bloc_son de panneau2() des maquettes) : son dessin, son nom, sa famille, ses deux
  // mots ; précédent, suivant, Changer, Varier. Les gestes sont ceux du dock (fenetre/Dock.svelte) et de la
  // sonothèque (ecrans/sonotheque/). Changer et Varier ouvrent la grande feuille des sons : cette fenêtre n'a pas de
  // mode simple. MiniLab branché, le bloc porte son étiquette.
  import { BATTERIE } from '../../../../modele';
  import { Bouton, Etiquette, Puce } from '../../../composants/grille';
  import { sonotheque } from '../../../ecrans/sonotheque/sonotheque.svelte';
  import { atelier } from '../../../etat/atelier.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { nomDuSon } from '../../../etat/vues';
  import { CADRE } from '../../../textes/cadre';
  import { FENETRE } from '../../../textes/fenetre';
  import { SONOTHEQUE } from '../../../textes/sonotheque';
  import type { Degre } from './disposition';

  let { degre, grande }: { degre: Degre; grande: boolean } = $props();

  const T = FENETRE.dock;
  /** L'écart de la planche. Plus près du titre « Le son », l'étiquette se pose à côté de lui, pas dessus. */
  const A_L_AISE = 14;
  /** Un cadre et son étiquette : la molette du MiniLab choisit ce son. */
  const repere = $derived(lieux.manettes.minilab && lieux.manettes.reperes);
  /** La feuille qu'ouvrent Changer et Varier. */
  const FEUILLE = 'sons-complet';
  /** Les barres du dessin : la forme du son, une colonne sur deux (forme() des maquettes). */
  const BARRES = 22;

  const tranche = $derived(atelier.piste);
  const fiche = $derived(sonotheque.deLaPiste(atelier.projet, tranche)?.son ?? null);
  const ecoute = $derived(sonotheque.ecoute);
  const nom = $derived(ecoute?.nom ?? nomDuSon(atelier.projet, tranche));
  const mots = $derived(
    ecoute !== null
      ? SONOTHEQUE.ecoute.marque
      : (fiche?.description ?? T.sansFiche[tranche === BATTERIE ? 2 : atelier.projet.origine === null ? 0 : 1]),
  );
  const FAMILLES: Readonly<Record<string, string>> = SONOTHEQUE.familles.noms;
  const famille = $derived(fiche === null ? '' : (FAMILLES[fiche.famille] ?? ''));
  const barres = $derived.by(() => {
    const f = fiche?.forme ?? [];
    const pas = Math.max(Math.floor(f.length / BARRES), 1);
    return Array.from({ length: BARRES }, (_, k) => f[k * pas] ?? 0);
  });
  const [large, haut] = $derived([degre.tuile - 14, degre.tuile - 26]);
  /** La batterie ne va qu'aux kits : sans aucun dans la liste, elle n'a pas de son suivant. */
  const vides = $derived(tranche === BATTERIE && sonotheque.liste.length === 0);

  function varier(): void {
    sonotheque.rendre();
    sonotheque.encore();
    lieux.ouvrir(FEUILLE, 'varier');
  }
</script>

<div class={['bloc', { repere }]} style:gap="{degre.interieur}px">
  <div class="identite">
    <span class="tuile" style:width="{degre.tuile}px" style:height="{degre.tuile}px">
      <svg width={large} height={haut} aria-hidden="true">
        {#each barres as b, k (k)}
          {const h = $derived(Math.max(1.5, (b / 100) * haut))}
          <rect
            x={(k * large) / BARRES + (large / BARRES) * 0.18}
            y={(haut - h) / 2}
            width={(large / BARRES) * 0.64}
            height={h}
            rx={Math.min((large / BARRES) * 0.32, 1.6)}
            fill-opacity={b > 2 ? 1 : 0.45}
          />
        {/each}
      </svg>
    </span>
    <div class="dit">
      <span class="titre">
        <span class={['nom', { grande }]}>{nom}</span>
        {#if famille !== ''}<Puce hauteur={20} corps={10}>{famille}</Puce>{/if}
      </span>
      <span class="mots">{mots}</span>
    </div>
  </div>
  <div class="gestes">
    <Bouton
      icone="gauche"
      hauteur={degre.bouton}
      etiquette={CADRE.onglets.precedent}
      disabled={vides}
      onclick={() => void sonotheque.voisin(-1)}
    />
    <Bouton
      icone="droite"
      hauteur={degre.bouton}
      etiquette={CADRE.onglets.suivant}
      disabled={vides}
      onclick={() => void sonotheque.voisin(1)}
    />
    <span class="changer">
      <Bouton hauteur={degre.bouton} corps={12} colore onclick={() => lieux.ouvrir(FEUILLE)}>{T.changer}</Bouton>
    </span>
    <Bouton icone="de" hauteur={degre.bouton} etiquette={T.varier} onclick={varier} />
  </div>
  {#if repere}<Etiquette gauche={degre.ecart < A_L_AISE ? 64 : 12}>{T.molette}</Etiquette>{/if}
</div>

<style>
  /* Sa marge et son débord laissent la place du cadre que porte l'étiquette d'un contrôleur. */
  .bloc {
    position: relative;
    display: flex;
    flex: none;
    flex-direction: column;
    padding: 8px;
    margin: -8px;
    border-radius: 12px;
  }
  .repere {
    box-shadow: inset 0 0 0 1.5px var(--bord);
  }
  .identite {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }
  .tuile {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    border-radius: 13px;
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
    gap: 4px;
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
  .grande {
    font-size: 18px;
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
    gap: 6px;
  }
  .changer {
    display: flex;
    flex: 1;
    min-width: 0;
  }
  .changer :global(button) {
    flex: 1;
  }
</style>

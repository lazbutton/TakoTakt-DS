<script lang="ts">
  // Le son de la piste choisie (S106, allégé par S220) : ‹ son nom › avec ses deux mots, puis « Vary » et « Keep ».
  // Le nom ouvre la feuille des sons ; ‹ et › passent au voisin de la famille ; « Vary » pose une autre version sur
  // place ; « Keep » la range dans « Mes sons ». Les gestes sont ceux de la sonothèque (ecrans/sonotheque/). « Expert »
  // rend « Changer » et le dé, qui mènent à la grande feuille des sons. MiniLab branché, le bloc porte son étiquette.
  import { Bouton, Etiquette } from '../../../composants/grille';
  import { sonotheque } from '../../../ecrans/sonotheque/sonotheque.svelte';
  import { atelier } from '../../../etat/atelier.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { nomDuSon } from '../../../etat/vues';
  import { CADRE } from '../../../textes/cadre';
  import { FENETRE } from '../../../textes/fenetre';
  import { SIMPLE_SON } from '../../../textes/simple-son';
  import { SONOTHEQUE } from '../../../textes/sonotheque';
  import type { Degre } from './disposition';

  let { degre, grande }: { degre: Degre; grande: boolean } = $props();

  const T = FENETRE.dock;
  /** L'écart de la planche. Plus près du titre « Le son », l'étiquette se pose à côté de lui, pas dessus. */
  const A_L_AISE = 14;
  /** Un cadre et son étiquette : la molette du MiniLab choisit ce son. */
  const repere = $derived(lieux.manettes.minilab && lieux.manettes.reperes && lieux.manettes.molettesAuFut !== true);
  /** Les barres du dessin : la forme du son, une colonne sur deux (forme() des maquettes). */
  const BARRES = 22;

  const tranche = $derived(atelier.piste);
  const fiche = $derived(sonotheque.deLaPiste(atelier.projet, tranche)?.son ?? null);
  const ecoute = $derived(sonotheque.ecoute);
  const nom = $derived(ecoute?.nom ?? nomDuSon(atelier.projet, tranche));
  const mots = $derived(
    ecoute !== null
      ? SONOTHEQUE.ecoute.marque
      : (fiche?.description ?? T.sansFiche[atelier.kit ? 2 : atelier.projet.origine === null ? 0 : 1]),
  );
  const FAMILLES: Readonly<Record<string, string>> = SONOTHEQUE.familles.noms;
  const famille = $derived(fiche === null ? '' : (FAMILLES[fiche.famille] ?? ''));
  /** Sous le nom : la famille, puis les deux mots. */
  const sousLeNom = $derived(famille === '' ? mots : `${famille} · ${mots}`);
  const barres = $derived.by(() => {
    const f = fiche?.forme ?? [];
    const pas = Math.max(Math.floor(f.length / BARRES), 1);
    return Array.from({ length: BARRES }, (_, k) => f[k * pas] ?? 0);
  });
  const [large, haut] = $derived([degre.tuile - 14, degre.tuile - 26]);
  /** ‹ › n'ont nulle part où aller : le seul son de sa famille, ou le seul gardé. */
  const seul = $derived(sonotheque.aCote(1) === null);
</script>

<div class={['bloc', { repere }]} style:gap="{degre.interieur}px">
  <div class="identite" style:height="{degre.tuile}px">
    <Bouton
      icone="gauche"
      hauteur={degre.bouton}
      etiquette={CADRE.onglets.precedent}
      disabled={seul}
      data-aide="son-precedent"
      onclick={() => void sonotheque.voisin(-1)}
    />
    <button
      type="button"
      class="choisir"
      aria-label={CADRE.onglets.choisir(nom)}
      title={CADRE.onglets.choisir(nom)}
      data-aide="son-nom"
      onclick={() => lieux.ouvrir('sons')}
    >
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
      <span class="dit">
        <span class={['nom', { grande }]}>{nom}</span>
        <span class="mots">{sousLeNom}</span>
      </span>
    </button>
    <Bouton
      icone="droite"
      hauteur={degre.bouton}
      etiquette={CADRE.onglets.suivant}
      disabled={seul}
      data-aide="son-suivant"
      onclick={() => void sonotheque.voisin(1)}
    />
  </div>
  <div class="gestes">
    <span class="large">
      <Bouton
        hauteur={degre.bouton}
        corps={12}
        colore
        title={SIMPLE_SON.varyDit}
        data-aide="son-vary"
        onclick={() => sonotheque.varier()}
      >
        {SIMPLE_SON.vary}
      </Bouton>
    </span>
    <span class="large">
      <Bouton
        hauteur={degre.bouton}
        corps={12}
        title={SIMPLE_SON.keepDit}
        data-aide="son-keep"
        onclick={() => sonotheque.garder()}
      >
        {SIMPLE_SON.keep}
      </Bouton>
    </span>
    {#if modes.expert}
      <span class="large changer">
        <Bouton hauteur={degre.bouton} corps={12} onclick={() => lieux.ouvrir('sons-complet')}>{T.changer}</Bouton>
      </span>
      <Bouton
        icone="de"
        hauteur={degre.bouton}
        etiquette={T.varier}
        onclick={() => {
          sonotheque.rendre();
          sonotheque.encore();
          lieux.ouvrir('sons-complet', 'varier');
        }}
      />
    {/if}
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
    gap: 6px;
    min-width: 0;
  }
  .choisir {
    display: flex;
    flex: 1;
    min-width: 0;
    align-items: center;
    gap: 10px;
    padding: 0;
    text-align: left;
    border-radius: 13px;
  }
  .choisir:hover {
    background: color-mix(in srgb, var(--releve) 60%, transparent);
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
  .nom {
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
  .large {
    display: flex;
    flex: 1;
    min-width: 0;
  }
  .large :global(button) {
    flex: 1;
  }
</style>

<script lang="ts">
  // Sous la grille (mesures2() des maquettes) : les mesures du motif, celles qu'on regarde et celle qui joue ; en
  // ajouter une, ôter la dernière. À droite, la gamme ou toutes les notes, et combien de mesures on veut voir.
  import { Icone, Segments } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { lieux, MESURES, PAS_PAR_MESURE } from '../../../etat/lieux.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { miniatureDe } from '../../../ecrans/morceau/boucle';
  import { lecture } from '../../../ecrans/morceau/lecture.svelte';
  import { COMPO_GRILLE } from '../../../textes/compo-grille';
  import { MESURES_VUES } from '../../taille';
  import { traitsDUneMesure } from '../pistes/geometrie';
  import { ecriture } from './ecriture.svelte';
  import { PAGE } from './grille';
  import { memesChamps, pose, poseListe } from './pose.svelte';

  const T = COMPO_GRILLE;
  const t = $derived(modes.taille);
  /** Dans une petite fenêtre, les mesures se resserrent et les mots partent. */
  const serre = $derived(t.grille[0] < 900);
  const largeur = $derived(serre ? 92 : t.mesure[0]);
  const hauteur = $derived(t.mesure[1]);

  /** Ce que le pied lit de la grille, et qu'une note posée ne change pas (pose.svelte.ts). */
  const laGrille = pose(
    () => ({
      genre: ecriture.grille.genre,
      mesures: ecriture.grille.mesures,
      mesuresAuPlus: ecriture.grille.mesuresAuPlus,
      colonnes: ecriture.grille.colonnes,
    }),
    memesChamps,
  );
  const g = $derived(laGrille.v);
  const [dessinLarge, dessinHaut] = $derived([largeur - 28, hauteur - 6]);
  /** Le dessin de chaque mesure, en trois traits au plus : une note ne redessine que la sienne. */
  const dessins = poseListe(() => {
    const mini = miniatureDe(atelier.projet, atelier.piste);
    return Array.from({ length: MESURES }, (_, m) => {
      const [fort, moyen, doux] = traitsDUneMesure(mini.notes, mini.rangees, m, dessinLarge, dessinHaut);
      return { fort, moyen, doux };
    });
  });
  /** Les places : les mesures du motif, puis celles qu'il peut encore avoir. */
  const places = $derived(Math.max(Math.min(g.mesures, MESURES), g.mesuresAuPlus));

  /** Les mesures du motif qu'on voit ; au-delà de sa fin, celle qu'on y redit. */
  const ecrites = $derived(Array.from({ length: ecriture.montrees }, (_, i) => (ecriture.premiere + i) % g.mesures));

  /** Le pas du morceau où passe la lecture, dans la boucle ; −1 : à l'arrêt. */
  const pas = $derived.by(() => {
    const p = atelier.ecoute === null ? lecture.position : null;
    return p === null || p.lecture !== 1 ? -1 : Math.floor(Math.max(p.pas_morceau, 0)) % (MESURES * PAS_PAR_MESURE);
  });
  const laMesureQuiJoue = $derived(pas < 0 ? -1 : Math.floor(pas / PAS_PAR_MESURE) % g.mesures);

  /** La part de cette mesure que tiennent les pads de l'APC : de 0 à 1 ; null : rien. */
  const auxPads = (m: number): { de: number; a: number } | null => {
    const { reperes, apc, pads } = lieux.manettes;
    if (!reperes || !apc || pads === false || ecriture.rouleau) return null;
    const [de, a] = [ecriture.page * PAGE - m * g.colonnes, (ecriture.page + 1) * PAGE - m * g.colonnes];
    if (a <= 0 || de >= g.colonnes) return null;
    return { de: Math.max(de / g.colonnes, 0), a: Math.min(a / g.colonnes, 1) };
  };
  const voir = $derived(ecriture.rouleau ? ecriture.montrees : t.mesures);
</script>

<div class="mesures">
  {#each { length: places }, m (m)}
    {#if m < g.mesures}
      {const ici = $derived(ecrites.includes(m))}
      {const tenus = $derived(auxPads(m))}
      <div class="mesure" style:width="{largeur}px" style:height="{hauteur}px">
        <button
          type="button"
          class={['va', { ici }]}
          aria-label={T.mesure(m + 1)}
          aria-pressed={ici}
          onclick={() => ecriture.regarder(m)}
        >
          <span class="numero">{m + 1}</span>
          <span class="dessin">
            <svg
              width={dessinLarge}
              height={dessinHaut}
              viewBox="0 0 {dessinLarge} {dessinHaut}"
              aria-hidden="true"
              style:--pale={ici ? 1 : 0.6}
            >
              <path class="fort" d={dessins.v[m]?.fort} />
              <path class="moyen" d={dessins.v[m]?.moyen} />
              <path class="doux" d={dessins.v[m]?.doux} />
            </svg>
          </span>
          {#if laMesureQuiJoue === m}
            <span class="avance" style:width="{((largeur - 28) * ((pas % PAS_PAR_MESURE) + 0.5)) / PAS_PAR_MESURE}px"
            ></span>
          {/if}
          {#if tenus}
            <span
              class="tenus"
              style:left="{22 + tenus.de * (largeur - 28)}px"
              style:width="{(tenus.a - tenus.de) * (largeur - 28) + 4}px"
            ></span>
          {/if}
        </button>
        {#if m === g.mesures - 1 && m > 0}
          <button
            type="button"
            class="oter"
            aria-label={T.retirer(m + 1)}
            title={T.retirer(m + 1)}
            onclick={() => ecriture.retirerUneMesure()}
          >
            <Icone nom="croix" taille={11} epaisseur={2} />
          </button>
        {/if}
      </div>
    {:else}
      <button
        type="button"
        class="ajouter"
        style:width="{largeur}px"
        style:height="{hauteur}px"
        aria-label={T.ajouter(m + 1)}
        title={T.ajouterDit}
        onclick={() => ecriture.ajouterUneMesure(m)}
      >
        <Icone nom="plus" taille={14} />
      </button>
    {/if}
  {/each}
</div>
<span class="ressort"></span>
{#if g.genre === 'melodie'}
  <div class="choix">
    {#if !serre}<span>{T.notes}</span>{/if}
    <Segments
      etiquette={T.notes}
      noms={T.lesquelles}
      choisi={ecriture.notes}
      choisir={(i) => ecriture.choisirLesNotes(i)}
      hauteur={30}
      corps={12}
    />
  </div>
{/if}
<div class="choix">
  {#if !serre}<span>{T.voir}</span>{/if}
  <Segments
    etiquette={T.voir}
    noms={T.combien}
    choisi={MESURES_VUES.indexOf(voir)}
    choisir={(i) => {
      const n = MESURES_VUES[i] ?? 1;
      // Celles qui tiennent d'elles-mêmes suivent la fenêtre qu'on tire.
      modes.voirMesures(n === t.tiennent ? null : n);
    }}
    hauteur={30}
    corps={12}
  />
  <span>{T.mesures}</span>
</div>

<style>
  .mesures {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .mesure {
    position: relative;
    flex: none;
  }
  .va,
  .ajouter {
    box-sizing: border-box;
    border-radius: 9px;
  }
  .va {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1.5px var(--filet);
  }
  .va:hover {
    box-shadow: inset 0 0 0 1.5px var(--bord);
  }
  .va.ici {
    background: color-mix(in srgb, var(--piste) 13%, var(--ecran));
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--piste) 75%, var(--ecran));
  }
  .numero {
    position: absolute;
    left: 8px;
    top: 0;
    height: 100%;
    display: flex;
    align-items: center;
    font-size: 13px;
    font-weight: 600;
    color: var(--legende);
  }
  .ici .numero {
    font-weight: 760;
    color: var(--blanc);
  }
  .dessin {
    position: absolute;
    left: 24px;
    top: 3px;
  }
  svg {
    display: block;
    fill: var(--piste);
    fill-opacity: var(--pale);
  }
  .moyen {
    fill-opacity: calc(0.78 * var(--pale));
  }
  .doux {
    fill-opacity: calc(0.55 * var(--pale));
  }
  .avance {
    position: absolute;
    left: 24px;
    bottom: 3px;
    height: 2px;
    border-radius: 1px;
    background: var(--vert);
  }
  .tenus {
    position: absolute;
    top: 1px;
    bottom: 1px;
    border-radius: 6px;
    box-shadow: inset 0 0 0 1.5px var(--blanc);
  }
  .oter {
    position: absolute;
    right: -5px;
    top: -7px;
    width: 20px;
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: var(--survol);
    color: var(--texte);
    opacity: 0;
  }
  .mesure:hover .oter,
  .oter:focus-visible {
    opacity: 1;
  }
  .oter:hover {
    color: var(--blanc);
    background: var(--bord);
  }
  .ajouter {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1.5px dashed var(--creux);
    color: var(--discret);
  }
  .ajouter:hover {
    color: var(--texte);
    border-color: var(--bord);
  }
  .ressort {
    flex: 1;
  }
  .choix {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    font-weight: 560;
    white-space: nowrap;
    color: var(--legende);
  }
</style>

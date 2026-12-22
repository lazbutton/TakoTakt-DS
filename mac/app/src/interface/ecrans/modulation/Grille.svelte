<script lang="ts">
  // La grille des modulations : des pads, comme les pas de la DS. Une ligne par source, une colonne par
  // réglage ; un pad allumé dit de combien. Cliquer pose, glisser dose, Option-clic ou Suppr retire, double clic
  // ou Entrée tape ; les flèches vont de pad en pad, + et − dosent, la molette dose le pad tenu.
  import { ecrire, reglage, GRILLE } from '../../../gen/registre';
  import type { Fil, Nomme } from '../../../modele';
  import { Choix, nouveauGeste, Saisie } from '../../composants';
  import { avancerDe, Glissement, SEUIL } from '../../composants/gestes';
  import { atelier } from '../../etat/atelier.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { MODULATION as T } from '../../textes/modulation';
  import { poserFil, quantiteDe, retirerFil } from './fils';
  import { nomDeSource, nomDuBut, placeDuFil, type FilPlace } from './lois';
  import Trace from './Trace.svelte';
  import { traceDeSource } from './traces';

  interface Props {
    tranche: number;
    fils: readonly (Fil | null)[];
    macros: readonly Nomme[];
    /** Les sources en ligne. */
    lignes: readonly string[];
    /** Les fils que la grille ne montre pas. */
    ailleurs: readonly FilPlace[];
    /** 0 : les sources ; 1 : les macros. */
    vue: number;
    changerVue: (vue: number) => void;
    selection: { source: string; cible: string };
    choisir: (source: string, cible: string) => void;
  }
  let { tranche, fils, macros, lignes, ailleurs, vue, changerVue, selection, choisir }: Props = $props();

  const R = reglage('fil.quantite');
  /** Les points de défilement d'un cran, et le silence de molette qui finit un geste (comme les cellules). */
  const CRAN = 20;
  const REPIT = 400;

  const colonnes = GRILLE.colonnes;
  const groupes = colonnes.reduce<{ nom: string; n: number }[]>((g, c) => {
    const dernier = g.at(-1);
    if (dernier?.nom === c.groupe) dernier.n++;
    else g.push({ nom: c.groupe, n: 1 });
    return g;
  }, []);
  /** La colonne est la première de son groupe : un écart plus grand à sa gauche. */
  const premiere = (k: number): boolean => colonnes[k - 1]?.groupe !== colonnes[k]?.groupe;

  const nomLigne = (source: string): string => {
    const macro = /^macro([1-8])$/.exec(source);
    if (macro === null) return nomDeSource(source);
    const n = Number(macro[1]);
    return macros[n - 1]?.nom || T.grille.macro(n);
  };

  const ligneChoisie = $derived(lignes.indexOf(selection.source));
  const colonneChoisie = $derived(colonnes.findIndex((c) => c.id === selection.cible));
  /** Le seul pad qu'atteint la touche Tab : le pad choisi, sinon le premier. */
  const entree = $derived(ligneChoisie < 0 || colonneChoisie < 0 ? '0 0' : `${ligneChoisie} ${colonneChoisie}`);

  const quantite = (source: string, cible: string): number | null => {
    const rang = placeDuFil(fils, source, cible);
    const f = rang === null ? null : fils[rang];
    return f ? Number(f.reglages[R.id] ?? R.defaut) : null;
  };

  const courte = (v: number): string => {
    const n = Math.abs(v).toLocaleString('fr-FR', { maximumFractionDigits: Math.abs(v) < 10 ? 1 : 0 });
    return n === '0' ? '0' : `${v < 0 ? '−' : '+'}${n}`;
  };

  let section: HTMLElement | undefined = $state();
  let saisie: { source: string; cible: string } | null = $state(null);

  function poser(source: string, cible: string, q?: number): void {
    if (poserFil(atelier, tranche, source, cible, nouveauGeste(), q) === null) atelier.annoncer(T.grille.pleine, true);
  }
  function retirer(source: string, cible: string): void {
    // Le croisement reste le choisi, même quand son fil s'en va.
    choisir(source, cible);
    const rang = placeDuFil(fils, source, cible);
    if (rang !== null) retirerFil(atelier, magasin, tranche, rang, nouveauGeste());
  }

  interface Appui {
    source: string;
    cible: string;
    x: number;
    y: number;
    vide: boolean;
    glisse: { g: Glissement; rang: number } | null;
  }
  let appui: Appui | null = null;

  function appuyer(e: PointerEvent & { currentTarget: HTMLElement }, source: string, cible: string): void {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.focus();
    choisir(source, cible);
    if (e.altKey) {
      retirer(source, cible);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const vide = placeDuFil(fils, source, cible) === null;
    appui = { source, cible, x: e.clientX, y: e.clientY, vide, glisse: null };
  }

  function bouger(e: PointerEvent): void {
    if (appui === null) return;
    const [dx, dy] = [e.clientX - appui.x, appui.y - e.clientY];
    if (appui.glisse === null) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SEUIL) return;
      const deja = placeDuFil(fils, appui.source, appui.cible);
      const g = new Glissement(R, deja === null ? 0 : quantiteDe(atelier, tranche, deja), 200);
      // Glisser sur un pad vide : le fil naît à zéro, du même geste.
      const rang = deja ?? poserFil(atelier, tranche, appui.source, appui.cible, g.geste, 0);
      if (rang === null) {
        atelier.annoncer(T.grille.pleine, true);
        appui = null;
        return;
      }
      appui.glisse = { g, rang };
    }
    const { g, rang } = appui.glisse;
    appui.x = e.clientX;
    appui.y = e.clientY;
    atelier.regler({ tranche, rang, id: 'fil.quantite' }, g.avancer(dx + dy, e.shiftKey), g.geste);
  }

  function lever(): void {
    if (appui?.vide === true && appui.glisse === null) poser(appui.source, appui.cible);
    appui = null;
  }

  // Un clic sans pointeur : un lecteur d'écran, ou un programme.
  function cliquer(e: MouseEvent, source: string, cible: string): void {
    if (e.detail !== 0) return;
    choisir(source, cible);
    if (placeDuFil(fils, source, cible) === null) poser(source, cible);
  }

  function ouvrirSaisie(source: string, cible: string): void {
    if (placeDuFil(fils, source, cible) !== null) saisie = { source, cible };
  }

  function doser(source: string, cible: string, crans: number, fin: boolean, geste: number): void {
    const rang = placeDuFil(fils, source, cible);
    if (rang === null) return;
    const v = avancerDe(R, quantiteDe(atelier, tranche, rang), crans, fin);
    atelier.regler({ tranche, rang, id: 'fil.quantite' }, v, geste);
  }

  const pad = (i: number, k: number): HTMLElement | null | undefined =>
    section?.querySelector<HTMLElement>(`[data-case="${i} ${k}"]`);

  let gesteTouche = 0;
  function touche(e: KeyboardEvent & { currentTarget: HTMLElement }, i: number, k: number): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const [source, cible] = [lignes[i] ?? '', colonnes[k]?.id ?? ''];
    const pas: Readonly<Record<string, readonly [number, number]>> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      Home: [0, -colonnes.length],
      End: [0, colonnes.length],
    };
    const vers = pas[e.key];
    if (vers !== undefined) {
      e.preventDefault();
      const [j, l] = [
        Math.min(Math.max(i + vers[0], 0), lignes.length - 1),
        Math.min(Math.max(k + vers[1], 0), colonnes.length - 1),
      ];
      pad(j, l)?.focus();
      choisir(lignes[j] ?? '', colonnes[l]?.id ?? '');
      return;
    }
    const dose = { '+': 1, '=': 1, '-': -1, '−': -1, PageUp: 10, PageDown: -10 }[e.key];
    if (dose !== undefined) {
      e.preventDefault();
      if (!e.repeat) gesteTouche = nouveauGeste();
      if (placeDuFil(fils, source, cible) !== null) doser(source, cible, dose, e.shiftKey, gesteTouche);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.repeat) return;
      if (placeDuFil(fils, source, cible) === null) {
        choisir(source, cible);
        poser(source, cible);
      } else ouvrirSaisie(source, cible);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      retirer(source, cible);
    }
  }

  let gesteMolette = 0;
  let reste = 0;
  let derniere = -Infinity;
  function molette(e: WheelEvent & { currentTarget: HTMLElement }, source: string, cible: string): void {
    // La molette ne dose que le pad qu'on tient.
    if (document.activeElement !== e.currentTarget || e.ctrlKey) return;
    e.preventDefault();
    if (e.timeStamp - derniere > REPIT) {
      gesteMolette = nouveauGeste();
      reste = 0;
    }
    derniere = e.timeStamp;
    reste -= (e.deltaY === 0 ? e.deltaX : e.deltaY) / CRAN;
    const crans = Math.trunc(reste);
    reste -= crans;
    if (crans !== 0) doser(source, cible, crans, e.shiftKey, gesteMolette);
  }

  const chipDeFil = (f: FilPlace): string =>
    `${nomLigne(f.fil.source)} → ${nomDuBut(f.fil.cible).nom} ${courte(Number(f.fil.reglages[R.id] ?? 0))}`;
</script>

<section bind:this={section} aria-label={T.grille.nom} class="grille">
  <div class="volet">
    <Choix
      noms={T.grille.vues}
      choisi={vue}
      choisir={changerVue}
      etiquette={T.grille.vue}
      hauteur={28}
      teinte="citron"
    />
  </div>
  <div class="groupes">
    <span class="marge"></span>
    {#each groupes as g (g.nom)}<span class="groupe" style:flex-grow={g.n}>{g.nom}</span>{/each}
  </div>
  <div class="noms">
    <span class="marge"></span>
    {#each colonnes as c, k (c.id)}
      <span class={['colonne', { premiere: premiere(k), ici: k === colonneChoisie }]}>{c.nom}</span>
    {/each}
  </div>
  {#each lignes as source, i (source)}
    {const trace = $derived(traceDeSource(source))}
    <div class="ligne">
      <span class={['source', { ici: i === ligneChoisie }]}>
        <span class="icone">
          {#if trace}<Trace points={trace} largeur={34} />{:else}{source.slice(5)}{/if}
        </span>
        <span class="nom">{nomLigne(source)}</span>
      </span>
      {#each colonnes as c, k (c.id)}
        {const v = $derived(quantite(source, c.id))}
        <span class={['case', { premiere: premiere(k) }]}>
          <!-- Pas un <button> : le cadre lui ôterait le focus au clic, et avec lui les flèches, Suppr et la
               molette. Comme une cellule, le pad le garde, et la barre d'espace reste à la lecture. -->
          <div
            role="button"
            class={[
              'pad',
              {
                allume: v !== null,
                tenu: i === ligneChoisie && k === colonneChoisie,
                croix: i === ligneChoisie || k === colonneChoisie,
              },
            ]}
            style:--force={v === null ? undefined : `${(0.1 + (Math.abs(v) / 100) * 0.24) * 100}%`}
            aria-label={T.grille.croisement(nomLigne(source), c.groupe, c.nom) +
              (v === null ? '' : T.grille.valeur(ecrire(R, v).texte))}
            aria-pressed={v !== null}
            tabindex={entree === `${i} ${k}` ? 0 : -1}
            data-case="{i} {k}"
            data-pad="{source} {c.id}"
            onpointerdown={(e) => appuyer(e, source, c.id)}
            onpointermove={bouger}
            onpointerup={lever}
            onpointercancel={() => (appui = null)}
            onclick={(e) => cliquer(e, source, c.id)}
            ondblclick={(e) => {
              if (!e.altKey) ouvrirSaisie(source, c.id);
            }}
            onkeydown={(e) => touche(e, i, k)}
            onwheel={(e) => molette(e, source, c.id)}
          >
            {#if v !== null}
              <span class="valeur">{courte(v)}</span>
              <span class="barre">
                <span style:left="{v > 0 ? 50 : 50 - Math.abs(v) / 2}%" style:width="{Math.abs(v) / 2}%"></span>
              </span>
            {/if}
          </div>
          {#if saisie?.source === source && saisie.cible === c.id && v !== null}
            <span class="saisie">
              <Saisie
                r={R}
                valeur={v}
                poser={(x) => {
                  const rang = placeDuFil(fils, source, c.id);
                  if (rang !== null) atelier.regler({ tranche, rang, id: 'fil.quantite' }, x, nouveauGeste());
                }}
                fermer={(rendre) => {
                  saisie = null;
                  if (rendre) pad(i, k)?.focus();
                }}
              />
            </span>
          {/if}
        </span>
      {/each}
    </div>
  {/each}
  {#if ailleurs.length > 0}
    <div class="ailleurs" role="group" aria-label={T.grille.ailleursNom}>
      <span class="compte">{T.grille.ailleurs(ailleurs.length)}</span>
      {#each ailleurs as f (f.rang)}
        <button
          type="button"
          class={{ ici: selection.source === f.fil.source && selection.cible === f.fil.cible }}
          onclick={() => choisir(f.fil.source, f.fil.cible)}
        >
          {chipDeFil(f)}
        </button>
      {/each}
    </div>
  {/if}
</section>

<style>
  .grille {
    position: relative;
    flex: 1;
    min-height: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 10px 14px 12px;
    border-radius: 11px;
    background: var(--panneau);
    box-shadow: inset 0 1px 0 var(--filet);
  }
  .volet {
    position: absolute;
    left: 12px;
    top: 12px;
  }
  .groupes,
  .noms,
  .ligne {
    display: flex;
    flex: none;
    align-items: center;
  }
  .noms {
    padding: 3px 0 1px;
  }
  .marge,
  .source {
    width: 142px;
    flex: none;
  }
  .groupe {
    flex: 1 1 0;
    min-width: 0;
    margin-left: 9px;
    padding: 5px 0 4px;
    border-bottom: 1px solid var(--bord);
    font-size: 11px;
    line-height: 14px;
    font-weight: 650;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    white-space: nowrap;
    color: var(--piste);
  }
  .colonne {
    flex: 1 1 0;
    min-width: 0;
    margin-left: 4px;
    text-align: center;
    white-space: nowrap;
    font-size: 12px;
    line-height: 15px;
    font-weight: 500;
    color: var(--legende);
  }
  .colonne.premiere,
  .case.premiere {
    margin-left: 9px;
  }
  .colonne.ici {
    font-weight: 650;
    color: var(--blanc);
  }
  .ligne {
    flex: 0 1 25px;
    min-height: 0;
    align-items: stretch;
  }
  .source {
    display: flex;
    align-items: center;
    gap: 9px;
    font-size: 13px;
    font-weight: 550;
    color: var(--texte);
  }
  .source.ici {
    font-weight: 650;
    color: var(--blanc);
  }
  .icone {
    width: 34px;
    flex: none;
    display: flex;
    justify-content: center;
    font-size: 12px;
    font-weight: 700;
    color: var(--citron);
  }
  .nom {
    white-space: nowrap;
  }
  .case {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    margin-left: 4px;
    display: flex;
  }
  .pad {
    position: relative;
    flex: 1;
    min-width: 0;
    height: 100%;
    box-sizing: border-box;
    display: flex;
    justify-content: center;
    padding: 4px 0 0;
    border-radius: 5px;
    background: color-mix(in srgb, var(--ecran) 55%, var(--panneau));
    touch-action: none;
    user-select: none;
    overflow: hidden;
  }
  .pad.croix {
    background: color-mix(in srgb, var(--blanc) 8.5%, var(--panneau));
  }
  .pad.allume {
    background: color-mix(in srgb, var(--citron) var(--force), var(--panneau));
  }
  .pad:hover {
    box-shadow: inset 0 0 0 1px var(--creux);
  }
  .pad.tenu {
    box-shadow: inset 0 0 0 1.5px var(--blanc);
  }
  .valeur {
    font-size: 12px;
    line-height: 13px;
    font-weight: 650;
    color: var(--citron);
  }
  .barre {
    position: absolute;
    left: 7px;
    right: 7px;
    bottom: 3px;
    height: 2px;
    border-radius: 1px;
    background: color-mix(in srgb, var(--citron) 30%, var(--panneau));
  }
  .barre span {
    position: absolute;
    top: 0;
    height: 2px;
    border-radius: 1px;
    background: var(--citron);
  }
  .saisie {
    position: absolute;
    left: 50%;
    top: 0;
    bottom: 0;
    width: 62px;
    transform: translateX(-50%);
    z-index: 1;
  }
  .ailleurs {
    display: flex;
    flex: none;
    align-items: center;
    gap: 6px;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;
    font-size: 12px;
    color: var(--legende);
  }
  .compte {
    width: 136px;
    flex: none;
  }
  .ailleurs button {
    flex: none;
    height: 20px;
    padding: 0 8px;
    border-radius: 5px;
    background: var(--releve);
    white-space: nowrap;
    font-size: 12px;
    font-weight: 600;
    color: var(--texte);
  }
  .ailleurs button.ici {
    box-shadow: inset 0 0 0 1.5px var(--blanc);
  }
  /* Une fenêtre basse : les en-têtes se serrent, les lignes gardent leur place. */
  @media (max-height: 860px) {
    .groupe {
      padding: 0 0 2px;
    }
    .noms {
      padding: 0;
    }
    .pad {
      padding-top: 1px;
    }
    .barre {
      bottom: 1px;
    }
  }
  /* Une fenêtre étroite : seize noms de colonnes tiennent encore côte à côte. */
  @media (max-width: 1300px) {
    .grille {
      padding-inline: 8px;
    }
    .volet {
      left: 8px;
    }
    .colonne {
      font-size: 10.5px;
    }
    .colonne,
    .case {
      margin-left: 3px;
    }
    .colonne.premiere,
    .case.premiere,
    .groupe {
      margin-left: 6px;
    }
  }
</style>

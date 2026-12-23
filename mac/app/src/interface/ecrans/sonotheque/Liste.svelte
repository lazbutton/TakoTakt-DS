<script lang="ts">
  // La liste des sons : la recherche, une ligne par son (nom, forme, ce qu'on en dit, DS). Un clic ou les flèches
  // font entendre un son sans le charger ; Entrée ou un double clic le chargent ; Échap rend celui de la piste.
  // Seules les lignes en vue sont dessinées : deux cents sons défilent sans à-coup.
  import { tick, untrack } from 'svelte';

  import { Bouton, Recherche } from '../../composants';
  import { SONOTHEQUE } from '../../textes/sonotheque';
  import type { Entree } from './catalogue';
  import { dessinForme, FORME } from './forme';
  import { sonotheque as s } from './sonotheque.svelte';

  const T = SONOTHEQUE.liste;
  const E = SONOTHEQUE.ecoute;

  /** La ligne et son trait ; la hauteur des titres, collés en haut ; combien on en dessine de plus. */
  const LIGNE = 34;
  const TITRES = 22;
  const AVANCE = 4;

  let defile = $state<HTMLElement>();
  let haut = $state(0);
  let depuis = $state(0);
  /** La ligne que les flèches tiennent. */
  let tenue = $state<string | null>(null);
  let aEffacer = $state<string | null>(null);

  const liste = $derived(s.liste);
  const autour = $derived(s.autour?.son.id ?? null);
  /** Le rang de la ligne qu'on regarde : elle n'a pas de trait, celles d'après remontent d'un point. */
  const rang = $derived(autour === null ? -1 : liste.findIndex((e) => e.son.id === autour));
  const place = (i: number): number => i * LIGNE - (rang >= 0 && i > rang ? 1 : 0);
  const debut = $derived(Math.max(0, Math.floor(depuis / LIGNE) - AVANCE));
  /** La hauteur où l'on voit des lignes. */
  const vue = $derived(Math.max(0, haut - TITRES));
  const fin = $derived(Math.min(liste.length, debut + Math.ceil(vue / LIGNE) + 2 * AVANCE + 1));
  /** Celle qu'on atteint par Tab : celle que les flèches tiennent, sinon celle qu'on regarde, sinon la première. */
  const prise = $derived(
    [tenue, autour].find((id) => id !== null && liste.some((e) => e.son.id === id)) ?? liste[0]?.son.id ?? null,
  );
  // La ligne prise est toujours dessinée : on ne perd pas le focus en faisant défiler.
  const visibles = $derived.by(() => {
    const l = liste.slice(debut, fin).map((e, k) => ({ e, i: debut + k }));
    const i = liste.findIndex((e) => e.son.id === prise);
    const e = liste[i];
    if (e !== undefined && (i < debut || i >= fin)) l.push({ e, i });
    return l;
  });

  /** Met la ligne en vue, sans toucher au défilement si elle y est. */
  export function montrer(id: string | null = autour): void {
    const i = liste.findIndex((e) => e.son.id === id);
    if (i < 0 || defile === undefined) return;
    const y = i * LIGNE;
    if (y < defile.scrollTop) defile.scrollTop = y;
    else if (y + LIGNE > defile.scrollTop + vue) defile.scrollTop = y + LIGNE - vue;
    depuis = defile.scrollTop;
  }

  // Un autre son sous les yeux (l'en-tête, la carte, une autre piste) : sa ligne vient en vue.
  $effect(() => {
    const id = autour;
    untrack(() => void tick().then(() => montrer(id)));
  });
  // Un autre filtre, une autre recherche : on repart du haut, ou de la ligne qu'on regarde.
  $effect(() => {
    void [s.recherche, s.famille, s.voisinage, s.origines, s.caracteres, s.kits];
    untrack(() => {
      if (defile !== undefined) defile.scrollTop = 0;
      depuis = 0;
      aEffacer = null;
      void tick().then(() => montrer());
    });
  });

  async function aller(i: number): Promise<void> {
    const e = liste[Math.max(0, Math.min(liste.length - 1, i))];
    if (e === undefined) return;
    tenue = e.son.id;
    aEffacer = null;
    montrer(e.son.id);
    void s.ecouter(e);
    await tick();
    defile?.querySelector<HTMLElement>(`[data-son="${CSS.escape(e.son.id)}"]`)?.focus();
  }

  function touche(ev: KeyboardEvent, e: Entree, i: number): void {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    // Les boutons de la ligne ont leurs propres touches.
    if (ev.target !== ev.currentTarget && ev.key !== 'Escape') return;
    const page = Math.max(1, Math.floor(vue / LIGNE) - 1);
    const vers: Readonly<Record<string, number>> = {
      ArrowDown: i + 1,
      ArrowUp: i - 1,
      PageDown: i + page,
      PageUp: i - page,
      Home: 0,
      End: liste.length - 1,
    };
    const cible = vers[ev.key];
    if (cible !== undefined) {
      ev.preventDefault();
      void aller(cible);
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      tenue = e.son.id;
      void s.charger(e);
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      aEffacer = null;
      s.rendre();
    } else if ((ev.key === 'Delete' || ev.key === 'Backspace') && e.origine === 'miens') {
      ev.preventDefault();
      effacer(e.son.id);
    }
  }

  /** Un premier coup demande, le second efface. */
  function effacer(id: string): void {
    if (aEffacer !== id) aEffacer = id;
    else {
      aEffacer = null;
      s.effacer(id);
    }
  }

  function cliquer(ev: MouseEvent, e: Entree): void {
    if (ev.target instanceof Element && ev.target.closest('button') !== null) return;
    tenue = e.son.id;
    aEffacer = null;
    if (ev.detail >= 2) void s.charger(e);
    else void s.ecouter(e);
  }

  function basculerPousse(e: Entree): void {
    const oui = !s.estPousse(e);
    s.choisirPousse(e, oui);
    tenue = e.son.id;
    void s.ecouter(e);
  }

  const vide = $derived(
    liste.length > 0 ? '' : s.kits ? T.pasDeKit : s.origines.join() === 'miens' ? T.rienAMoi : T.rien,
  );
</script>

<section class="liste" aria-label={T.nom}>
  <Recherche texte={s.recherche} chercher={(t) => (s.recherche = t)} etiquette={T.chercher} exemple={T.exemple} />
  <div
    class="grille"
    role="grid"
    aria-label={T.nom}
    aria-rowcount={liste.length + 1}
    bind:this={defile}
    bind:clientHeight={haut}
    onscroll={(e) => (depuis = e.currentTarget.scrollTop)}
  >
    <div class="tetes" role="row" aria-rowindex="1">
      <span role="columnheader">{T.colonnes.son}</span>
      <span role="columnheader">{T.colonnes.forme}</span>
      <span role="columnheader">{T.colonnes.caractere}</span>
      <span></span>
    </div>
    <div class="tout" role="rowgroup" style:height="{liste.length * LIGNE}px">
      {#each visibles as { e, i } (e.son.id)}
        {const ici = $derived(e.son.id === autour)}
        <div
          class={['ligne', { ici }]}
          role="row"
          aria-rowindex={i + 2}
          aria-selected={ici}
          aria-label={e.son.nom}
          data-son={e.son.id}
          tabindex={e.son.id === prise ? 0 : -1}
          style:top="{place(i)}px"
          onclick={(ev) => cliquer(ev, e)}
          onkeydown={(ev) => touche(ev, e, i)}
        >
          <span class="nom" role="gridcell">{e.son.nom}</span>
          <span class="forme" role="gridcell">
            <svg viewBox="0 0 {FORME.largeur} {FORME.hauteur}" preserveAspectRatio="none" aria-hidden="true">
              <path d={dessinForme(e.son.forme)} />
            </svg>
          </span>
          <span class="caractere" role="gridcell">{e.son.description}</span>
          <span class="marque" role="gridcell">
            {#if e.origine === 'miens'}
              <button
                type="button"
                class={['effacer', { sur: aEffacer === e.son.id }]}
                aria-label={T.effacer(e.son.nom)}
                tabindex="-1"
                onclick={() => effacer(e.son.id)}
              >
                {aEffacer === e.son.id ? T.confirmer : '×'}
              </button>
            {:else if e.pousse !== null}
              <button
                type="button"
                class={['badge', { pousse: s.estPousse(e) }]}
                aria-label={T.ecouterPousse(e.son.nom)}
                aria-pressed={s.estPousse(e)}
                tabindex={e.son.id === prise ? 0 : -1}
                onclick={() => basculerPousse(e)}
              >
                {s.estPousse(e) ? T.pousse : e.origine === 'ds' ? T.ds : T.pousse}
              </button>
            {:else if e.origine === 'ds'}
              <span class="badge">{T.ds}</span>
            {/if}
          </span>
        </div>
      {/each}
    </div>
    {#if vide !== ''}<p>{vide}</p>{/if}
  </div>
  {#if s.ecoute !== null}
    <div class="bandeau" role="status">
      <span>{E.bandeau(s.ecoute.nom)}</span>
      <Bouton hauteur={28} corps={12} plein onclick={() => s.chargerEcoute()}>{E.charger}</Bouton>
      <Bouton hauteur={28} corps={12} onclick={() => s.rendre()}>{E.rendre}</Bouton>
    </div>
  {/if}
</section>

<style>
  .liste {
    min-width: 0;
    min-height: 0;
    flex: 440 1 440px;
    box-sizing: border-box;
    padding: 10px 10px 0;
    border-radius: 11px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    overflow: hidden;
    background: var(--panneau);
    box-shadow: inset 0 1px 0 var(--filet);
  }
  /* La barre de défilement prend la marge : les colonnes gardent leur largeur. */
  .grille {
    flex: 1;
    min-height: 0;
    margin-right: -8px;
    padding-right: 2px;
    overflow-y: scroll;
  }
  .grille::-webkit-scrollbar {
    width: 6px;
  }
  .grille::-webkit-scrollbar-thumb {
    border-radius: 3px;
    background: var(--creux);
  }
  .tetes,
  .ligne {
    display: grid;
    grid-template-columns: 38% 22% 28% 12%;
    align-items: center;
  }
  .tetes {
    position: sticky;
    top: 0;
    z-index: 1;
    box-sizing: border-box;
    height: 22px;
    background: var(--panneau);
    padding-bottom: 7px;
    font-size: 11px;
    line-height: 14px;
    font-weight: 600;
    color: var(--legende);
    border-bottom: 1px solid var(--filet);
  }
  .tetes > span {
    padding-left: 6px;
  }
  .tetes > span:first-child {
    padding-left: 12px;
  }
  .tout {
    position: relative;
  }
  .ligne {
    position: absolute;
    left: 0;
    right: 0;
    height: 34px;
    box-sizing: border-box;
    border-bottom: 1px solid color-mix(in srgb, var(--filet) 70%, var(--panneau));
    cursor: pointer;
    white-space: nowrap;
  }
  .ligne:hover {
    background: color-mix(in srgb, var(--releve) 50%, var(--panneau));
  }
  .ligne.ici {
    height: 33px;
    border-bottom: 0;
    border-radius: 8px;
    background: color-mix(in srgb, var(--piste) 26%, var(--panneau));
  }
  .ligne:focus-visible {
    outline: 1.5px solid var(--blanc);
    outline-offset: -2px;
    border-radius: 8px;
  }
  .nom {
    min-width: 0;
    padding-left: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 14px;
    font-weight: 600;
  }
  .ici .nom {
    color: var(--blanc);
  }
  .forme {
    display: flex;
    padding: 0 6px;
  }
  .forme svg {
    width: 100%;
    max-width: 78px;
    height: 18px;
    fill: color-mix(in srgb, var(--piste) 50%, var(--panneau));
  }
  .ici .forme svg {
    fill: var(--piste);
  }
  .caractere {
    min-width: 0;
    padding: 0 6px;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12px;
    color: var(--legende);
  }
  .ici .caractere {
    color: var(--second);
  }
  .marque {
    display: flex;
    justify-content: flex-end;
    /* « DS » sur la ligne du nom, comme sur la maquette, et non au milieu de la ligne. */
    padding: 5px 10px 0 0;
  }
  .badge {
    position: relative;
    padding: 1px 6px;
    border-radius: 5px;
    font-size: 11px;
    line-height: 14px;
    font-weight: 700;
    color: var(--second);
    box-shadow: inset 0 0 0 1.2px var(--creux);
  }
  /* La cible est plus haute que le mot. */
  button.badge::after,
  .effacer::after {
    content: '';
    position: absolute;
    inset: -7px -4px;
  }
  button.badge:hover {
    background: var(--survol);
  }
  .badge.pousse {
    background: var(--piste);
    color: var(--encre);
    box-shadow: none;
  }
  .effacer {
    position: relative;
    padding: 1px 6px;
    border-radius: 5px;
    font-size: 11px;
    line-height: 15px;
    font-weight: 700;
    color: var(--legende);
  }
  .effacer:hover {
    background: var(--survol);
  }
  .effacer.sur {
    background: var(--rouge);
    color: var(--encre);
  }
  p {
    margin: 24px 12px;
    font-size: 13px;
    color: var(--legende);
  }
  .bandeau {
    flex: none;
    margin: 0 -10px;
    padding: 8px 10px;
    display: flex;
    align-items: center;
    gap: 8px;
    border-top: 1px solid var(--filet);
    background: color-mix(in srgb, var(--piste) 14%, var(--panneau));
    white-space: nowrap;
  }
  .bandeau span {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    font-weight: 600;
  }
</style>

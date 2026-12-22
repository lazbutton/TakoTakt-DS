<script lang="ts">
  // Les huit fûts et leurs soixante-quatre pas (grille_batterie de la maquette). Toucher un pas le pose ou
  // l'ôte ; glisser de haut en bas règle sa vélocité, de côté peint ou efface la rangée ; clic droit, sa
  // chance et son roulement. Au clavier : les flèches, Entrée, Suppr, + et − (la vélocité ; avec Maj, les
  // flèches haut et bas la règlent finement). Un geste, une annulation.
  import { NOMBRES, NOMS_MODELES, reglage, type IdReglage } from '../../../gen/registre';
  import { BATTERIE, valeurParmi } from '../../../modele';
  import { Menu, nouveauGeste, Voyant } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { BATTERIE_TEXTES } from '../../textes/batterie';
  import { choix } from './choix.svelte';
  import { batterieDe, colonneJouee, frappeAllumee, joue, modeleDe, nomDuFut, poserFrappe, rangFrappe } from './fut';

  const T = BATTERIE_TEXTES.grille;
  const SEUIL = 3;
  const piste = $derived(batterieDe(atelier.projet));
  const longueur = $derived(valeurParmi(piste.motif, reglage('motif.longueur')));
  const division = $derived(valeurParmi(piste.motif, reglage('motif.division')));
  const colonne = $derived.by(() => {
    const p = atelier.magasin.position;
    if (p === null || p.lecture !== 1 || atelier.ecoute !== null) return -1;
    return colonneJouee(p.pas_morceau, division, longueur);
  });

  const colonnes = Array.from({ length: NOMBRES.pas }, (_, k) => k);
  const rangees = $derived(
    Array.from({ length: NOMBRES.futs }, (_, f) => {
      const fut = piste.futs[f];
      const reglages = fut?.reglages ?? {};
      const coupe = atelier.valeur({ tranche: BATTERIE, rang: f, id: 'fut_jeu.muet' }) !== 0;
      const frappes = fut?.frappes ?? [];
      return {
        f,
        nom: nomDuFut(f),
        modele: NOMS_MODELES[nomDuFut(f)]?.[modeleDe(reglages)] ?? '',
        coupe,
        tue: atelier.futsEntendus[f] === false,
        vide: !frappes.slice(0, longueur).some(joue),
        cellules: colonnes.map((k) => {
          const p = frappes[k % longueur];
          const v = p?.reglages ?? {};
          const allumee = joue(p);
          const velocite = valeurParmi(v, reglage('frappe.velocite'));
          const chance = valeurParmi(v, reglage('frappe.chance'));
          const roulement = valeurParmi(v, reglage('frappe.roulement'));
          const details = allumee
            ? [
                T.velocite(velocite),
                chance < 100 ? T.chance(chance) : '',
                roulement > 1 ? T.roulement(roulement) : '',
              ].filter((t) => t !== '')
            : [];
          return {
            k,
            allumee,
            velocite,
            chance,
            creuse: allumee && chance < 100,
            roulement,
            reprise: k >= longueur,
            haut: Math.round(4 + (13 * velocite) / 127),
            nom: [T.pas(nomDuFut(f), k + 1), ...details].join(', '),
          };
        }),
      };
    }),
  );

  /** Le pas du motif que montre cette colonne. */
  const pasDe = (k: number): number => k % longueur;
  const frappe = (f: number, k: number) => piste.futs[f]?.frappes[pasDe(k)];
  const allumee = (f: number, k: number): boolean => joue(frappe(f, k));
  const velocite = (f: number, k: number): number =>
    valeurParmi(frappe(f, k)?.reglages ?? {}, reglage('frappe.velocite'));

  function allumer(f: number, k: number, oui: boolean, geste: number): void {
    const p = frappe(f, k);
    if (p === undefined || joue(p) === oui) return;
    atelier.faire(poserFrappe(f, pasDe(k), frappeAllumee(p, oui)), geste);
  }
  function regler(f: number, k: number, id: IdReglage, v: number, geste: number): void {
    atelier.regler({ tranche: BATTERIE, rang: rangFrappe(f, pasDe(k)), id }, v, geste);
  }

  function frapper(f: number): void {
    choix.fut = f;
    if (atelier.joue) return;
    atelier.jeu.frapper(f, 100);
    atelier.jeu.lever(f);
  }

  // La souris et le doigt

  interface Trait {
    f: number;
    k: number;
    x: number;
    y: number;
    geste: number;
    /** Ce qu'il y avait sous le doigt. */
    posee: boolean;
    velocite: number;
    sens: 'attend' | 'vertical' | 'peint';
  }
  let trait: Trait | null = null;

  function place(cible: Element | null): { f: number; k: number; el: HTMLElement } | null {
    const el = cible?.closest<HTMLElement>('[data-k]');
    if (el === null || el === undefined) return null;
    return { f: Number(el.dataset.f), k: Number(el.dataset.k), el };
  }

  function appuyer(e: PointerEvent): void {
    if (e.button !== 0) return;
    const p = place(e.target as Element);
    if (p === null) return;
    e.preventDefault();
    p.el.focus();
    grille?.setPointerCapture(e.pointerId);
    const posee = allumee(p.f, p.k);
    trait = {
      f: p.f,
      k: p.k,
      x: e.clientX,
      y: e.clientY,
      geste: nouveauGeste(),
      posee,
      velocite: velocite(p.f, p.k),
      sens: 'attend',
    };
    choix.fut = p.f;
    // Un pas vide se pose tout de suite ; un pas posé ne s'ôte qu'au relâchement, s'il n'a pas bougé.
    if (!posee) allumer(p.f, p.k, true, trait.geste);
  }

  function bouger(e: PointerEvent): void {
    if (trait === null) return;
    const [dx, dy] = [e.clientX - trait.x, e.clientY - trait.y];
    if (trait.sens === 'attend') {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SEUIL) return;
      trait.sens = Math.abs(dy) > Math.abs(dx) ? 'vertical' : 'peint';
      if (trait.sens === 'peint' && trait.posee) allumer(trait.f, trait.k, false, trait.geste);
    }
    if (trait.sens === 'vertical') {
      const v = Math.min(127, Math.max(1, Math.round(trait.velocite - dy * 1.5)));
      regler(trait.f, trait.k, 'frappe.velocite', v, trait.geste);
    } else {
      // De côté : la rangée d'où l'on est parti, même si la main tremble.
      const p = place(document.elementFromPoint(e.clientX, trait.y));
      if (p !== null && p.f === trait.f) allumer(p.f, p.k, !trait.posee, trait.geste);
    }
  }

  function lever(e: PointerEvent): void {
    if (trait !== null && e.type === 'pointerup' && trait.posee && trait.sens === 'attend')
      allumer(trait.f, trait.k, false, trait.geste);
    trait = null;
  }

  // Le clavier

  let tenue = $state({ f: 0, k: 0 });
  let grille: HTMLElement | undefined = $state();
  /** La touche tenue qui règle la vélocité : un seul geste tant qu'elle reste enfoncée. */
  let geste = 0;

  function aller(f: number, k: number): void {
    tenue = { f, k };
    choix.fut = f;
    grille?.querySelector<HTMLElement>(`[data-f="${f}"][data-k="${k}"]`)?.focus();
  }

  function touche(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const p = place(e.target as Element);
    if (p === null) return;
    const { f, k } = p;
    const vers: Partial<Record<string, readonly [number, number]>> = {
      ArrowLeft: [f, Math.max(k - 1, 0)],
      ArrowRight: [f, Math.min(k + 1, NOMBRES.pas - 1)],
      ArrowUp: [Math.max(f - 1, 0), k],
      ArrowDown: [Math.min(f + 1, NOMBRES.futs - 1), k],
      Home: [f, 0],
      End: [f, NOMBRES.pas - 1],
    };
    // La vélocité : + et −, de huit ; Maj et les flèches haut et bas, d'une (quel que soit le clavier).
    const haut = e.key === '+' || e.key === '=' || (e.shiftKey && e.key === 'ArrowUp');
    const bas = e.key === '-' || e.key === '_' || (e.shiftKey && e.key === 'ArrowDown');
    const but = vers[e.key];
    if (haut || bas) {
      if (!e.repeat) geste = nouveauGeste();
      const de = e.key.startsWith('Arrow') ? 1 : 8;
      if (allumee(f, k))
        regler(f, k, 'frappe.velocite', Math.min(127, Math.max(1, velocite(f, k) + (haut ? de : -de))), geste);
    } else if (but !== undefined) aller(...but);
    else if (e.key === 'Enter') {
      if (!e.repeat) allumer(f, k, !allumee(f, k), nouveauGeste());
    } else if (e.key === 'Delete' || e.key === 'Backspace') allumer(f, k, false, nouveauGeste());
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  /** Les pas sont des boutons ; la grille les écoute tous. */
  function ecouter(el: HTMLDivElement): () => void {
    const fin = new AbortController();
    const options = { signal: fin.signal };
    el.addEventListener('pointerdown', appuyer, options);
    el.addEventListener('pointermove', bouger, options);
    el.addEventListener('pointerup', lever, options);
    el.addEventListener('pointercancel', lever, options);
    el.addEventListener('keydown', touche, options);
    el.addEventListener('contextmenu', ouvrirMenu, options);
    return () => fin.abort();
  }

  // Le menu d'un pas : sa chance et son roulement

  const CHANCES = [100, 75, 50, 25];
  let menu = $state.raw<{ f: number; k: number; ancre: HTMLElement } | null>(null);
  const choisi = $derived(
    menu === null ? -1 : CHANCES.indexOf(valeurParmi(frappe(menu.f, menu.k)?.reglages ?? {}, reglage('frappe.chance'))),
  );

  function ouvrirMenu(e: MouseEvent): void {
    const p = place(e.target as Element);
    if (p === null) return;
    e.preventDefault();
    trait = null;
    p.el.focus();
    menu = { f: p.f, k: p.k, ancre: p.el };
  }
  function choisirAuMenu(rang: number): void {
    if (menu === null) return;
    const { f, k } = menu;
    const g = nouveauGeste();
    allumer(f, k, true, g);
    const chance = CHANCES[rang];
    if (chance !== undefined) regler(f, k, 'frappe.chance', chance, g);
    else regler(f, k, 'frappe.roulement', rang - CHANCES.length + 1, g);
  }
  function fermerMenu(rendre: boolean): void {
    if (rendre) menu?.ancre.focus();
    menu = null;
  }

  function couper(f: number): void {
    const adresse = { tranche: BATTERIE, rang: f, id: 'fut_jeu.muet' } as const;
    atelier.regler(adresse, atelier.valeur(adresse) === 0 ? 1 : 0);
  }
</script>

<section>
  <div bind:this={grille} class="grille" role="group" aria-label={T.nom} {@attach ecouter}>
    {#each rangees as r (r.f)}
      <div class={['rangee', { ici: r.f === choix.fut, coupe: r.tue }]}>
        <div class="fut">
          <button
            type="button"
            class="voyant"
            aria-label={T.couper(r.nom)}
            aria-pressed={r.coupe}
            onclick={() => couper(r.f)}
          >
            <Voyant allume={!r.tue && !r.vide} taille={7} />
          </button>
          <button
            type="button"
            class="nom"
            aria-label={T.futs(r.nom, r.modele)}
            aria-pressed={r.f === choix.fut}
            onclick={() => frapper(r.f)}
          >
            <span>{r.nom}</span>
            <small>{r.modele}</small>
          </button>
        </div>
        {#each r.cellules as c (c.k)}
          <div
            role="button"
            tabindex={tenue.f === r.f && tenue.k === c.k ? 0 : -1}
            class={[
              'pas',
              {
                allumee: c.allumee,
                creuse: c.creuse,
                sombre: Math.floor(c.k / 4) % 2 === 1,
                lecture: c.k === colonne,
                reprise: c.reprise,
                temps: c.k % 4 === 0,
                mesure: c.k % 16 === 0,
              },
            ]}
            data-f={r.f}
            data-k={c.k}
            data-roulement={c.allumee && c.roulement > 1 ? c.roulement : undefined}
            aria-label={c.nom}
            aria-pressed={c.allumee}
            onfocus={() => (tenue = { f: r.f, k: c.k })}
          >
            {#if c.allumee}<i style:height="{c.creuse ? c.haut - 2 : c.haut}px"></i>{/if}
          </div>
        {/each}
      </div>
    {/each}
  </div>
</section>

{#if menu !== null}
  <Menu
    etiquette={T.menu(nomDuFut(menu.f), menu.k + 1)}
    options={T.options}
    {choisi}
    traits={[CHANCES.length]}
    ancre={menu.ancre}
    choisir={choisirAuMenu}
    fermer={fermerMenu}
  />
{/if}

<style>
  section {
    flex: 1;
    min-height: 0;
    display: flex;
    padding: 7px 12px 7px 6px;
    border-radius: 11px;
    background: var(--panneau);
    box-shadow: inset 0 1px 0 var(--filet);
  }
  .grille {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    touch-action: none;
    user-select: none;
  }
  .rangee {
    display: flex;
    align-items: center;
    height: 23px;
    min-height: 0;
    flex: 0 1 23px;
  }
  .fut {
    display: flex;
    align-items: center;
    flex: none;
    width: 150px;
    height: 100%;
    margin-right: 8px;
    border-radius: 6px;
  }
  .ici .fut {
    background: color-mix(in srgb, var(--piste) 28%, var(--panneau));
  }
  /* Sept points de voyant, vingt-quatre à viser. */
  .voyant {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 24px;
    height: 100%;
    padding: 0 0 0 3px;
  }
  .nom {
    display: flex;
    align-items: baseline;
    gap: 7px;
    flex: 1;
    min-width: 0;
    height: 100%;
    line-height: 23px;
    white-space: nowrap;
    overflow: hidden;
  }
  .nom span {
    font-size: 13px;
    font-weight: 620;
    color: var(--texte);
  }
  .ici .nom span {
    color: var(--blanc);
  }
  .nom small {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .ici .nom small {
    color: var(--second);
  }
  .pas {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    height: 20px;
    max-height: 100%;
    margin-left: 2px;
    border-radius: 3px;
    background: color-mix(in srgb, var(--ecran) 62%, var(--panneau));
  }
  .pas.temps {
    margin-left: 5px;
  }
  .pas.mesure {
    margin-left: 12px;
  }
  .pas.mesure[data-k='0'] {
    margin-left: 0;
  }
  .pas.sombre {
    background: color-mix(in srgb, var(--ecran) 30%, var(--panneau));
  }
  .pas.lecture {
    background: color-mix(in srgb, var(--vert) 30%, var(--panneau));
  }
  .pas:hover {
    box-shadow: inset 0 0 0 1px var(--eteint);
  }
  .pas:focus-visible {
    outline: 1.5px solid var(--blanc);
    outline-offset: 0;
  }
  i {
    position: absolute;
    left: 1.5px;
    right: 1.5px;
    bottom: 1.5px;
    max-height: calc(100% - 3px);
    border-radius: 2px;
    background: color-mix(in srgb, var(--piste) 62%, var(--panneau));
    pointer-events: none;
  }
  .ici i {
    background: var(--piste);
  }
  .creuse i {
    box-sizing: border-box;
    background: transparent;
    box-shadow: inset 0 0 0 1.3px color-mix(in srgb, var(--piste) 62%, var(--panneau));
  }
  .ici .creuse i {
    box-shadow: inset 0 0 0 1.3px var(--piste);
  }
  /* Le roulement : la barre coupée en autant de coups. */
  [data-roulement='2'] i {
    mask-image: linear-gradient(90deg, var(--nuit) 43%, transparent 43% 57%, var(--nuit) 57%);
  }
  [data-roulement='3'] i {
    mask-image: linear-gradient(
      90deg,
      var(--nuit) 27%,
      transparent 27% 37%,
      var(--nuit) 37% 63%,
      transparent 63% 73%,
      var(--nuit) 73%
    );
  }
  [data-roulement='4'] i {
    mask-image: repeating-linear-gradient(90deg, var(--nuit) 0 17.5%, transparent 17.5% 27.5%);
  }
  .coupe .pas,
  .pas.reprise i {
    opacity: 0.45;
  }
  @container batterie (max-width: 1100px) {
    .fut {
      width: 112px;
    }
    .nom small {
      display: none;
    }
  }
</style>

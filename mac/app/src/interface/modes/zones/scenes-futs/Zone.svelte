<script lang="ts">
  // Les scènes de la batterie, fût par fût (S323 ; lesScenes() d'outils/maquettes_batterie/suite.js), à la place de celles
  // des pistes : une case dit si le fût joue dans la scène, la tête d'une colonne le coupe partout, et l'énergie de chaque
  // scène se règle à côté d'elle. « ‹ Tracks » revient aux pistes. Les scènes elles-mêmes sont celles de la matrice
  // (scenes/matrice/Scene.svelte) : les lancer, leur durée, leur menu.
  import { auMorceau, BATTERIE } from '../../../../modele';
  import { Bouton, Cap, Carte, enTeinte, Glissiere, Icone, Pad, Repere } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { futs } from '../../../etat/futs.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { live } from '../../../etat/live.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { FUTS } from '../../../textes/futs';
  import { FUTS_ENERGIE } from '../../../textes/futs-energie';
  import { FUTS_LIVE as T } from '../../../textes/futs-live';
  import { JOUER } from '../../../textes/jouer';
  import { joueDans } from '../scenes/gestes';
  import { COLONNES, estCoupee, joueDansLaScene } from '../scenes/matrice/colonnes';
  import { basculerDansLaScene, couper, estEntendue, nombreDeScenes, nomDeScene } from '../scenes/matrice/gestes';
  import Scene from '../scenes/matrice/Scene.svelte';
  import { ECART, ENTRE, MARGE, placer, TETE } from './place';
  import { SCENES_A_L_ECRAN } from '../../../etendue';

  /** Les huit fûts de la batterie, comme colonnes de la matrice. */
  const LES_FUTS = COLONNES.filter((c) => c.fut !== null);
  const RANGS = Array.from({ length: SCENES_A_L_ECRAN }, (_, k) => k);

  // « Lire » lit les scènes à la suite, comme devant celles des pistes.
  $effect(() => atelier.menerLeMorceau());

  const p = $derived(placer(modes.taille.zones['scenes-futs'], modes.taille.grand));
  const n = $derived(nombreDeScenes());
  const moment = $derived(live.moment);
  const enCours = $derived(moment.quoi === 'arret' ? -1 : moment.scene);
  const entendus = $derived(LES_FUTS.map(estEntendue));
  const coupes = $derived(LES_FUTS.map((c) => estCoupee(atelier.projet, c)));

  /** Le pad où entrent les touches. */
  let ici = $state({ scene: 0, colonne: 0 });
  const entree = $derived({ scene: Math.min(ici.scene, n - 1), colonne: ici.colonne });
  let grille: HTMLElement | undefined = $state();

  function touche(e: KeyboardEvent, scene: number, colonne: number): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const c = LES_FUTS[colonne];
    if (e.key === 'Enter' && c !== undefined) {
      e.preventDefault();
      if (!e.repeat) basculerDansLaScene(c, scene);
      return;
    }
    const [dl, dc] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key] ?? [];
    if (dl === undefined || dc === undefined) return;
    e.preventDefault();
    const vers = [Math.min(Math.max(scene + dl, 0), n - 1), Math.min(Math.max(colonne + dc, 0), LES_FUTS.length - 1)];
    grille?.querySelector<HTMLElement>(`[data-case="${vers.join('-')}"]`)?.focus();
  }

  const energieDe = (scene: number): number => atelier.valeur(auMorceau('scene.energie', scene));
  const dite = (v: number): string => (v === 0 ? FUTS_ENERGIE.ecrit : FUTS_ENERGIE.signe(Math.round(v)));
</script>

<Carte souple marge="{MARGE}px">
  <div class="scenes" style:--ecart="{ECART}px">
    <div class="tete" style:height="{TETE}px">
      <Bouton
        icone="gauche"
        hauteur={30}
        corps={12}
        title={T.pistesDit}
        data-aide="futs-live-pistes"
        onclick={() => (futs.scenes = false)}
      >
        {T.pistes}
      </Bouton>
      <span class="icone" style={enTeinte(atelier.teinteDe(BATTERIE) ?? 'cyan')}>
        <Icone nom="grille" taille={17} epaisseur={1.8} />
      </span>
      <h2>{atelier.nomDe(BATTERIE)}</h2>
      <span class="dit">{T.sousTitre}</span>
    </div>

    <div class="rang tetes" style:top="{p.tetes}px">
      {#each LES_FUTS as c, f (f)}
        <button
          type="button"
          class={['fut', { muet: coupes[f], etroite: p.etroite }]}
          style={enTeinte(futs.teinte(f))}
          style:width="{p.colonne}px"
          aria-label={T.couper(FUTS.nom(f))}
          aria-pressed={coupes[f]}
          data-aide="futs-live-tete"
          data-tete={f}
          onclick={() => couper(c)}
        >
          {#if coupes[f]}<Icone nom="coupe" taille={12} />{:else}<span class="pastille"></span>{/if}
          <span>{FUTS.nom(f)}</span>
        </button>
      {/each}
    </div>
    <span class="titre" style:top="{p.tetes}px" style:left="{p.energie[0]}px"><Cap>{FUTS_ENERGIE.nom}</Cap></span>
    <span class="titre large" style:top="{p.tetes}px" style:left="{p.scenes[0]}px" style:width="{p.scenes[1]}px">
      <Cap>{JOUER.scenes.titre}</Cap>
      <span class="compte">{JOUER.scenes.compte(n, SCENES_A_L_ECRAN)}</span>
    </span>

    <div class="rangees" role="group" aria-label={T.grille} style:top="{p.rangees}px" bind:this={grille}>
      {#each RANGS as k (k)}
        {const muette = $derived(k < n && !joueDans(k, BATTERIE))}
        <div
          class={['rang', { muette }]}
          style:top="{k * (p.rangee + ENTRE)}px"
          style:height="{p.rangee}px"
          title={muette ? T.sansBatterie : undefined}
          data-rang={k}
        >
          {#each LES_FUTS as c, f (f)}
            {#if k < n}
              {const allume = $derived(joueDansLaScene(atelier.projet, c, k))}
              <span class="case" style={enTeinte(futs.teinte(f))} data-aide="futs-live-case">
                <Pad
                  garde
                  largeur={p.colonne}
                  hauteur={p.rangee}
                  rayon={9}
                  {allume}
                  force={k !== enCours ? 0.5 : entendus[f] === true ? 1 : 0.15}
                  fantome={k === enCours && !allume && entendus[f] === true && atelier.magasin.jouent !== null}
                  etiquette={T.joue(FUTS.nom(f), nomDeScene(k))}
                  data-case="{k}-{f}"
                  tabindex={k === entree.scene && f === entree.colonne ? 0 : -1}
                  onclick={() => basculerDansLaScene(c, k)}
                  onfocus={() => (ici = { scene: k, colonne: f })}
                  onkeydown={(e: KeyboardEvent) => touche(e, k, f)}
                />
              </span>
            {:else}
              <span class="vide" style:width="{p.colonne}px"></span>
            {/if}
          {/each}
          {#if k < n}
            {const v = $derived(energieDe(k))}
            <div
              class={['energie', { dite: v !== 0, enCours: k === enCours }]}
              style={enTeinte('citron')}
              style:left="{p.energie[0]}px"
              style:width="{p.energie[1]}px"
              data-aide="futs-live-scene"
              data-energie={k}
            >
              <Glissiere
                id="scene.energie"
                valeur={v}
                changer={(x, geste) => atelier.regler(auMorceau('scene.energie', k), x, geste)}
                largeur={p.energie[1]}
                centre
                etiquette={T.energieDe(nomDeScene(k))}
              />
              <span>{dite(v)}</span>
            </div>
          {/if}
          <div class="scene" style:left="{p.scenes[0]}px">
            <Scene rang={k} existe={k < n} largeur={p.scenes[1]} hauteur={p.rangee} />
          </div>
        </div>
      {/each}
      {#if lieux.manettes.reperes && lieux.manettes.apc}
        <span class="repere" style:width="{8 * p.colonne + 7 * ECART}px" style:height="{8 * p.rangee + 7 * ENTRE}px">
          <Repere texte={JOUER.manettes.pads} />
        </span>
      {/if}
    </div>
  </div>
</Carte>

<style>
  .scenes {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .tete {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    white-space: nowrap;
  }
  .icone {
    width: 32px;
    height: 32px;
    flex: none;
    margin-left: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    background: var(--piste);
    color: var(--encre);
  }
  h2 {
    margin: 0;
    font-size: 21px;
    font-weight: 730;
    letter-spacing: -0.015em;
    color: var(--blanc);
  }
  .dit {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    font-weight: 520;
    color: var(--legende);
  }
  .rang {
    position: absolute;
    left: 0;
    right: 0;
    display: flex;
    gap: var(--ecart);
  }
  .tetes {
    right: auto;
  }
  .fut {
    height: 30px;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 680;
    color: var(--texte);
  }
  .fut:hover {
    background: var(--releve);
  }
  .etroite {
    font-size: 11.5px;
  }
  .etroite .pastille {
    display: none;
  }
  /* Sans pastille, le nom porte la teinte du fût. */
  .etroite:not(.muet) {
    color: color-mix(in srgb, var(--piste) 75%, var(--blanc));
  }
  .etroite {
    gap: 3px;
  }
  .muet {
    color: var(--rouge);
  }
  .pastille {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--piste);
  }
  .titre {
    position: absolute;
    height: 30px;
    display: flex;
    align-items: center;
  }
  .large {
    justify-content: space-between;
  }
  .compte {
    font-size: 11px;
    font-weight: 520;
    color: var(--legende);
  }
  .rangees {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
  }
  .case {
    display: contents;
  }
  /* La batterie ne joue pas dans cette scène : ses fûts non plus. */
  .muette .case :global(*) {
    opacity: 0.45;
  }
  .vide {
    flex: none;
    border-radius: 9px;
    background: var(--ecran);
    opacity: 0.4;
  }
  .energie {
    position: absolute;
    top: 0;
    bottom: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 1px;
    font-size: 11px;
    font-weight: 560;
    color: var(--legende);
  }
  .energie:not(.dite) :global(.plein) {
    background: var(--discret);
  }
  .enCours {
    color: var(--second);
  }
  .scene {
    position: absolute;
    top: 0;
  }
  .repere {
    position: absolute;
    left: 0;
    top: 0;
    pointer-events: none;
  }
</style>

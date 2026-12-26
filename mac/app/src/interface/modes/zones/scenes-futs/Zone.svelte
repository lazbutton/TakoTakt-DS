<script lang="ts">
  // Le Live des fûts, à gauche (S323) : huit scènes par les huit fûts de la batterie. Une case dit si le fût joue dans la
  // scène, dans sa teinte ; la tête d'une colonne le coupe partout ; l'énergie de chaque scène se règle à côté d'elle. Une
  // scène, elle, est celle de tous (zones/scenes/matrice/Scene.svelte) : la lancer, sa durée, son menu. « ‹ Tracks » rend
  // les pistes. Les flèches vont de case en case.
  import { NOMBRES } from '../../../../gen/registre';
  import { auMorceau, BATTERIE } from '../../../../modele';
  import { Bouton, Cap, Carte, enTeinte, Icone, Pad, Repere } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { futs } from '../../../etat/futs.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { live } from '../../../etat/live.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { FUTS_LIVE as T } from '../../../textes/futs-live';
  import { JOUER } from '../../../textes/jouer';
  import Energie from '../futs/Energie.svelte';
  import { COLONNES as TOUTES, estCoupee, joueDansLaScene } from '../scenes/matrice/colonnes';
  import { basculerDansLaScene, couper, estEntendue, nombreDeScenes, nomDeScene } from '../scenes/matrice/gestes';
  import Scene from '../scenes/matrice/Scene.svelte';
  import TeteScenes from '../scenes/matrice/TeteScenes.svelte';
  import { COLONNES, ECART, ENTRE, MARGE, NOMS, placer, TETE } from './place';

  /** Les huit fûts, comme des colonnes de la matrice des pistes : mêmes réglages, mêmes gestes. */
  const LES_FUTS = TOUTES.filter((c) => c.fut !== null);

  // « Lire » lit les scènes à la suite tant qu'on est ici, comme devant les pistes.
  $effect(() => atelier.menerLeMorceau());

  const p = $derived(placer(modes.taille.zones['scenes-futs']));
  const n = $derived(nombreDeScenes());
  const moment = $derived(live.moment);
  const joue = $derived(moment.quoi !== 'arret');
  const entendus = $derived(LES_FUTS.map(estEntendue));
  const energieDe = (k: number): number => atelier.valeur(auMorceau('scene.energie', k));

  /** La case où entrent les touches. */
  let ici = $state({ scene: 0, fut: 0 });
  const entree = $derived({ scene: Math.min(ici.scene, n - 1), fut: ici.fut });
  let grille: HTMLElement | undefined = $state();

  function touche(e: KeyboardEvent, scene: number, fut: number): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const c = LES_FUTS[fut];
    if (e.key === 'Enter' && c !== undefined) {
      e.preventDefault();
      if (!e.repeat) basculerDansLaScene(c, scene);
      return;
    }
    const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (dx === 0 && dy === 0) return;
    e.preventDefault();
    const vers = [Math.min(Math.max(scene + dy, 0), n - 1), Math.min(Math.max(fut + dx, 0), LES_FUTS.length - 1)];
    const pad = grille?.querySelector(`[data-case="${vers.join('-')}"]`);
    if (pad instanceof HTMLElement) pad.focus();
  }
</script>

<Carte souple marge="{MARGE}px">
  <div class="scenes-futs">
    <div class="tete" style:height="{TETE}px">
      <span data-aide="futs-vers-les-pistes">
        <Bouton icone="gauche" hauteur={30} corps={12} title={T.versLesPistes} onclick={() => (futs.scenes = false)}>
          {T.pistes}
        </Bouton>
      </span>
      <span class="icone" style={enTeinte(atelier.teinteDe(BATTERIE) ?? 'cyan')}>
        <Icone nom="grille" taille={17} epaisseur={1.8} />
      </span>
      <h2>{atelier.nomDe(BATTERIE)}</h2>
      <span class="quoi">{T.quoi}</span>
    </div>

    <div class="noms" style:gap="{COLONNES}px" style:height="{NOMS}px">
      <div class="ligne" style:gap="{ECART}px">
        {#each LES_FUTS as c, f (c.rang)}
          {const coupe = $derived(estCoupee(atelier.projet, c))}
          <button
            type="button"
            class={['nom', { coupe, muet: entendus[f] === false }]}
            style={enTeinte(futs.teinte(f))}
            style:width="{p.colonne}px"
            aria-label={coupe ? T.rendre(c.nom) : T.couper(c.nom)}
            aria-pressed={coupe}
            data-aide="futs-scene-tete"
            onclick={() => couper(c)}
          >
            {#if coupe}<span class="m" aria-hidden="true">M</span>{:else}<span class="point"></span>{/if}
            <span>{c.nom}</span>
          </button>
        {/each}
      </div>
      <div class="titre" style:width="{p.energie}px"><Cap>{T.energie}</Cap></div>
      <TeteScenes {n} largeur={p.scenes} />
    </div>

    <div class="rangees" style:gap="{ENTRE}px" role="group" aria-label={T.matrice} bind:this={grille}>
      {#each { length: NOMBRES.scenes }, k (k)}
        {const enScene = $derived(joue && k === moment.scene)}
        <div class="rangee" style:gap="{COLONNES}px">
          <div class="ligne" style:gap="{ECART}px" data-aide={k < n ? 'futs-scene-case' : undefined}>
            {#each LES_FUTS as c, f (c.rang)}
              {#if k < n}
                {const allume = $derived(joueDansLaScene(atelier.projet, c, k))}
                <span class="case" style={enTeinte(futs.teinte(f))}>
                  <Pad
                    garde
                    largeur={p.colonne}
                    hauteur={p.rangee}
                    rayon={9}
                    {allume}
                    force={!enScene ? 0.5 : entendus[f] === true ? 1 : 0.15}
                    fantome={enScene && !allume && entendus[f] === true && atelier.magasin.jouent !== null}
                    etiquette={JOUER.matrice.joue(c.nom, k + 1, nomDeScene(k))}
                    data-case="{k}-{f}"
                    tabindex={k === entree.scene && f === entree.fut ? 0 : -1}
                    onclick={() => basculerDansLaScene(c, k)}
                    onfocus={() => (ici = { scene: k, fut: f })}
                    onkeydown={(e: KeyboardEvent) => touche(e, k, f)}
                  />
                </span>
              {:else}
                <span class="vide" style:width="{p.colonne}px" style:height="{p.rangee}px"></span>
              {/if}
            {/each}
          </div>
          <div class="energie" style:width="{p.energie}px" data-aide={k < n ? 'futs-scene-energie' : undefined}>
            {#if k < n}
              <Energie
                id="scene.energie"
                valeur={energieDe(k)}
                changer={(v, geste) => atelier.regler(auMorceau('scene.energie', k), v, geste)}
                largeur={p.energie}
                etiquette={T.energieDe(k + 1, nomDeScene(k))}
              />
              <span class={['dite', { ici: enScene }]}>{T.dite(energieDe(k))}</span>
            {/if}
          </div>
          <Scene rang={k} existe={k < n} largeur={p.scenes} hauteur={p.rangee} />
        </div>
      {/each}
      {#if lieux.manettes.reperes && lieux.manettes.apc}
        <span class="repere" style:width="{8 * p.colonne + 7 * ECART}px">
          <Repere texte={JOUER.manettes.pads} />
        </span>
      {/if}
    </div>
  </div>
</Carte>

<style>
  .scenes-futs {
    display: flex;
    flex-direction: column;
  }
  .tete {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 10px;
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
  .quoi {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    font-weight: 520;
    color: var(--legende);
  }
  .noms {
    display: flex;
    align-items: center;
    margin-bottom: 6px;
  }
  .ligne,
  .titre {
    display: flex;
    flex: none;
  }
  .nom {
    height: 28px;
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
  .nom:hover {
    background: var(--releve);
  }
  .muet {
    color: var(--discret);
  }
  .point {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--piste);
  }
  .muet .point {
    background: color-mix(in srgb, var(--piste) 35%, var(--facade));
  }
  .m {
    width: 16px;
    height: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 5px;
    background: var(--rouge);
    color: var(--encre);
    font-size: 10px;
    font-weight: 760;
  }
  .rangees {
    position: relative;
    display: flex;
    flex-direction: column;
  }
  .rangee {
    display: flex;
    align-items: center;
  }
  .case {
    display: contents;
  }
  .vide {
    flex: none;
    border-radius: 9px;
    background: var(--ecran);
    opacity: 0.4;
  }
  .energie {
    flex: none;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 1px;
  }
  .dite {
    font-size: 11px;
    font-weight: 560;
    white-space: nowrap;
    color: var(--legende);
  }
  .dite.ici {
    color: var(--second);
  }
  .repere {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    pointer-events: none;
  }
</style>

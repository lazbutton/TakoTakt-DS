<script lang="ts">
  // Jouer, en mode complet (jouer_complet() des maquettes) : à gauche le déroulé, les scènes en rangées et les treize
  // colonnes (les cinq pistes et les huit fûts), puis les treize faders ; à droite, où l'on en est, la scène choisie et
  // le live. La matrice, le général, le live et les gestes sont ceux de Jouer (lieux/jouer/), resserrés ici.
  //
  // Comme à Jouer, lire lit le morceau, scène après scène. Le mode d'emploi : LISEZMOI.md.
  import { Cap, Carte, Segments } from '../../composants/grille';
  import { atelier } from '../../etat/atelier.svelte';
  import { BANQUES, live } from '../../etat/live.svelte';
  import { nomDePiste } from '../../etat/vues';
  import { JOUER } from '../../textes/jouer';
  import { JOUER_COMPLET } from '../../textes/jouer-complet';
  import { COLONNES } from '../jouer/colonnes';
  import General from '../jouer/General.svelte';
  import Matrice from '../jouer/Matrice.svelte';
  import { Mesures } from '../jouer/mesures.svelte';
  import PanneauLive from '../jouer/PanneauLive.svelte';
  import Deroule from './Deroule.svelte';
  import EnCeMoment from './EnCeMoment.svelte';
  import { AVANT_FUTS, AVANT_SCENES, ECART, placer } from './place';
  import { rangDuChoix, type Choix } from './scene';
  import SceneChoisie from './SceneChoisie.svelte';
  import TrancheEtroite from './TrancheEtroite.svelte';

  const T = JOUER.faders;

  $effect(() => atelier.menerLeMorceau());
  const mesures = new Mesures();
  $effect(() => mesures.ecouter());

  // La scène choisie : celle qu'on a désignée, sinon celle qui suit.
  // $state.raw : ses scènes se comparent à celles du projet, objet par objet.
  let choix = $state.raw<Choix | null>(null);
  const choisie = $derived(rangDuChoix(atelier.projet, choix, live.moment.suivante ?? live.moment.scene));
  function choisir(rang: number): void {
    choix = { rang, scenes: atelier.projet.morceau.scenes };
  }
  // Le projet a changé : on reprend la choisie là où elle est à présent, pour la retrouver la fois d'après.
  $effect(() => {
    const scenes = atelier.projet.morceau.scenes;
    if (choix !== null && choix.scenes !== scenes) choix = { rang: choisie, scenes };
  });

  // La place à 1440 × 900 ; tout se mesure sur elle.
  let largeur = $state(1132);
  let hauteur = $state(818);
  const p = $derived(placer(largeur, hauteur));
</script>

<div class="jouer-complet">
  <div class="gauche" bind:clientWidth={largeur} bind:clientHeight={hauteur}>
    <Carte souple marge="14px 16px 12px">
      <div class="pile">
        <Deroule {choisie} choisieVue={choix !== null} {choisir} deplacee={choisir} />
        <!-- En étroit, une tête n'a plus la place de son voyant à côté du nom ; une scène, celle du mot « ensuite ». -->
        <div
          class={['treize', { etroite: p.colonne < 60, serree: p.colonne < 50, courtes: p.scenes < 190 }]}
          style:--avant="{AVANT_FUTS}px"
        >
          <Matrice colonnes={COLONNES} largeur={p.colonne} scenes={p.scenes} hauteur={p.rangee} />
        </div>
        <span class="ressort"></span>
        <div class="banques">
          <Cap>{T.titre}</Cap>
          <Segments
            neutre
            etiquette={T.banque}
            noms={BANQUES.map((b) => T.banques[b])}
            choisi={BANQUES.indexOf(live.banque)}
            choisir={(rang) => (live.banque = BANQUES[rang] ?? 'volumes')}
          />
          <span class="mot">
            {live.banque === 'macros' ? T.macrosDe(nomDePiste(atelier.piste)) : JOUER_COMPLET.faders.treize}
          </span>
        </div>
        <div class="tranches" style:gap="{AVANT_SCENES}px">
          <div class="colonnes" style:gap="{ECART}px" style:--avant="{AVANT_FUTS}px">
            {#each COLONNES as c (c.rang)}
              <TrancheEtroite
                colonne={c}
                niveau={mesures.de(c)}
                largeur={p.colonne}
                hauteur={live.banque === 'macros' ? p.fader - 17 : p.fader}
              />
            {/each}
          </div>
          <div class="general"><General voies={mesures.general} largeur={p.scenes} hauteur={p.fader} /></div>
        </div>
      </div>
    </Carte>
  </div>
  <div class="droite">
    <EnCeMoment />
    <SceneChoisie rang={choisie} prendre={() => choisir(choisie)} {choisir} />
    <PanneauLive hauteur={96} />
  </div>
</div>

<style>
  .jouer-complet {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    gap: 12px;
  }
  .gauche {
    flex: 1;
    min-width: 0;
    display: flex;
  }
  .droite {
    width: 264px;
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .pile {
    height: 100%;
    display: flex;
    flex-direction: column;
  }
  .ressort {
    flex: 1;
    min-height: 10px;
  }
  .banques {
    height: 30px;
    margin-bottom: 8px;
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .mot {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .tranches {
    display: flex;
    align-items: flex-end;
  }
  .colonnes {
    display: flex;
    align-items: flex-end;
  }
  /* Les fûts se détachent des pistes. */
  .colonnes > :global(:nth-child(6)) {
    margin-left: var(--avant);
  }

  /* Le général de Jouer, resserré : un titre de 22, un fader de 34. */
  .general :global(.general) {
    gap: 5px;
  }
  .general :global(.general .nom) {
    height: 22px;
    font-size: 12px;
  }
  .general :global(.general > .fader) {
    gap: 6px;
    margin: -2px 0;
  }
  .general :global(.general .corps svg) {
    margin: 0 -3px;
  }
  .general :global(.general .nombre) {
    font-size: 11.5px;
  }
  .general :global(.general .crete) {
    font-size: 10.5px;
  }

  /* La matrice de Jouer, resserrée : lieux/jouer/ ne se touche pas, ses mesures se reprennent d'ici (LISEZMOI.md). */
  .treize {
    margin-top: 14px;
  }
  .treize :global(.haut) {
    gap: 14px;
    margin-bottom: 6px;
  }
  /* Le cadre « la batterie, fût par fût », et les repères de l'APC, qui n'a que huit colonnes : la planche n'en a pas. */
  .treize :global(.haut .groupe),
  .treize :global(.matrice .repere),
  .treize :global(.haut > div:last-child > :nth-child(3)) {
    display: none;
  }
  .treize :global(.haut .tetes) {
    gap: 6px !important;
  }
  .treize :global(.haut .tetes .tete) {
    height: 38px;
    gap: 2px;
    padding: 0 0 0 5px;
    border-radius: 8px;
  }
  .treize :global(.haut .tetes .tete .nom) {
    gap: 4px;
    font-size: 11px;
  }
  .treize :global(.haut .tetes .tete .nom > span:first-child) {
    width: 7px !important;
    height: 7px !important;
  }
  .treize :global(.haut .tetes .tete .son) {
    max-width: 100%;
    box-sizing: border-box;
    padding-left: 11px;
    font-size: 9.5px;
  }
  .treize.etroite :global(.haut .tetes .tete) {
    padding-left: 2px;
  }
  .treize.etroite :global(.haut .tetes .tete .nom > span:first-child) {
    display: none;
  }
  .treize.etroite :global(.haut .tetes .tete .son) {
    padding-left: 0;
  }
  .treize.serree :global(.haut .tetes .tete .nom) {
    font-size: 10px;
  }
  .treize.courtes :global(.matrice .scene .ensuite) {
    display: none;
  }
  .treize :global(.haut > div:last-child) {
    height: 38px;
  }
  .treize :global(.matrice) {
    gap: 6px;
  }
  .treize :global(.matrice .rangee) {
    gap: 14px;
  }
  .treize :global(.matrice .bande) {
    inset: -4px -6px;
    border-radius: 12px;
  }
  .treize :global(.matrice .pads) {
    gap: 6px !important;
  }
  .treize :global(.matrice .pad),
  .treize :global(.matrice .vide) {
    border-radius: 8px !important;
  }
  .treize :global(.haut .tetes .tete:nth-child(6)),
  .treize :global(.matrice .pads > :nth-child(6) .pad),
  .treize :global(.matrice .pads > .vide:nth-child(6)) {
    margin-left: var(--avant);
  }
  /* Les cinq fûts que la DS ne coupe pas à part (teintes.ts). */
  .treize :global(.haut .tetes .tete:nth-child(9)),
  .treize :global(.matrice .pads > :nth-child(9) .pad) {
    --piste: color-mix(in srgb, var(--kick) 74%, var(--encre_note)) !important;
  }
  .treize :global(.haut .tetes .tete:nth-child(10)),
  .treize :global(.matrice .pads > :nth-child(10) .pad) {
    --piste: color-mix(in srgb, var(--charley) 54%, var(--caisse)) !important;
  }
  .treize :global(.haut .tetes .tete:nth-child(11)),
  .treize :global(.matrice .pads > :nth-child(11) .pad) {
    --piste: color-mix(in srgb, var(--kick) 78%, var(--encre)) !important;
  }
  .treize :global(.haut .tetes .tete:nth-child(12)),
  .treize :global(.matrice .pads > :nth-child(12) .pad) {
    --piste: color-mix(in srgb, var(--kick) 63%, var(--charley)) !important;
  }
  .treize :global(.haut .tetes .tete:nth-child(13)),
  .treize :global(.matrice .pads > :nth-child(13) .pad) {
    --piste: color-mix(in srgb, var(--charley) 88%, var(--facade)) !important;
  }
  /* Une scène en plus étroit (lance_etroit()) : sa durée ne se lit que dans la planche, sa barre est au déroulé. */
  .treize :global(.matrice .scene) {
    gap: 7px;
    padding: 0 10px 0 7px;
    border-radius: 9px;
  }
  .treize :global(.matrice .scene .rond) {
    width: 20px;
    height: 20px;
  }
  .treize :global(.matrice .scene .rond svg) {
    width: 10px;
    height: 10px;
  }
  .treize :global(.matrice .scene .rang) {
    font-size: 10.5px;
  }
  .treize :global(.matrice .scene .nom) {
    font-size: 13px;
  }
  .treize :global(.matrice .scene .ensuite) {
    font-size: 10.5px;
  }
  .treize :global(.matrice .scene .duree) {
    font-size: 11px;
  }
  .treize :global(.matrice .scene .avance) {
    display: none;
  }
  .treize :global(.matrice .neuve) {
    gap: 8px;
    padding: 0 10px;
    border-radius: 9px;
    font-size: 12px;
  }
  .treize :global(.matrice .neuve svg) {
    width: 13px;
    height: 13px;
  }
</style>

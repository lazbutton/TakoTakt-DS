<script lang="ts">
  // Jouer, en mode simple (jouer() des maquettes) : à gauche les scènes en rangées et les huit colonnes, ce qui joue
  // dans quoi, puis les faders sous leurs colonnes ; à droite, où l'on en est, le live, la durée du morceau.
  //
  // Ici, lire lit le morceau, scène après scène ; à Composer, la boucle. Le mode d'emploi : LISEZMOI.md.
  import { Bouton, Cap, Carte, Repere, Segments } from '../../composants/grille';
  import { atelier } from '../../etat/atelier.svelte';
  import { lieux } from '../../etat/lieux.svelte';
  import { BANQUES, dureeDuMorceau, live } from '../../etat/live.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { nomDePiste } from '../../etat/vues';
  import { exporter } from '../../fenetre/actions';
  import { JOUER } from '../../textes/jouer';
  import { HUIT } from './colonnes';
  import General from './General.svelte';
  import Matrice from './Matrice.svelte';
  import { Mesures } from './mesures.svelte';
  import Moment from './Moment.svelte';
  import { placer } from './place';
  import PanneauLive from './PanneauLive.svelte';
  import Tranche from './Tranche.svelte';

  const T = JOUER.faders;

  $effect(() => atelier.menerLeMorceau());
  const mesures = new Mesures();
  $effect(() => mesures.ecouter());

  // La place à 1440 × 900 ; tout se mesure sur elle.
  let largeur = $state(1132);
  let hauteur = $state(818);
  const p = $derived(placer(largeur, hauteur));
</script>

<div class="jouer">
  <div class="gauche" bind:clientWidth={largeur} bind:clientHeight={hauteur}>
    <Carte souple marge="18px 16px 14px">
      <div class="pile">
        <Matrice colonnes={HUIT} largeur={p.colonne} scenes={p.scenes} hauteur={p.rangee} />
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
          <span class="mot">{live.banque === 'macros' ? T.macrosDe(nomDePiste(atelier.piste)) : T.pourTous}</span>
        </div>
        <div class="tranches">
          <div class="huit">
            {#each HUIT as c (c.rang)}
              <Tranche colonne={c} niveau={mesures.de(c)} largeur={p.colonne} hauteur={p.fader} />
            {/each}
          </div>
          <General voies={mesures.general} largeur={p.scenes} hauteur={p.fader} />
          {#if lieux.manettes.reperes && lieux.manettes.apc}
            <span class="repere" style:height="{p.fader + 8}px"><Repere texte={JOUER.manettes.faders} droite /></span>
          {/if}
        </div>
      </div>
    </Carte>
  </div>
  <div class="droite">
    <Moment />
    <PanneauLive />
    <Carte souple marge="12px 16px">
      <div class="morceau">
        <div class="duree">
          <Cap>{JOUER.morceau.titre}</Cap><span>{JOUER.morceau.duree(dureeDuMorceau(atelier.projet))}</span>
        </div>
        <Bouton icone="sortir" hauteur={34} disabled={atelier.exporte || !magasin.pret} onclick={() => exporter()}>
          {JOUER.morceau.exporter}
        </Bouton>
      </div>
    </Carte>
  </div>
</div>

<style>
  .jouer {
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
    min-height: 14px;
  }
  .banques {
    height: 30px;
    margin-bottom: 10px;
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
    position: relative;
    display: flex;
    align-items: flex-end;
    gap: 16px;
  }
  .huit {
    display: flex;
    gap: 8px;
  }
  .repere {
    position: absolute;
    left: 0;
    right: 0;
    top: 36px;
    pointer-events: none;
  }
  .morceau {
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    white-space: nowrap;
  }
  .duree {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 18px;
    font-weight: 720;
    color: var(--blanc);
  }
</style>

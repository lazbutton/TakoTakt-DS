<script lang="ts">
  // Le live des fûts de la batterie, à la place de celui du morceau (S323 ; panneauDuLive() d'outils/maquettes_batterie/
  // suite.js) : « Now », puis le grand fader Energy, « Fill » à tenir, quatre molettes du kit et les huit fûts à rouler.
  // Rien n'y va au projet, sauf les molettes. « Song » revient au panneau du morceau. Le mode d'emploi : LISEZMOI.md.
  import { NOMBRES } from '../../../../gen/registre';
  import { BATTERIE, HUIT_D_UN_KIT } from '../../../../modele';
  import { Cap, Carte, enTeinte, Molette } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { FUTS_LIVE as T } from '../../../textes/futs-live';
  import { JOUER } from '../../../textes/jouer';
  import EnCeMoment from '../live/pieces/EnCeMoment.svelte';
  import { macros } from '../son/macros.svelte';
  import Energie from './Energie.svelte';
  import Fill from './Fill.svelte';
  import Lequel from './Lequel.svelte';
  import { ECART, placer } from './place';
  import Rouler from './Rouler.svelte';

  /** Tune, Drive, Decay, Space, parmi les huit macros du kit. */
  const QUATRE = [0, 2, 5, 7];

  const zone = $derived(modes.taille.zones['live-futs']);
  const p = $derived(placer(zone.hauteur, modes.taille.grand));
  /** La carte sans ses marges, le fader et l'écart. */
  const colonne = $derived(Math.floor((zone.largeur - 28 - 72 - 12) / 4));
</script>

<div class="live" style:gap="{ECART}px">
  <EnCeMoment />
  <Carte souple marge="12px 14px 14px">
    <div class="pile">
      <div class="haut"><Cap>{JOUER.live.titre}</Cap><Lequel /></div>
      <div class="milieu">
        <Energie hauteur={p.fader} />
        <div class="droite">
          <Fill hauteur={p.fill} />
          <div class="molettes" role="group" aria-label={T.molettes} style={enTeinte('cyan')}>
            {#each QUATRE as rang (rang)}
              {const nom = $derived(atelier.projet.pistes[BATTERIE]?.son.macros[rang]?.nom || HUIT_D_UN_KIT[rang])}
              <Molette
                id="macro.valeur"
                {nom}
                valeur={atelier.valeur({ tranche: BATTERIE, rang, id: 'macro.valeur' })}
                taille={p.molette}
                largeur={colonne}
                changer={(v, geste) => macros.tourner(BATTERIE, rang, v, geste)}
              />
            {/each}
          </div>
        </div>
      </div>
      <div class="ressort"></div>
      <div class="titre"><strong>{T.roulement}</strong><span>{T.commentRouler}</span></div>
      <div class="pads">
        {#each { length: NOMBRES.futs }, f (f)}<Rouler fut={f} hauteur={p.pad} />{/each}
      </div>
    </div>
  </Carte>
</div>

<style>
  .live {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .pile {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .haut {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    height: 28px;
  }
  .milieu {
    display: flex;
    flex: none;
    gap: 12px;
  }
  .droite {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    justify-content: space-between;
    min-width: 0;
  }
  .molettes {
    display: flex;
  }
  .ressort {
    flex: 1;
    margin-top: -12px;
  }
  .titre {
    display: flex;
    flex: none;
    align-items: baseline;
    gap: 8px;
    height: 18px;
    font-size: 11.5px;
    font-weight: 520;
    white-space: nowrap;
    color: var(--legende);
  }
  .titre strong {
    font-size: 13px;
    font-weight: 680;
    color: var(--texte);
  }
  .pads {
    display: grid;
    flex: none;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 7px;
  }
</style>

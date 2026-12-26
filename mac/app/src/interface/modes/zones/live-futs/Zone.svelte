<script lang="ts">
  // Le Live des fûts, à droite (S323) : « En ce moment », puis ce qu'on tient sur la batterie. Energy, à la main : elle
  // s'ajoute à celle du motif et de la scène, et rien n'en va au morceau. « Fill » à tenir, quatre molettes du kit, huit
  // fûts à rouler. « Song » rend le panneau de tous.
  import { BATTERIE, ENERGIE_MAX, energieDuKit } from '../../../../modele';
  import { NOMBRES } from '../../../../gen/registre';
  import { Cap, Carte, enTeinte, Molette } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { live } from '../../../etat/live.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { CADRE } from '../../../textes/cadre';
  import { FENETRE } from '../../../textes/fenetre';
  import { FUTS_LIVE as T } from '../../../textes/futs-live';
  import { JOUER } from '../../../textes/jouer';
  import { Tenue } from '../futs/tenue.svelte';
  import EnCeMoment from '../live/pieces/EnCeMoment.svelte';
  import LongFader from '../live/pieces/LongFader.svelte';
  import { macros } from '../son/macros.svelte';
  import Choix from './Choix.svelte';
  import { ECART, ENTRE, placer } from './place';
  import Rouleau from './Rouleau.svelte';

  /** Tune, Drive, Decay, Space, parmi les huit du kit (HUIT_D_UN_KIT). */
  const QUATRE = [0, 2, 5, 7];
  const FADER = 72;
  /** À moins de tant du milieu, la souris s'y arrête. */
  const AIMANT = 3;

  const zone = $derived(modes.taille.zones['live-futs']);
  const p = $derived(placer(zone.hauteur));
  const case_ = $derived(Math.floor((zone.largeur - 28 - FADER - ECART) / QUATRE.length));
  /** Celle qu'on entend, scène et motif compris. */
  const energie = $derived(energieDuKit(atelier.projet, BATTERIE, { scene: live.moment.scene, main: live.energie }));

  const laMain = $derived(Math.round(live.energie * ENERGIE_MAX));
  let souris = false;
  const mener = (v: number): void => {
    live.energie = (souris && Math.abs(v) < AIMANT ? 0 : v) / ENERGIE_MAX;
  };
  const fill = new Tenue({ prendre: () => live.relancer(true), lacher: () => live.relancer(false) });
</script>

<div class="live-futs" style:gap="{ECART}px">
  <div class="moment"><EnCeMoment /></div>
  <Carte souple marge="12px 14px 14px">
    <div class="panneau" style:gap="{ECART}px">
      <div class="tete"><Cap>{JOUER.live.titre}</Cap><Choix /></div>

      <div class="haut" style:gap="{ECART}px">
        <div
          class="energie"
          role="presentation"
          data-aide="futs-live-energie"
          title={T.aLaMainDit}
          style={enTeinte('citron')}
          style:width="{FADER}px"
          onpointerdowncapture={() => (souris = true)}
          onpointerupcapture={() => (souris = false)}
          onkeydowncapture={() => (souris = false)}
          ondblclickcapture={(e) => {
            e.stopPropagation();
            live.energie = 0;
          }}
        >
          <LongFader
            id="motif.energie"
            valeur={laMain}
            changer={mener}
            etiquette={T.aLaMain}
            hauteur={p.course}
            largeur={FADER}
            centre
          />
          <span class="nom">{T.energie}</span>
          <span class={['dite', { ecrite: energie === 0 }]} data-energie={energie}>{T.dite(energie)}</span>
        </div>

        <div class="droite">
          <button
            type="button"
            class={['fill', { tenu: live.fill !== null }]}
            style:height="{p.fill}px"
            aria-pressed={live.fill !== null}
            data-aide="futs-live-fill"
            {...fill.evenements}
          >
            <span class="mot">{T.fill}</span>
            <span class="dit">{T.fillDit}</span>
          </button>
          <div class="molettes" style={enTeinte(atelier.teinteDe(BATTERIE) ?? 'cyan')}>
            {#each QUATRE as rang (rang)}
              {const nom = $derived(
                atelier.projet.pistes[BATTERIE]?.son.macros[rang]?.nom || CADRE.dock.macro(rang + 1),
              )}
              <Molette
                id="macro.valeur"
                {nom}
                etiquette={FENETRE.dock.macro(rang + 1, nom)}
                valeur={atelier.valeur({ tranche: BATTERIE, rang, id: 'macro.valeur' })}
                taille={40}
                largeur={case_}
                changer={(valeur, geste) => macros.tourner(BATTERIE, rang, valeur, geste)}
              />
            {/each}
          </div>
        </div>
      </div>

      <div class="rouler">
        <span class="titre">{T.rouler}</span><span class="dit">{T.roulerDit}</span>
      </div>
      <div class="pads" style:gap="{ENTRE}px" data-aide="futs-live-rouler">
        {#each { length: NOMBRES.futs }, f (f)}<Rouleau fut={f} hauteur={p.pad} />{/each}
      </div>
    </div>
  </Carte>
</div>

<style>
  .live-futs {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .moment {
    flex: none;
    display: flex;
    flex-direction: column;
  }
  .panneau {
    height: 100%;
    display: flex;
    flex-direction: column;
  }
  .tete {
    height: 28px;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .haut {
    display: flex;
    flex: none;
  }
  .energie {
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    white-space: nowrap;
  }
  .nom {
    font-size: 12px;
    font-weight: 660;
    line-height: 16px;
    color: var(--texte);
  }
  .dite {
    font-size: 11px;
    font-weight: 560;
    line-height: 14px;
    color: var(--citron);
  }
  .ecrite {
    color: var(--legende);
  }
  .droite {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .fill {
    --fond: color-mix(in srgb, var(--citron) 24%, var(--panneau));
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    border-radius: 12px;
    background: var(--fond);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--citron) 50%, var(--panneau));
    color: color-mix(in srgb, var(--blanc) 35%, var(--citron));
    touch-action: none;
    user-select: none;
  }
  .fill:hover {
    --fond: color-mix(in srgb, var(--citron) 32%, var(--panneau));
  }
  .fill.tenu {
    --fond: var(--citron);
    color: var(--encre);
  }
  .mot {
    font-size: 19px;
    font-weight: 760;
    line-height: 22px;
  }
  .fill .dit {
    font-size: 11px;
    font-weight: 580;
    opacity: 0.85;
  }
  .molettes {
    display: flex;
  }
  .rouler {
    flex: none;
    display: flex;
    align-items: baseline;
    gap: 8px;
    margin-top: auto;
    line-height: 18px;
    white-space: nowrap;
  }
  .titre {
    font-size: 13px;
    font-weight: 680;
    color: var(--texte);
  }
  .rouler .dit {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 11.5px;
    font-weight: 520;
    color: var(--legende);
  }
  .pads {
    flex: none;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
</style>

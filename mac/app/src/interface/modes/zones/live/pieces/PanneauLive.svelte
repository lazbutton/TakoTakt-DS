<script lang="ts">
  // Le live, sur tout le morceau (effets_live() des maquettes) : quatre effets dosés par des faders, au repos en bas ;
  // huit effets à tenir. Jouer, Jouer complet et Mixer montrent le même ; rien n'est au projet : tout est dans
  // etat/live.svelte.ts, que les contrôleurs mènent aussi.
  import { EFFETS_DOSES, EFFETS_TENUS, type EffetTenu } from '../../../../../modele/manettes/types';
  import { Cap, Carte, enTeinte, Etiquette, FaderDroit } from '../../../../composants/grille';
  import { lieux } from '../../../../etat/lieux.svelte';
  import { live } from '../../../../etat/live.svelte';
  import { JOUER } from '../../../../textes/jouer';
  import { BATTERIE } from '../../../../../modele';
  import { atelier } from '../../../../etat/atelier.svelte';
  import Lequel from '../../live-futs/Lequel.svelte';
  import PadLive from './PadLive.svelte';

  /** La hauteur des faders : 104 à Jouer. */
  let { hauteur = 104 }: { hauteur?: number } = $props();

  const T = JOUER.live;
  const TEINTES: Readonly<Record<EffetTenu, string>> = {
    break: 'rouge',
    roulement: 'cyan',
    gel: 'bleu',
    hachoir: 'citron',
    bits: 'menthe',
    flanger: 'violet',
    grains: 'rose',
    infini: 'lilas',
  };
  const dit = (dose: number): string => (dose > 0 ? T.pourCent(Math.round(dose * 100)) : T.auRepos);
  const dernier = $derived(live.tenus.at(-1));
  /** Le MiniLab tient tout le panneau : ses faders, ses pads A. */
  const manette = $derived(lieux.manettes.reperes && lieux.manettes.minilab);
</script>

<div class="live" data-live>
  <Carte marge="16px 12px 14px">
    <div class="pile">
      <div class="ligne">
        <Cap>{T.titre}</Cap>
        {#if atelier.projet.pistes[BATTERIE] !== undefined}
          <span class="lequel"><Lequel /></span>
        {:else}
          <span class="mot">{T.partout}</span>
        {/if}
      </div>
      <div class="faders" style={enTeinte('citron')}>
        {#each EFFETS_DOSES as e (e)}
          {const dose = $derived(live.doses[e])}
          <div class={['effet', { allume: dose > 0 }]} data-effet={e}>
            <FaderDroit {dose} {hauteur} etiquette={T.doses[e]} dit={dit(dose)} changer={(d) => live.doser(e, d)} />
            <button type="button" aria-label={T.remettre(T.doses[e])} onclick={() => live.doser(e, 0)}>
              <span class="nom">{T.doses[e]}</span><span class="dose">{dit(dose)}</span>
            </button>
          </div>
        {/each}
      </div>
      <div class="trait"></div>
      <div class="ligne">
        <span class="tenir">{T.aTenir}</span>
        {#if dernier !== undefined}<span class="mot tenu">{T.tenu(...T.tenus[dernier])}</span>{/if}
      </div>
      <div class="pads">
        {#each EFFETS_TENUS as e (e)}<PadLive effet={e} teinte={TEINTES[e]} />{/each}
      </div>
    </div>
  </Carte>
  {#if manette}<span class="cadre"></span><Etiquette gauche={14}>{JOUER.manettes.live}</Etiquette>{/if}
</div>

<style>
  .live {
    position: relative;
    flex: none;
  }
  .cadre {
    position: absolute;
    inset: 0;
    border-radius: 14px;
    box-shadow: inset 0 0 0 1.5px var(--bord);
    pointer-events: none;
  }
  .pile {
    display: flex;
    flex-direction: column;
    gap: 9px;
  }
  .ligne {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    white-space: nowrap;
  }
  /* Plus haut que la rangée, qui ne grandit pas pour lui : les faders gardent leur course. */
  .lequel {
    margin: -8px 0;
  }
  .mot {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .mot.tenu {
    font-weight: 550;
    color: var(--citron);
  }
  .tenir {
    font-size: 12px;
    font-weight: 600;
    color: var(--second);
  }
  .faders {
    display: flex;
    gap: 2px;
  }
  .effet {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
  }
  .effet button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1px;
    white-space: nowrap;
  }
  .nom {
    font-size: 11.5px;
    font-weight: 680;
    color: var(--second);
  }
  .dose {
    font-size: 11px;
    font-weight: 550;
    color: var(--legende);
  }
  .allume .nom {
    color: var(--blanc);
  }
  .allume .dose {
    color: var(--citron);
  }
  .trait {
    height: 1px;
    margin: 1px 0;
    background: var(--filet);
  }
  .pads {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
</style>

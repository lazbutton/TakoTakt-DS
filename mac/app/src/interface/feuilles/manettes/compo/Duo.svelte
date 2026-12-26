<script lang="ts">
  // Le duo en Compo (compo/CompoDuo, et batterie/DrumsDuo devant un kit) : les deux appareils côte à côte, numérotés, et ce que font les deux mains. Les
  // dessins sont vivants ; les légendes suivent le mode, et la vue des pads.
  import { Cap } from '../../../composants/grille';
  import { DROITE, IMPRIME, kitEnMain, vueDesPads } from '../../../../modele/manettes/compo';
  import { manettes } from '../../../etat/manettes.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { COMPO_MANETTES } from '../../../textes/compo-manettes-pages';
  import { MANETTES_PAGES } from '../../../textes/manettes-pages';
  import Cadre from '../Cadre.svelte';
  import Dernier from '../Dernier.svelte';
  import DessinApc from '../DessinApc.svelte';
  import DessinMinilab from '../DessinMinilab.svelte';
  import Legende from '../Legende.svelte';
  import Marque from '../Marque.svelte';
  import { mesuresApc, mesuresMinilab } from '../mesures';
  import Chip from './Chip.svelte';
  import type { Touche } from './geste';
  import { lireApcDeCompo, lireMinilabDeCompo } from './lampes';
  import Tete from './Tete.svelte';
  import {
    ecranDe,
    etatMontre,
    fadersApc,
    fadersMinilab,
    lumieresDe,
    molettes,
    padsTenus,
    pisteChoisie,
    touches,
  } from './vivant';

  const T = COMPO_MANETTES.duo;
  const K = COMPO_MANETTES.touches;
  const A = mesuresApc(44);
  const M = mesuresMinilab(0.8);
  const z = A.zones;
  const w = M.zones;

  const image = $derived(manettes.compo.image);
  const apc = $derived(lireApcDeCompo(lumieresDe('apc', image), manettes.reglages.lumiere));
  const minilab = $derived(lireMinilabDeCompo(lumieresDe('minilab', image)));
  const piste = $derived(pisteChoisie(image));
  const teinte = $derived(piste?.teinte ?? 'rose');
  const live = $derived(modes.mode === 'live');
  const kit = $derived(image.kit !== null);

  type Carte = readonly [readonly Touche[], readonly [string, string]];

  const legende = (textes: readonly (readonly [string, string])[], teintes: readonly string[]) =>
    textes.map(([titre, texte], k) => ({ n: k + 1, teinte: teintes[k] ?? 'blanc', titre, texte }));
  const legendeApc = $derived.by(() => {
    const etat = etatMontre();
    const vue = vueDesPads(etat, image);
    const dans = kitEnMain(etat, image) !== null;
    return legende(
      [
        vue === 'kits' || vue === 'scenes_futs' || (kit && vue !== 'scenes') ? T.kit[vue] : T.apc[vue],
        live ? (dans ? T.kit.basLive : T.apc.basLive) : dans ? T.kit.basDans : kit ? T.kit.bas : T.apc.bas,
        live ? T.apc.droiteLive : T.apc.droite,
        live ? (kit || dans ? T.kit.shiftLive : T.apc.shiftLive) : kit ? T.kit.shift : T.apc.shift,
        dans ? T.kit.faders : T.apc.faders,
      ],
      ['piste', 'rouge', 'vert', 'blanc', 'ivoire'],
    );
  });
  const legendeMinilab = $derived(
    legende(
      [
        manettes.reglages.clavier === 'melodie' ? T.minilab.clavierMelodie : kit ? T.kit.clavier : T.minilab.clavier,
        image.kit === null ? T.minilab.molettes : image.kit.onglet === 'fut' ? T.kit.molettes : T.kit.molettesKit,
        kit ? T.kit.centrale : T.minilab.centrale,
        T.minilab.pads,
        T.minilab.faders,
        T.minilab.shift,
        ...(kit ? [T.kit.bande] : []),
      ],
      ['piste', 'piste', 'blanc', 'rouge', 'citron', 'vert', 'citron'],
    ),
  );

  const duKit = $derived<readonly Carte[]>([
    [[{ texte: K.unPas, teinte }, { texte: K.uneMolette }], T.kit.gestes.verrou],
    [[{ texte: K.unPas, teinte }, { texte: K.uneTouche }], T.kit.gestes.note],
    [
      [
        { texte: IMPRIME.droite[DROITE.couper] ?? '', teinte: 'vert' },
        { texte: K.pad, teinte },
      ],
      T.kit.gestes.couper,
    ],
    [[{ texte: K.laBande, teinte: 'citron' }], T.kit.gestes.bande],
  ]);
  const dUnePiste = $derived<readonly Carte[]>([
    [[{ texte: K.unPas, teinte }, { texte: K.uneTouche }], T.gestes.note],
    [[{ texte: K.unPas, teinte }, { texte: K.uneMolette }], T.gestes.verrou],
    [[{ texte: K.placeLibre, teinte: 'rouge' }, { texte: K.laMolette }], T.gestes.piste],
    [
      [
        { texte: IMPRIME.droite[DROITE.couper] ?? '', teinte: 'vert' },
        { texte: K.unePiste, teinte: 'rouge' },
      ],
      T.gestes.couper,
    ],
  ]);
  const cartes = $derived(kit ? duKit : dUnePiste);
</script>

<div class="duo" style:--piste="var(--{teinte})">
  <Tete titre={kit ? T.kit.titre : T.titre} sous={kit ? T.kit.sous : T.sous} {piste} />

  <div class="appareils">
    <div class="appareil">
      <Cap>{MANETTES_PAGES.appareils.apc}</Cap>
      <div class="porte">
        <DessinApc
          mesures={A}
          voyants={apc}
          faders={fadersApc(image)}
          shift={etatMontre().apc.shift}
          tenus={padsTenus()}
          etiquette={MANETTES_PAGES.dessins.apc}
        >
          <Cadre zone={z.pads} teinte="piste" />
          <Cadre zone={z.droite} teinte="vert" />
          <Cadre zone={z.bas} teinte="rouge" marge={4} rayon={7} />
          <Cadre
            zone={{ x: z.faders.x, y: z.faders.y, w: z.general.x + z.general.w - z.faders.x, h: z.faders.h }}
            teinte="ivoire"
          />
          <Marque n={1} x={z.pads.x - 5} y={z.pads.y - 5} teinte="piste" />
          <Marque n={2} x={z.bas.x - 5} y={z.bas.y + z.bas.h + 4} teinte="rouge" />
          <Marque n={3} x={z.droite.x + z.droite.w + 5} y={z.droite.y - 5} teinte="vert" />
          <Marque n={4} x={z.shift.x + z.shift.w + 5} y={z.shift.y + z.shift.h + 4} teinte="blanc" />
          <Marque n={5} x={z.faders.x - 5} y={z.faders.y + z.faders.h + 5} teinte="ivoire" />
        </DessinApc>
        <div class="dessous"><Dernier appareil="apc" /></div>
      </div>
    </div>

    <div class="legende-apc" data-legende="apc"><Legende points={legendeApc} ecart={12} /></div>

    <div class="souple"></div>

    <div class="appareil">
      <Cap>{MANETTES_PAGES.appareils.minilab}</Cap>
      <div class="porte">
        <DessinMinilab
          e={0.8}
          {teinte}
          molettes={molettes(image)}
          faders={fadersMinilab(image)}
          pads={minilab.a}
          ecran={ecranDe(image)}
          touches={touches()}
          shift={etatMontre().minilab.shift}
          etiquette={MANETTES_PAGES.dessins.minilab}
        >
          <Cadre zone={w.clavier} teinte="piste" marge={4} rayon={8} />
          <Cadre zone={w.molettes} teinte="piste" marge={5} rayon={12} />
          <Cadre zone={w.ecran} teinte="blanc" marge={5} rayon={9} />
          <Cadre zone={w.pads} teinte="rouge" marge={5} rayon={9} />
          <Cadre zone={w.faders} teinte="citron" marge={5} rayon={9} />
          <Marque n={1} x={w.clavier.x + 2} y={w.clavier.y + 2} teinte="piste" />
          <Marque n={2} x={w.molettes.x - 4} y={w.molettes.y - 4} teinte="piste" />
          <Marque n={3} x={w.ecran.x - 5} y={w.ecran.y - 4} teinte="blanc" />
          <Marque n={4} x={w.pads.x - 5} y={w.pads.y - 5} teinte="rouge" />
          <Marque n={5} x={w.faders.x + w.faders.w + 5} y={w.faders.y - 4} teinte="citron" />
          <Marque n={6} x={w.boutons.x - 2} y={w.boutons.y - 2} teinte="vert" />
          {#if kit}
            <Marque n={7} x={w.bandes.x - 2} y={w.bandes.y + w.bandes.h + 2} teinte="citron" />
          {/if}
        </DessinMinilab>
        <div class="dessous"><Dernier appareil="minilab" /></div>
      </div>
      <div class="legende-minilab" data-legende="minilab">
        <Legende points={legendeMinilab} ecart={12} colonnes={2} />
      </div>
    </div>
  </div>

  <div class="souple"></div>

  <div class="mains">
    <Cap>{live ? T.mainsLive : T.mains}</Cap>
    <ul>
      {#each cartes as [commandes, dit] (dit[0])}
        <li>
          <span class="touches">
            {#each commandes as c, k (k)}
              {#if k > 0}<span class="plus" aria-hidden="true">+</span>{/if}
              <Chip touche={c} />
            {/each}
          </span>
          <span class="dit">
            <strong>{dit[0]}</strong>
            <span>{dit[1]}</span>
          </span>
        </li>
      {/each}
    </ul>
  </div>
</div>

<style>
  .duo {
    display: flex;
    height: 100%;
    flex-direction: column;
  }
  .appareils {
    display: flex;
    align-items: flex-start;
    margin-top: 18px;
  }
  .appareil {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 10px;
  }
  .legende-apc {
    width: 262px;
    margin-left: 26px;
    padding-top: 30px;
  }
  .souple {
    flex: 1 1 10px;
    min-width: 0;
    min-height: 0;
  }
  .porte {
    position: relative;
  }
  .dessous {
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
  }
  .legende-minilab {
    width: 496px;
    margin-top: 14px;
  }
  .mains {
    display: flex;
    flex-direction: column;
    gap: 10px;
    /* La planche les pose un pixel plus bas que le bas de la page. */
    margin-bottom: -1px;
  }
  ul {
    display: flex;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    flex: 1 1 0;
    min-width: 0;
    flex-direction: column;
    gap: 8px;
    padding: 13px 16px;
    border-radius: 14px;
    background: var(--panneau);
  }
  .touches {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .plus {
    color: var(--discret);
    font-size: 12px;
    font-weight: 700;
  }
  li strong {
    color: var(--blanc);
    font-size: 14px;
    font-weight: 700;
  }
  .dit {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .dit > span {
    color: var(--legende);
    font-size: 12.5px;
    font-weight: 500;
    line-height: 17px;
  }
</style>

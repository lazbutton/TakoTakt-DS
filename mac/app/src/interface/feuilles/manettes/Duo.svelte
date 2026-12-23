<script lang="ts">
  // Le duo (grille/Duo) : les deux appareils côte à côte, numérotés, et ce qu'ils font ensemble.
  import { TRANCHES } from '../../../gen/registre';
  import { Cap, Icone, Voyant, type NomIcone } from '../../composants/grille';
  import { atelier } from '../../etat/atelier.svelte';
  import { manettes } from '../../etat/manettes.svelte';
  import { nomDuSon } from '../../etat/vues';
  import { MANETTES_PAGES } from '../../textes/manettes-pages';
  import Cadre from './Cadre.svelte';
  import Dernier from './Dernier.svelte';
  import DessinApc from './DessinApc.svelte';
  import DessinMinilab from './DessinMinilab.svelte';
  import Legende from './Legende.svelte';
  import { lireApc, lireMinilab } from './lampes';
  import Marque from './Marque.svelte';
  import { mesuresApc, mesuresMinilab } from './mesures';
  import Titre from './Titre.svelte';
  import {
    fadersApc,
    fadersMinilab,
    imageDeLApp,
    lumieresDe,
    macrosDe,
    padsTenus,
    pisteDeSonEcran,
    toucheDe,
    touchesTenues,
    etatDe,
  } from './vivant';

  const T = MANETTES_PAGES.duo;
  const A = mesuresApc(44);
  const M = mesuresMinilab(0.8);
  const z = A.zones;
  const w = M.zones;

  const image = $derived(imageDeLApp());
  const apc = $derived(lireApc(lumieresDe('apc', image), manettes.reglages.lumiere));
  const minilab = $derived(lireMinilab(lumieresDe('minilab', image)));
  const piste = $derived(pisteDeSonEcran(image));
  const teintePiste = $derived(TRANCHES[piste]?.teinte ?? 'rose');
  const choisie = $derived(TRANCHES[atelier.piste]);

  const legende = (textes: readonly (readonly [string, string])[], teintes: readonly string[]) =>
    textes.map(([titre, texte], k) => ({ n: k + 1, teinte: teintes[k] ?? 'blanc', titre, texte }));
  const legendeApc = $derived(legende(T.apc, ['piste', 'vert', 'rouge', 'blanc', 'ivoire']));
  const legendeMinilab = $derived(legende(T.minilab, ['piste', 'rouge', 'piste', 'citron', 'blanc', 'vert']));
  const ICONES_GESTES: readonly (readonly [NomIcone, NomIcone])[] = [
    ['grille', 'clavier'],
    ['grille', 'molette'],
    ['grille', 'lien'],
  ];
</script>

<div class="duo">
  <div class="tete">
    <Titre titre={T.titre} sous={T.sous} grand />
    <div class="choisie">
      <span>{T.choisie}</span>
      <Voyant teinte={choisie?.teinte ?? 'rose'} taille={10} />
      <strong>{choisie?.nom}</strong>
      <span class="son">{nomDuSon(atelier.projet, atelier.piste)}</span>
    </div>
  </div>

  <div class="appareils" style:--piste="var(--{teintePiste})">
    <div class="appareil">
      <Cap>{MANETTES_PAGES.appareils.apc}</Cap>
      <div class="porte">
        <DessinApc
          mesures={A}
          voyants={apc}
          faders={fadersApc(image)}
          shift={etatDe('apc').apc.shift}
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
          <Marque n={2} x={z.droite.x + z.droite.w + 5} y={z.droite.y - 5} teinte="vert" />
          <Marque n={3} x={z.bas.x - 5} y={z.bas.y + z.bas.h + 4} teinte="rouge" />
          <Marque n={4} x={z.shift.x + z.shift.w + 5} y={z.shift.y + z.shift.h + 4} teinte="blanc" />
          <Marque n={5} x={z.faders.x - 5} y={z.faders.y + z.faders.h + 5} teinte="ivoire" />
        </DessinApc>
        <div class="dessous"><Dernier appareil="apc" /></div>
      </div>
    </div>

    <div class="legende-apc"><Legende points={legendeApc} /></div>

    <div class="souple"></div>

    <div class="appareil">
      <Cap>{MANETTES_PAGES.appareils.minilab}</Cap>
      <div class="porte">
        <DessinMinilab
          e={0.8}
          teinte={teintePiste}
          molettes={macrosDe(piste)}
          faders={fadersMinilab(image)}
          pads={minilab.a}
          ecran={[TRANCHES[piste]?.nom ?? '', nomDuSon(atelier.essai ?? atelier.projet, piste)]}
          touches={touchesTenues().map(toucheDe)}
          shift={etatDe('minilab').minilab.shift}
          etiquette={MANETTES_PAGES.dessins.minilab}
        >
          <Cadre zone={w.clavier} teinte="piste" marge={4} rayon={8} />
          <Cadre zone={w.pads} teinte="rouge" marge={5} rayon={9} />
          <Cadre zone={w.molettes} teinte="piste" marge={5} rayon={12} />
          <Cadre zone={w.faders} teinte="citron" marge={5} rayon={9} />
          <Cadre zone={w.ecran} teinte="blanc" marge={5} rayon={9} />
          <Marque n={1} x={w.clavier.x + 2} y={w.clavier.y + 2} teinte="piste" />
          <Marque n={2} x={w.pads.x - 5} y={w.pads.y - 5} teinte="rouge" />
          <Marque n={3} x={w.molettes.x - 2} y={w.molettes.y - 2} teinte="piste" />
          <Marque n={4} x={w.faders.x + w.faders.w + 5} y={w.faders.y - 5} teinte="citron" />
          <Marque n={5} x={w.ecran.x - 3} y={w.ecran.y - 3} teinte="blanc" />
          <Marque n={6} x={w.boutons.x - 2} y={w.boutons.y - 2} teinte="vert" />
        </DessinMinilab>
        <div class="dessous"><Dernier appareil="minilab" /></div>
      </div>
      <div class="legende-minilab"><Legende points={legendeMinilab} ecart={12} colonnes={2} /></div>
    </div>
  </div>

  <div class="souple"></div>

  <div class="ensemble">
    <Cap>{T.ensemble}</Cap>
    <ul>
      {#each T.gestes as [titre, texte], k (titre)}
        <li>
          {#each ICONES_GESTES[k] ?? [] as icone, j (icone)}
            {#if j > 0}<span class="plus"><Icone nom="plus" taille={14} /></span>{/if}
            <span class="icone"><Icone nom={icone} taille={16} /></span>
          {/each}
          <span class="texte"><strong>{titre}</strong><span>{texte}</span></span>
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
  .tete {
    display: flex;
    align-items: flex-end;
    gap: 24px;
  }
  .choisie {
    display: flex;
    align-items: center;
    gap: 9px;
    margin-left: auto;
    height: 40px;
    padding: 0 14px 0 12px;
    border-radius: 12px;
    background: var(--panneau);
    font-size: 12px;
    font-weight: 560;
    color: var(--legende);
    white-space: nowrap;
  }
  .choisie strong {
    font-size: 14px;
    font-weight: 700;
    color: var(--blanc);
  }
  .choisie .son {
    font-size: 13px;
    font-weight: 500;
  }
  .appareils {
    display: flex;
    align-items: flex-start;
    margin-top: 30px;
  }
  .appareil {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 10px;
  }
  .legende-apc {
    width: 250px;
    margin-left: 26px;
    padding-top: 30px;
  }
  .souple {
    flex: 1 1 14px;
    min-width: 0;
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
  .ensemble {
    display: flex;
    flex-direction: column;
    gap: 10px;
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
    align-items: center;
    gap: 5px;
    padding: 14px 16px;
    border-radius: 14px;
    background: var(--panneau);
  }
  .icone {
    display: flex;
    flex: none;
    width: 34px;
    height: 34px;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    background: var(--releve);
    color: var(--texte);
  }
  .plus {
    display: flex;
    color: var(--legende);
  }
  li .texte {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 3px;
    margin-left: 4px;
  }
  li strong {
    font-size: 14px;
    font-weight: 700;
    color: var(--blanc);
  }
  li .texte span {
    font-size: 12.5px;
    font-weight: 500;
    line-height: 17px;
    color: var(--legende);
  }
</style>

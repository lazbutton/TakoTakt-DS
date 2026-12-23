<script lang="ts">
  // Le MiniLab 3 (grille/Minilab) : ses commandes numérotées, ses trois rangées de huit (les effets, les scènes, avec
  // Shift), et ce que chaque groupe fait. Le programme Arturia se dit : ni Shift ni la molette centrale n'arrivent.
  import { TRANCHES } from '../../../gen/registre';
  import { atelier } from '../../etat/atelier.svelte';
  import { manettes } from '../../etat/manettes.svelte';
  import { nomDuSon } from '../../etat/vues';
  import { nomDeScene, nombreDeScenes } from '../../lieux/jouer/gestes';
  import { CADRE } from '../../textes/cadre';
  import { MANETTES_PAGES } from '../../textes/manettes-pages';
  import Dernier from './Dernier.svelte';
  import DessinMinilab from './DessinMinilab.svelte';
  import Legende from './Legende.svelte';
  import { EFFETS, lireMinilab, type Lampe } from './lampes';
  import Marque from './Marque.svelte';
  import { mesuresMinilab } from './mesures';
  import Titre from './Titre.svelte';
  import {
    etatDe,
    fadersMinilab,
    imageDeLApp,
    lumieresDe,
    macrosDe,
    pisteDeSonEcran,
    toucheDe,
    touchesTenues,
  } from './vivant';

  const T = MANETTES_PAGES.minilab;
  const P = T.points;
  const M = mesuresMinilab(1.08);
  const w = M.zones;

  const image = $derived(imageDeLApp());
  const minilab = $derived(lireMinilab(lumieresDe('minilab', image)));
  const piste = $derived(pisteDeSonEcran(image));
  const teinte = $derived(TRANCHES[piste]?.teinte ?? 'rose');
  const noms = $derived(
    [0, 1, 2, 3].map((k) => atelier.projet.pistes[piste]?.son.macros[k]?.nom || CADRE.dock.macro(k + 1)),
  );
  const molettes = $derived(P.molettes(noms));
  const points = $derived(
    [P.clavier, P.pads, molettes, P.faders, P.molette, P.shift].map(([titre, texte], k) => ({
      n: k + 1,
      teinte: ['piste', 'rouge', 'piste', 'citron', 'blanc', 'vert'][k] ?? 'blanc',
      titre,
      texte,
    })),
  );
  const arturia = $derived(manettes.etat.minilab.programme === 'arturia');

  /** Une case d'une rangée : sa teinte mêlée au panneau, et la force du mélange. */
  interface Case {
    readonly nom: string;
    readonly teinte: string | null;
    readonly part: number;
  }
  // Au repos, la teinte de l'effet ; tenu, blanc comme sur l'appareil.
  const effets = $derived(
    T.effets.map((nom, k): Case => ({ nom, teinte: minilab.a[k]?.teinte ?? EFFETS[k] ?? 'blanc', part: 100 })),
  );
  const caseDe = (nom: string, l: Lampe | null | undefined): Case => ({
    nom,
    teinte: l ? l.teinte : null,
    part: l ? (l.teinte === 'blanc' ? 50 : l.force >= 0.9 ? 75 : l.force >= 0.5 ? 60 : 30) : 0,
  });
  const scenes = $derived(minilab.b.map((l, k) => caseDe(k < nombreDeScenes() ? nomDeScene(k) : T.pasDeScene, l)));
  const avecShift = $derived(T.avecShift.map((nom, k) => caseDe(nom, minilab.shift[k])));
  const rangees = $derived([
    { nom: T.rangees.a, cases: effets },
    { nom: T.rangees.b, cases: scenes },
    { nom: T.rangees.shift, cases: avecShift },
  ]);
</script>

<div class="page" style:--piste="var(--{teinte})">
  <Titre titre={T.titre} sous={T.sous} />

  <div class="rangee">
    <div class="gauche">
      <div class={['porte', { dit: manettes.presents.minilab !== null }]}>
        <DessinMinilab
          e={1.08}
          {teinte}
          molettes={macrosDe(piste)}
          faders={fadersMinilab(image)}
          pads={minilab.a}
          ecran={[TRANCHES[piste]?.nom ?? '', nomDuSon(atelier.essai ?? atelier.projet, piste)]}
          touches={touchesTenues().map(toucheDe)}
          shift={etatDe('minilab').minilab.shift}
          etiquette={MANETTES_PAGES.dessins.minilab}
        >
          <Marque n={1} x={w.clavier.x + 14} y={w.clavier.y + 14} teinte="piste" />
          <Marque n={2} x={w.pads.x - 4} y={w.pads.y - 4} teinte="rouge" />
          <Marque n={3} x={w.molettes.x - 4} y={w.molettes.y - 2} teinte="piste" />
          <Marque n={4} x={w.faders.x + w.faders.w + 4} y={w.faders.y - 2} teinte="citron" />
          <Marque n={5} x={w.ecran.x - 4} y={w.ecran.y - 2} teinte="blanc" />
          <Marque n={6} x={w.boutons.x - 2} y={w.boutons.y - 2} teinte="vert" />
        </DessinMinilab>
        <div class="dessous"><Dernier appareil="minilab" /></div>
      </div>
      {#each rangees as r, i (i)}
        <div class="huit" data-rangee={i}>
          <span class="intitule">{r.nom}</span>
          {#each r.cases as c, k (k)}
            <span class="case">
              <span
                class={['pastille', { eteinte: c.teinte === null }]}
                style:--teinte={c.teinte === null ? undefined : `var(--${c.teinte})`}
                style:--part="{c.part}%"
              ></span>
              <span class="nom">{c.nom}</span>
            </span>
          {/each}
        </div>
      {/each}
    </div>

    <div class="droite">
      <Legende {points} ecart={14} />
      <p class="note">{T.apprendre}</p>
      {#if arturia}
        <p class="arturia" data-arturia>{T.programme}</p>
      {/if}
    </div>
  </div>
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  .rangee {
    display: flex;
    align-items: flex-start;
    gap: 40px;
  }
  .gauche {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 14px;
  }
  .huit {
    display: flex;
    align-items: flex-start;
  }
  .porte {
    position: relative;
  }
  /* Le dernier message tient entre le dessin et ses rangées : un peu d'air quand il est là. */
  .porte.dit {
    margin-bottom: 8px;
  }
  .dessous {
    position: absolute;
    top: 100%;
    left: 0;
  }
  .intitule {
    width: 92px;
    margin-right: 14px;
    flex: none;
    padding-top: 8px;
    font-size: 12px;
    font-weight: 650;
    line-height: 14px;
    color: var(--legende);
  }
  .case {
    display: flex;
    width: 72px;
    flex: none;
    flex-direction: column;
    align-items: center;
    gap: 5px;
  }
  .pastille {
    --fond: color-mix(in srgb, var(--teinte) var(--part), var(--panneau));
    width: 62px;
    height: 30px;
    box-sizing: border-box;
    border-radius: 7px;
    background: var(--fond);
    box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--nuit) 28%, var(--fond));
  }
  .pastille.eteinte {
    --fond: var(--releve);
  }
  .case .nom {
    max-width: 100%;
    overflow: hidden;
    font-size: 11px;
    font-weight: 620;
    color: var(--second);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .droite {
    display: flex;
    width: 380px;
    flex: none;
    flex-direction: column;
    gap: 14px;
    padding-top: 4px;
  }
  p {
    margin: 0;
    font-size: 12.5px;
    font-weight: 500;
    line-height: 17px;
    color: var(--legende);
  }
  .arturia {
    padding: 12px 14px;
    border-radius: 12px;
    background: color-mix(in srgb, var(--citron) 14%, var(--panneau));
    color: var(--texte);
  }
</style>

<script lang="ts">
  // Le MiniLab 3 en Compo (compo/CompoMinilab) : ses commandes numérotées, ses trois rangées de huit (les effets, les
  // scènes, avec Shift) dans les couleurs qu'il s'allume, et ses gestes. Ses rôles sont les mêmes en Live.
  import { manettes } from '../../../etat/manettes.svelte';
  import { nomDeScene, nombreDeScenes } from '../../../modes/zones/scenes/matrice/gestes';
  import { COMPO_MANETTES } from '../../../textes/compo-manettes-pages';
  import { MANETTES_PAGES } from '../../../textes/manettes-pages';
  import Dernier from '../Dernier.svelte';
  import DessinMinilab from '../DessinMinilab.svelte';
  import { EFFETS, type Lampe } from '../lampes';
  import Marque from '../Marque.svelte';
  import { mesuresMinilab } from '../mesures';
  import type { Geste } from './geste';
  import Groupe from './Groupe.svelte';
  import { lireMinilabDeCompo } from './lampes';
  import Tete from './Tete.svelte';
  import { ecranDe, etatMontre, fadersMinilab, lumieresDe, molettes, pisteChoisie, touches } from './vivant';

  const T = COMPO_MANETTES.minilab;
  const K = COMPO_MANETTES.touches;
  const M = mesuresMinilab(1.08);
  const w = M.zones;

  const image = $derived(manettes.compo.image);
  const minilab = $derived(lireMinilabDeCompo(lumieresDe('minilab', image)));
  const piste = $derived(pisteChoisie(image));
  const teinte = $derived(piste?.teinte ?? 'rose');
  const kit = $derived(image.kit);
  const arturia = $derived(manettes.compo.etat.minilab.programme === 'arturia');

  /** Une case d'une rangée : sa teinte mêlée au panneau, et la force du mélange ; sans teinte, elle est éteinte. */
  interface Case {
    readonly nom: string;
    readonly teinte: string | null;
    readonly part: number;
  }
  /** En dessous, une lumière se confond avec une case éteinte. */
  const FAIBLE = 0.2;
  const caseDe = (nom: string, l: Lampe | null | undefined): Case =>
    l && l.force >= FAIBLE
      ? { nom, teinte: l.teinte, part: Math.round(l.force * 100) }
      : { nom, teinte: null, part: 0 };
  // Au repos, la teinte de l'effet ; tenu, blanc comme sur l'appareil.
  const effets = $derived(
    MANETTES_PAGES.minilab.effets.map((nom, k) =>
      caseDe(nom, minilab.a[k] ?? { teinte: EFFETS[k] ?? 'blanc', force: 1 }),
    ),
  );
  const scenes = $derived(minilab.b.map((l, k) => caseDe(k < nombreDeScenes() ? nomDeScene(k) : T.pasDeScene, l)));
  const avecShift = $derived(T.avecShift.map((nom, k) => caseDe(nom, minilab.shift[k])));
  const rangees = $derived([
    { nom: T.rangees.a, cases: effets },
    { nom: T.rangees.b, cases: scenes },
    { nom: T.rangees.shift, cases: avecShift },
  ]);

  // --- Les gestes ------------------------------------------------------------------------------------------

  const SHIFT = { texte: K.shift, plein: true } as const;
  const MOLETTE = { texte: K.laMolette } as const;
  const geste = (dit: readonly [string, string], ...commandes: Geste['touches']): Geste => ({
    touches: commandes,
    dit,
  });

  const jouer = $derived([
    geste(manettes.reglages.clavier === 'melodie' ? T.clavierMelodie : kit ? T.kit.clavier : T.clavier, {
      texte: K.leClavier,
      teinte,
    }),
    geste(T.garder, SHIFT, { texte: K.pad7, teinte: 'rouge' }),
    geste(T.note, { texte: K.padTenu, teinte }, { texte: K.touche }),
  ]);
  const son = $derived([
    geste(kit === null ? T.macros : kit.onglet === 'fut' ? T.kit.huit : T.kit.macros, {
      texte: K.huitMolettes,
      teinte,
    }),
    geste(kit?.onglet === 'fut' ? T.kit.son : T.son, MOLETTE),
    geste(T.piste, SHIFT, MOLETTE),
  ]);
  const LIVE = $derived([
    ...(kit === null ? [] : [geste(T.kit.bande, { texte: K.laBande, teinte: 'citron' })]),
    geste(T.effets, { texte: K.padsA, teinte: 'rouge' }),
    geste(T.scenes, { texte: K.padsB, teinte: 'vert' }),
    geste(T.faders, { texte: K.quatreFaders, teinte: 'citron' }),
  ]);
</script>

<div class="page" style:--piste="var(--{teinte})">
  <Tete titre={T.titre} sous={T.sous} {piste} />

  <div class="rangee">
    <div class="gauche">
      <DessinMinilab
        e={1.08}
        {teinte}
        molettes={molettes(image)}
        faders={fadersMinilab(image)}
        pads={minilab.a}
        ecran={ecranDe(image)}
        touches={touches()}
        shift={etatMontre().minilab.shift}
        etiquette={MANETTES_PAGES.dessins.minilab}
      >
        <Marque n={1} x={w.clavier.x + 14} y={w.clavier.y + 14} teinte="piste" />
        <Marque n={2} x={w.molettes.x - 4} y={w.molettes.y - 2} teinte="piste" />
        <Marque n={3} x={w.ecran.x - 4} y={w.ecran.y - 2} teinte="blanc" />
        <Marque n={4} x={w.pads.x - 4} y={w.pads.y - 4} teinte="rouge" />
        <Marque n={5} x={w.faders.x + w.faders.w + 4} y={w.faders.y - 2} teinte="citron" />
        <Marque n={6} x={w.boutons.x - 2} y={w.boutons.y - 2} teinte="vert" />
      </DessinMinilab>
      {#each rangees as r, i (i)}
        <div class="huit" data-rangee={i}>
          <span class="intitule">{r.nom}</span>
          {#each r.cases as c, k (k)}
            <span class="case">
              <span
                class={['pastille', { eteinte: c.teinte === null }]}
                data-teinte={c.teinte}
                style:--teinte={c.teinte === null ? undefined : `var(--${c.teinte})`}
                style:--part="{c.part}%"
              ></span>
              <span class="nom">{c.nom}</span>
            </span>
          {/each}
        </div>
      {/each}
      <Dernier appareil="minilab" />
    </div>

    <div class="droite">
      <Groupe titre={T.groupes.jouer} gestes={jouer} />
      <Groupe titre={T.groupes.son} gestes={son} />
      <Groupe titre={T.groupes.live} gestes={LIVE} />
      {#if arturia}
        <p data-arturia>{MANETTES_PAGES.minilab.programme}</p>
      {/if}
    </div>
  </div>
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    gap: 22px;
  }
  .rangee {
    display: flex;
    align-items: flex-start;
    gap: 44px;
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
  .intitule {
    flex: none;
    width: 92px;
    margin-right: 14px;
    padding-top: 7px;
    color: var(--legende);
    font-size: 12px;
    font-weight: 650;
    line-height: 15px;
  }
  .case {
    display: flex;
    flex: none;
    width: 72px;
    flex-direction: column;
    align-items: center;
    gap: 5px;
  }
  .pastille {
    --fond: color-mix(in srgb, var(--teinte) var(--part), var(--panneau));
    box-sizing: border-box;
    width: 62px;
    height: 28px;
    border-radius: 7px;
    background: var(--fond);
    box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--nuit) 28%, var(--fond));
  }
  .pastille.eteinte {
    --fond: var(--releve);
  }
  .nom {
    max-width: 100%;
    overflow: hidden;
    color: var(--second);
    font-size: 11px;
    font-weight: 620;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .droite {
    display: flex;
    flex: 1 1 0;
    min-width: 0;
    flex-direction: column;
    gap: 20px;
  }
  p {
    margin: 0;
    padding: 12px 14px;
    border-radius: 12px;
    background: color-mix(in srgb, var(--citron) 14%, var(--panneau));
    color: var(--texte);
    font-size: 12.5px;
    font-weight: 500;
    line-height: 17px;
  }
</style>

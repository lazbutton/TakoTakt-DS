<script lang="ts">
  // Des composants à la place exacte qu'ils ont dans trois maquettes (Main, Mixage, Importer), pour les
  // comparer à leur photo. Le reste de la fenêtre est vide : c'est le travail d'autres fiches.
  import { TRANCHES } from '../../gen/registre';
  import { Bouton, Case, Choix, Clavier, Dock, Fader, Module, Molette, Spectre, Tableau } from '../composants';
  import { TEXTES_GALERIE } from '../textes/composants';
  import { MACROS, PROJETS, SPECTRES, TRANCHES_DEMO } from './donnees';
  import { etat } from './etat.svelte';
  import Modules from './Modules.svelte';

  let { maquette }: { maquette: 'Main' | 'Mixage' | 'Importer' } = $props();
  const T = TEXTES_GALERIE;

  let macros = $state(MACROS.map((m) => ({ nom: m.nom, valeur: m.valeur as number })));
  let hauteur = $state(0.5);
  let modulation = $state(0.18);
  let page = $state(0);
  let cote = $state(1);

  let volumes: number[] = $state(TRANCHES_DEMO.map((t) => t.volume));
  const plafond = Math.max(...TRANCHES_DEMO.slice(0, 5).map((t) => t.crete));
  const general = SPECTRES.map((s, i) => ({
    bandes: s.map((v) => v + (TRANCHES_DEMO[i]?.crete ?? 0) - plafond),
    teinte: (['rose', 'bleu', 'vert', 'violet', 'cyan'] as const)[i],
  }));
  let choisi = $state(0);
  let coches = $state(PROJETS.map((p) => p[4] as boolean));
</script>

<div class="fenetre">
  {#if maquette === 'Main'}
    <div class="entete">
      <Choix forme="pages" noms={T.pages} choisi={page} choisir={(i) => (page = i)} etiquette={T.pagesDe} />
      <span style:flex="1"></span>
      <Choix forme="pastilles" noms={T.cotes} choisi={cote} choisir={(i) => (cote = i)} etiquette={T.cote} />
      <Bouton icone="de" hauteur={34}>{T.planche.outils.varier}</Bouton>
      <Bouton icone="garder" hauteur={34}>{T.garder}</Bouton>
    </div>
    <div class="grille">
      <Modules nom="osc1" /><Modules nom="osc2" /><Modules nom="osc3" /><Modules nom="melange" />
      <div class="large"><Modules nom="filtres" /></div>
      <Modules nom="enveloppes" /><Modules nom="lfo" />
    </div>
    <div class="dock">
      <Dock
        {macros}
        changerMacro={(i, v, g) => {
          const m = macros[i];
          if (m) m.valeur = v;
          etat.noter(`macro${i + 1}`, v, g);
        }}
      >
        <div class="molettes">
          <Molette nom={T.molettes[0]} valeur={hauteur} changer={(v) => (hauteur = v)} rappel />
          <Molette nom={T.molettes[1]} valeur={modulation} changer={(v) => (modulation = v)} />
        </div>
        <Clavier largeur={712} hauteur={114} tenues={[59, 62, 66, 69]} />
      </Dock>
    </div>
  {:else if maquette === 'Mixage'}
    {#each TRANCHES.slice(0, 8) as t, i (t.id)}
      <div style="--piste: var(--{t.teinte}); left: {226 + 143 * i}px" class={['tranche', { large: i === 7 }]}>
        <Module titre={t.nom} hauteur={96}>
          {#snippet ecran()}
            {#if i < 5}<Spectre couches={[{ bandes: SPECTRES[i] ?? [] }]} />{:else if i === 7}<Spectre
                couches={general}
              />{/if}
          {/snippet}
          <span></span>
        </Module>
        <div class="curseur">
          <Fader
            nom={t.nom}
            valeur={volumes[i] ?? 0}
            changer={(v, g) => {
              volumes[i] = v;
              etat.noter(`volume${i}`, v, g);
            }}
            niveaux={TRANCHES_DEMO[i]?.niveaux ?? []}
            largeur={i === 7 ? 159 : 121}
          />
        </div>
      </div>
    {/each}
  {:else}
    <div class="projets">
      <Tableau
        etiquette={T.projets.titre}
        colonnes={T.projets.colonnes}
        lignes={PROJETS}
        cle={(p) => p[0]}
        choisie={choisi}
        choisir={(i) => (choisi = i)}
        cocher={(i) => (coches[i] = coches[i] !== true)}
        hauteur={43}
        retrait={8}
        marge={0}
        force={0.22}
      >
        {#snippet contenu(p, c)}
          {const i = $derived(PROJETS.indexOf(p))}
          {#if c.cle === 'nom'}
            <span class={['projet', { non: coches[i] !== true }]}>
              <Case cochee={coches[i] === true} etiquette={p[0]} changer={(v) => (coches[i] = v)} />{p[0]}
            </span>
          {:else}{c.cle === 'tempo' ? p[1] : c.cle === 'ton' ? p[2] : p[3]}{/if}
        {/snippet}
      </Tableau>
    </div>
  {/if}
</div>

<style>
  .fenetre {
    position: relative;
    width: 1440px;
    height: 900px;
    overflow: hidden;
    background: var(--facade);
  }
  .entete {
    position: absolute;
    left: 226px;
    top: 52px;
    width: 1200px;
    height: 56px;
    display: flex;
    align-items: center;
    gap: 22px;
  }
  .grille {
    position: absolute;
    left: 226px;
    top: 218px;
    width: 1200px;
    height: 532px;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    grid-template-rows: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .grille .large {
    grid-column: span 2;
    display: flex;
    min-height: 0;
  }
  .dock {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
  }
  .molettes {
    display: flex;
    gap: 8px;
  }
  .tranche {
    position: absolute;
    top: 222px;
    width: 133px;
    height: 666px;
    display: flex;
  }
  .tranche.large {
    width: 199px;
  }
  .curseur {
    position: absolute;
    left: 11px;
    top: 420px;
  }
  .large .curseur {
    left: 25px;
  }
  .projets {
    position: absolute;
    left: 226px;
    top: 195px;
    width: 388px;
    padding: 12px;
    background: var(--panneau);
  }
  .projet {
    display: flex;
    align-items: center;
    gap: 9px;
  }
  .non {
    color: var(--second);
  }
</style>

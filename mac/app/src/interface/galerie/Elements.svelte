<script lang="ts">
  // Tous les composants, branchés : on les essaie ici à la main, et les essais y font leurs gestes.
  import { FUTS, TRANCHES } from '../../gen/registre';
  import {
    BoutonNu,
    Bouton,
    Case,
    Choix,
    Clavier,
    Diodes,
    Ecran,
    Enveloppe,
    Facade,
    Fader,
    Icone,
    ICONES,
    Liste,
    Logo,
    Macro,
    Molette,
    Niveau,
    nomDeNote,
    Pad,
    PadFrappe,
    Puce,
    Rang,
    Recherche,
    Spectre,
    Tableau,
    Titre,
    Voyant,
    type NomIcone,
  } from '../composants';
  import { TEXTES_GALERIE } from '../textes/composants';
  import { MACROS, PROJETS, SPECTRES } from './donnees';
  import { etat } from './etat.svelte';
  import Modules from './Modules.svelte';
  import R from './R.svelte';

  const T = TEXTES_GALERIE;
  let piste = $state(0);
  let muet = $state(false);
  let seule = $state(false);
  let puce = $state(true);
  let cherche = $state('');
  let famille = $state(1);
  let projet = $state(0);
  let coches = $state([true, false, false, false]);
  let macro = $state(42);
  let hauteur = $state(0.5);
  let volume = $state(-6);
  let sonnent: number[] = $state([]);
  let pas = $state([true, false, true, false]);
  let fut = $state(-1);
  let onglet = $state(0);
  let enveloppe = $state({ delai: 0, attaque: 900, palier: 0, declin: 1500, maintien: 40, relache: 2500 });
  const NOMS = Object.keys(ICONES) as NomIcone[];
</script>

<div class="tout" style="--piste: var(--{TRANCHES[piste]?.teinte})">
  <header>
    <Logo />
    <Choix
      forme="segments"
      noms={TRANCHES.slice(0, 5).map((t) => t.nom)}
      choisi={piste}
      choisir={(i) => (piste = i)}
      etiquette={T.piste}
    />
    <nav>
      {#each T.vues as [lien, nom] (lien)}<a href="#{lien}">{nom}</a>{/each}
    </nav>
  </header>

  <div class="colonnes">
    <div class="modules" data-essai="modules">
      <Modules nom="osc1" /><Modules nom="enveloppes" />
      <div class="filtres"><Modules nom="filtres" /></div>
    </div>

    <Facade seule marge="10px">
      <Titre>{T.elements.cellules}</Titre>
      <Rang>
        <R id="osc3.position" premiere /><R id="echo.temps" /><R id="osc3.demi_tons" /><R id="lfo2.division" /><R
          id="lfo2.synchro"
          teinte="citron"
        /><R id="tranche.pano" /><R id="echo.temps_pas" /><R id="resonateur.note" />
      </Rang>
      <div class="ligne">
        <Bouton icone="lecture" onclick={() => etat.noter('bouton', 1)}>{T.elements.ecouter}</Bouton>
        <Bouton icone="gauche" etiquette={T.elements.precedent} />
        <Bouton plein icone="sortir">{T.elements.exporter}</Bouton>
        <Bouton disabled icone="de">{T.planche.outils.varier}</Bouton>
        <BoutonNu
          icone={muet ? 'coupe' : 'son'}
          etiquette={T.elements.couper}
          enfonce={muet}
          teinte="rouge"
          onclick={() => (muet = !muet)}
        />
        <BoutonNu
          icone="casque"
          etiquette={T.elements.solo}
          enfonce={seule}
          teinte="citron"
          onclick={() => (seule = !seule)}
        />
        <Puce allumee={puce} onclick={() => (puce = !puce)}>{T.elements.puce}</Puce>
        <Choix
          forme="ecran"
          noms={T.modules.envs}
          choisi={onglet}
          choisir={(i) => (onglet = i)}
          etiquette={T.modules.enveloppes}
        />
        <Voyant /><Voyant allume={false} />
        <Diodes
          nombre={12}
          teintes={['rose', 'rose', 'bleu', 'vert', 'violet']}
          hauteur={8}
          etiquette={T.elements.voix}
        />
        <Niveau valeurs={[0.72, 0.66]} cretes={[0.9, 0.8]} nom={T.elements.sortie} />
      </div>
    </Facade>

    <div class="trois">
      <Facade seule marge="10px">
        <Recherche texte={cherche} chercher={(t) => (cherche = t)} exemple={T.elements.exemple} />
        <Liste
          etiquette={T.elements.familles}
          lignes={T.elements.lignes.map(([nom, detail]) => ({ nom, detail }))}
          choisie={famille}
          choisir={(i) => (famille = i)}
        />
      </Facade>
      <Facade seule marge="10px">
        <Tableau
          etiquette={T.projets.titre}
          colonnes={T.projets.colonnes}
          lignes={PROJETS.slice(0, 4)}
          cle={(p) => p[0]}
          choisie={projet}
          choisir={(i) => (projet = i)}
          ouvrir={(i) => etat.noter('ouvrir', i)}
          cocher={(i) => (coches[i] = coches[i] !== true)}
        >
          {#snippet contenu(p, c)}
            {const i = $derived(PROJETS.indexOf(p))}
            {#if c.cle === 'nom'}
              <span class="ligne">
                <Case cochee={coches[i] === true} etiquette={p[0]} changer={(v) => (coches[i] = v)} />{p[0]}
              </span>
            {:else}{c.cle === 'tempo' ? p[1] : c.cle === 'ton' ? p[2] : p[3]}{/if}
          {/snippet}
        </Tableau>
      </Facade>
      <Ecran seul>
        <Enveloppe
          prefixe="env_mod"
          valeurs={enveloppe}
          changer={(id, v, g) => {
            enveloppe[id.slice('env_mod.'.length) as keyof typeof enveloppe] = v;
            etat.noter(id, v, g);
          }}
        />
      </Ecran>
      <Ecran seul>
        <Spectre
          couches={[{ bandes: SPECTRES[3] ?? [] }]}
          courbe={Array.from({ length: 61 }, (_, i) => 6 * Math.sin(i / 9))}
        />
      </Ecran>
    </div>

    <div class="ligne jeu">
      <div class="macro">
        <Macro
          numero={1}
          nom={MACROS[0].nom}
          valeur={macro}
          changer={(v, g) => {
            macro = v;
            etat.noter('macro', v, g);
          }}
        />
      </div>
      <Molette
        nom={T.molettes[0]}
        valeur={hauteur}
        changer={(v) => {
          hauteur = v;
          etat.noter('molette', v);
        }}
        rappel
      />
      <Clavier
        largeur={600}
        hauteur={114}
        octaves={4}
        tenues={sonnent}
        secondes={[60, 64, 67]}
        jouer={(n, v) => {
          sonnent = [...sonnent, n];
          etat.noter('jouer', n, v);
        }}
        relacher={(n) => {
          sonnent = sonnent.filter((x) => x !== n);
          etat.noter('relacher', n);
        }}
      />
      <div class="pads">
        {#each FUTS.slice(0, 4) as [nom, note], i (nom)}
          <PadFrappe
            {nom}
            note={nomDeNote(note)}
            sonne={fut === i}
            frapper={(v) => {
              fut = i;
              etat.noter('frapper', i, v);
            }}
            lever={() => (fut = -1)}
          />
        {/each}
      </div>
      <Fader
        nom={T.elements.sortie}
        valeur={volume}
        changer={(v, g) => {
          volume = v;
          etat.noter('fader', v, g);
        }}
        niveaux={[-9, -12]}
        cretes={[-3, -5]}
        hauteur={150}
      />
    </div>

    <div class="ligne">
      {#each pas as allume, i (i)}
        <Pad
          etiquette={T.pas(i + 1)}
          {allume}
          force={i === 2 ? 0.4 : 1}
          joue={i === 3}
          onclick={() => (pas[i] = !allume)}
        />
      {/each}
      <span class="icones">
        {#each NOMS as n (n)}<span title={n}><Icone nom={n} /></span>{/each}
      </span>
    </div>
  </div>
</div>

<style>
  .tout {
    height: 100%;
    overflow: auto;
    background: var(--facade);
  }
  header {
    height: 52px;
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 0 20px;
    background: var(--nuit);
    border-bottom: 1px solid var(--filet);
  }
  nav {
    margin-left: auto;
    display: flex;
    gap: 16px;
    font-size: 13px;
  }
  a {
    color: var(--second);
  }
  .colonnes {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 12px 20px;
  }
  .modules {
    display: grid;
    grid-template-columns: 1fr 1fr 2fr;
    grid-template-rows: 262px;
    gap: 10px;
  }
  .filtres {
    display: flex;
    min-width: 0;
  }
  .ligne {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .trois {
    display: grid;
    grid-template-columns: 1fr 2fr 2fr 1fr;
    grid-template-rows: 180px;
    gap: 10px;
    min-height: 0;
  }
  .jeu {
    justify-content: space-between;
  }
  .macro {
    width: 150px;
    height: 54px;
    display: grid;
  }
  .pads {
    flex: 1;
    height: 114px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  .icones {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    color: var(--second);
  }
</style>

<script lang="ts">
  // À droite de la grille (panneau_pas() des maquettes) : le pas choisi, puis le motif. Peu de réglages, tous lisibles :
  // ce que la piste a d'autre est dans le mode complet.
  import { reglage, type IdReglage } from '../../../gen/registre';
  import { auMorceau, valeurParmi } from '../../../modele';
  import { Cap, Glissiere, nouveauGeste, Puce, Segments, Touche } from '../../composants/grille';
  import { ecrireEnLigne } from '../../../gen/registre';
  import { atelier } from '../../etat/atelier.svelte';
  import { lieux } from '../../etat/lieux.svelte';
  import { FORCES } from '../../fenetre/force';
  import { COMPOSER } from '../../textes/composer';
  import { composer } from './composer.svelte';

  const T = COMPOSER;
  /** Les choix sans unité : ceux dont les mots prennent toute la ligne, et les autres. */
  const LARGE = 190;
  const MOYEN = 176;
  const COURT = 138;
  const VELOCITES = [FORCES.doux, FORCES.moyen, FORCES.fort] as const;
  const DUREES = [1, 2, 3, 4, 6, 8];
  const FOIS = [1, 2, 3, 4];
  const LONGUEURS = [16, 32, 64];
  /** Les vitesses de l'arpège sont celles du registre, sans la noire. */
  const VITESSE_DE = 1;

  const grille = $derived(composer.grille);
  const tenue = $derived(composer.tenue);
  const pas = $derived(tenue === null ? null : grille.pasA(tenue.k, tenue.r));
  const ids = $derived(grille.ids);

  /** Le pas choisi, tel qu'il se nomme : « Kick », « A#4 », « R · B », « Bmaj7 ». */
  const nom = $derived.by((): string => {
    if (tenue === null) return '';
    if (tenue.nom !== '') return tenue.nom;
    const r = composer.noms[tenue.r];
    if (grille.genre === 'accords')
      return grille.partition.accordA((composer.debut + tenue.c) * grille.partition.d).nom;
    if (grille.genre === 'basse') return `${r?.court ?? ''} · ${r?.long.split(' ')[0] ?? ''}`;
    return grille.genre === 'batterie' ? (r?.court ?? '') : `${r?.court ?? ''}${r?.long ?? ''}`;
  });

  const lire = (id: IdReglage): number => valeurParmi(pas?.reglages ?? {}, reglage(id));
  /** Le segment le plus proche : une note de la DS garde sa vélocité tant qu'on n'y touche pas. */
  const force = $derived.by(() => {
    const v = lire(ids.velocite);
    return VELOCITES.reduce((m, x, i) => (Math.abs(x - v) < Math.abs((VELOCITES[m] ?? 0) - v) ? i : m), 0);
  });
  const chance = $derived(lire(ids.chance));
  const longueur = $derived(grille.longueur);
  const swing = $derived(atelier.valeur(auMorceau('morceau.swing')));
  const egrenage = $derived(composer.valeurDuMotif('motif.egrenage'));
  const poser = (id: IdReglage, v: number | undefined): void => {
    if (v !== undefined) composer.reglerLePas(id, v);
  };
  const duMotif = (id: IdReglage, v: number | undefined): void => {
    if (v !== undefined) composer.reglerLeMotif(id, v);
  };
  const duo = $derived(lieux.manettes.reperes && (lieux.manettes.apc || lieux.manettes.minilab));
</script>

{#snippet laLongueur()}
  <div class="ligne">
    <span class="quoi">{T.longueur}</span>
    <Segments
      etiquette={T.longueur}
      noms={LONGUEURS.map(String)}
      choisi={LONGUEURS.indexOf(longueur)}
      choisir={(i) => duMotif('motif.longueur', LONGUEURS[i])}
      largeur={COURT}
    />
    <span class="valeur">{LONGUEURS.includes(longueur) ? T.longueurDite : T.longueurAutre(longueur)}</span>
  </div>
{/snippet}

<aside class={{ duo }} aria-label={T.lePas}>
  <div class="tete">
    <Cap>{T.lePas}</Cap><span class="ressort"></span>
    {#if tenue === null}<span class="ou">{T.aucun}</span>
    {:else}<span class="lequel">{nom}</span><span class="ou">{T.pas(tenue.c + 1)}</span>{/if}
  </div>
  <div class={['lignes', { sans: !composer.regle }]} inert={!composer.regle}>
    <div class="ligne">
      <span class="quoi">{T.force}</span>
      <Segments
        etiquette={T.force}
        noms={T.forces}
        choisi={composer.regle ? force : -1}
        choisir={(i) => poser(ids.velocite, VELOCITES[i])}
        largeur={MOYEN}
      />
    </div>
    <div class="ligne">
      {#if grille.chante}
        <span class="quoi">{T.duree}</span>
        <Segments
          etiquette={T.duree}
          noms={DUREES.map(String)}
          choisi={composer.regle ? DUREES.indexOf(lire('pas.duree')) : -1}
          choisir={(i) => poser('pas.duree', DUREES[i])}
          largeur={LARGE}
        />
      {:else}
        <span class="quoi">{T.repeter}</span>
        <Segments
          etiquette={T.repeter}
          noms={FOIS.map(T.fois)}
          choisi={composer.regle ? FOIS.indexOf(lire(ids.roulement)) : -1}
          choisir={(i) => poser(ids.roulement, FOIS[i])}
          largeur={MOYEN}
        />
      {/if}
    </div>
    <div class="ligne">
      <span class="quoi">{T.chance}</span>
      <Glissiere
        id={ids.chance}
        valeur={chance}
        changer={(v, geste) => composer.reglerLePas(ids.chance, v, geste)}
        largeur={COURT}
        etiquette={T.chance}
      />
      <span class="valeur">{ecrireEnLigne(reglage(ids.chance), chance)}</span>
    </div>
  </div>

  <span class="filet"></span>
  <div class="tete"><Cap>{T.leMotif}</Cap></div>
  <div class="lignes">
    {#if grille.genre === 'arpege'}
      <div class="ligne">
        <span class="quoi">{T.sens}</span>
        <Segments
          etiquette={T.sens}
          noms={T.sensNoms}
          choisi={composer.valeurDuMotif('motif.sens')}
          choisir={(i) => duMotif('motif.sens', i)}
          largeur={LARGE}
          corps={11}
        />
      </div>
      <div class="ligne">
        <span class="quoi">{T.octaves}</span>
        <Segments
          etiquette={T.octaves}
          noms={FOIS.map(String)}
          choisi={composer.valeurDuMotif('motif.octaves') - 1}
          choisir={(i) => duMotif('motif.octaves', i + 1)}
          largeur={MOYEN}
        />
      </div>
      <div class="ligne">
        <span class="quoi">{T.vitesse}</span>
        <Segments
          etiquette={T.vitesse}
          noms={T.vitesses}
          choisi={composer.valeurDuMotif('motif.division') - VITESSE_DE}
          choisir={(i) => duMotif('motif.division', i + VITESSE_DE)}
          largeur={LARGE}
          corps={11}
        />
      </div>
    {:else}
      {#if grille.genre === 'accords'}
        <div class="ligne">
          <span class="quoi">{T.egrener}</span>
          <Glissiere
            id="motif.egrenage"
            valeur={egrenage}
            changer={(v, geste) => composer.reglerLeMotif('motif.egrenage', v, geste)}
            largeur={COURT}
            etiquette={T.egrener}
          />
          <span class="valeur">{ecrireEnLigne(reglage('motif.egrenage'), egrenage)}</span>
        </div>
      {/if}
      {@render laLongueur()}
      {#if grille.genre !== 'accords' && !duo}
        <div class="ligne">
          <span class="quoi">{T.swing}</span>
          <Glissiere
            id="morceau.swing"
            valeur={swing}
            changer={(v, geste) => atelier.regler(auMorceau('morceau.swing'), v, geste ?? nouveauGeste())}
            largeur={COURT}
            etiquette={T.swingDit}
          />
          <span class="valeur">{ecrireEnLigne(reglage('morceau.swing'), swing)}</span>
        </div>
      {/if}
    {/if}
  </div>

  <span class="ressort"></span>
  {#if duo}
    <div class="aide">
      {#if lieux.manettes.apc}
        <span><Puce pleine teinte="blanc" hauteur={18} corps={10}>{T.duo.apc}</Puce>{T.duo.tenir}</span>
      {/if}
      {#if lieux.manettes.minilab}
        <span><Puce pleine teinte="blanc" hauteur={18} corps={10}>{T.duo.minilab}</Puce>{T.duo.touche}</span>
        <span><Puce pleine teinte="blanc" hauteur={18} corps={10}>{T.duo.minilab}</Puce>{T.duo.molette}</span>
      {/if}
    </div>
  {:else}
    {#if tenue === null}
      <div class="gestes"><Touche>{T.choisir[0]}</Touche><span>{T.choisir[1]}</span></div>
    {/if}
    <div class="gestes">
      {#each T.gestes as [geste, fait] (geste)}<Touche>{geste}</Touche><span>{fait}</span>{/each}
    </div>
  {/if}
</aside>

<style>
  aside {
    width: 288px;
    flex: none;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 12px 14px;
    border-radius: 12px;
    background: var(--panneau);
    overflow: hidden;
  }
  .tete {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
  }
  .ressort {
    flex: 1;
  }
  .lequel {
    font-size: 12px;
    font-weight: 650;
    color: var(--blanc);
  }
  .ou {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .lignes {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .sans {
    opacity: 0.45;
  }
  .ligne {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 34px;
  }
  .quoi {
    width: 64px;
    flex: none;
    font-size: 12px;
    font-weight: 560;
    color: var(--legende);
  }
  .valeur {
    flex: 1;
    text-align: right;
    white-space: nowrap;
    font-size: 12px;
    font-weight: 620;
    color: var(--texte);
  }
  .filet {
    height: 1px;
    flex: none;
    margin: 8px 0 6px;
    background: var(--filet);
  }
  .gestes {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
    white-space: nowrap;
  }
  .aide {
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--releve);
  }
  .aide > span {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    font-weight: 600;
    color: var(--blanc);
  }
  /* Une petite fenêtre : les lignes se resserrent. */
  @media (max-height: 860px) {
    aside {
      padding: 10px 14px;
    }
    .ligne {
      height: 31px;
    }
    .filet {
      margin: 4px 0;
    }
    .tete {
      margin-bottom: 2px;
    }
    .duo .filet {
      margin: 2px 0;
    }
    .aide {
      padding: 6px 10px;
      gap: 3px;
    }
  }
</style>

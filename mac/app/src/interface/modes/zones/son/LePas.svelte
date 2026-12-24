<script lang="ts">
  // Le pas tenu (la rangée « Le pas » de panneau2() des maquettes) : sa force, sa durée ou sa répétition, sa chance,
  // puis ses verrous en citron. Sur la réglette d'un verrou, Suppr et Option-clic le libèrent : un verrou n'a pas de
  // valeur par défaut à rendre. La liste des verrous défile si elle ne tient pas.
  import { ecrireEnLigne, reglage, type IdReglage } from '../../../../gen/registre';
  import { valeurParmi } from '../../../../modele';
  import { BoutonNu, Cap, enTeinte, Glissiere, Icone, nouveauGeste, Segments } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { FORCES } from '../../../fenetre/force';
  import { IDS, type Genre } from '../../../lieux/composer/grille';
  import { COMPO_SON } from '../../../textes/compo-son';
  import { COMPOSER } from '../../../textes/composer';
  import { detail } from './detail.svelte';
  import type { Degre } from './disposition';
  import Ligne from './Ligne.svelte';
  import type { PasDuPanneau, VerrouDuPas } from './pas';

  interface Props {
    degre: Degre;
    largeur: number;
    genre: Genre;
    tenu: PasDuPanneau;
  }
  let { degre, largeur, genre, tenu }: Props = $props();

  const T = COMPOSER;
  const VELOCITES = [FORCES.doux, FORCES.moyen, FORCES.fort] as const;
  const DUREES = [1, 2, 3, 4, 6, 8];
  /** La colonne du nom d'un verrou : le cadenas et le nom d'une macro, jusqu'à douze lettres (« Tremblements »). */
  const NOM_DU_VERROU = 104;
  const FOIS = [1, 2, 3, 4];
  /** Un choix, une réglette : ce que la rangée leur laisse. */
  const choix = $derived(largeur - 108);
  const rail = $derived(largeur - 166);

  const tranche = $derived(atelier.piste);
  const ids = $derived(genre === 'batterie' ? IDS.frappe : IDS.pas);
  const lire = (id: IdReglage): number => valeurParmi(tenu.pas.reglages, reglage(id));
  /** Le segment le plus proche : une note de la DS garde sa vélocité tant qu'on n'y touche pas. */
  const force = $derived.by(() => {
    const v = lire(ids.velocite);
    return VELOCITES.reduce((m, x, i) => (Math.abs(x - v) < Math.abs((VELOCITES[m] ?? 0) - v) ? i : m), 0);
  });
  const chance = $derived(lire(ids.chance));

  const poser = (id: IdReglage, v: number | undefined, geste = nouveauGeste()): void => {
    if (v !== undefined) atelier.regler({ tranche, rang: tenu.rang, id }, v, geste);
  };
  const verrouiller = (texte: string, valeur: number | null, geste = nouveauGeste()): void =>
    atelier.faire({ op: 'verrouiller', tranche, pas: tenu.rang, cible: texte, valeur }, geste);
  function liberer(e: KeyboardEvent | PointerEvent, v: VerrouDuPas): void {
    if (e.target instanceof HTMLInputElement) return;
    if (e instanceof KeyboardEvent ? !['Delete', 'Backspace'].includes(e.key) || e.metaKey : !e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    verrouiller(v.texte, null);
  }
</script>

<div class="pas" role="group" aria-label={T.lePas}>
  <div class="titre">
    <Cap>{T.lePas}</Cap>
    <span class="tout" data-tout-regler>
      <BoutonNu
        icone="reglages"
        etiquette={COMPO_SON.detail.ouvrir}
        cote={20}
        taille={12}
        enfonce={detail.ouvert}
        onclick={() => detail.basculer()}
      />
    </span>
    <span class="ressort"></span>
    <span class="lequel">{tenu.nom}</span><span class="ou">{T.pas(tenu.k + 1)}</span>
  </div>
  <Ligne nom={T.force} hauteur={degre.ligne}>
    <Segments
      etiquette={T.force}
      noms={T.forces}
      choisi={force}
      choisir={(i) => poser(ids.velocite, VELOCITES[i])}
      hauteur={degre.choix}
      largeur={choix}
    />
  </Ligne>
  {#if genre === 'batterie'}
    <Ligne nom={T.repeter} hauteur={degre.ligne}>
      <Segments
        etiquette={T.repeter}
        noms={FOIS.map(T.fois)}
        choisi={FOIS.indexOf(lire(ids.roulement))}
        choisir={(i) => poser(ids.roulement, FOIS[i])}
        hauteur={degre.choix}
        largeur={choix}
      />
    </Ligne>
  {:else}
    <Ligne nom={T.duree} hauteur={degre.ligne}>
      <Segments
        etiquette={T.duree}
        noms={DUREES.map(String)}
        choisi={DUREES.indexOf(lire('pas.duree'))}
        choisir={(i) => poser('pas.duree', DUREES[i])}
        hauteur={degre.choix}
        largeur={choix}
      />
    </Ligne>
  {/if}
  <Ligne nom={T.chance} hauteur={degre.ligne} valeur={ecrireEnLigne(reglage(ids.chance), chance)}>
    <Glissiere
      id={ids.chance}
      valeur={chance}
      changer={(v, geste) => poser(ids.chance, v, geste)}
      largeur={rail}
      etiquette={T.chance}
    />
  </Ligne>
  {#if tenu.verrous.length > 0}
    <div class="verrous">
      {#each tenu.verrous as v (v.texte)}
        <div
          class="verrou"
          role="presentation"
          title={COMPO_SON.liberer}
          data-verrou={v.texte}
          style={enTeinte('citron')}
          onkeydowncapture={(e) => liberer(e, v)}
          onpointerdowncapture={(e) => liberer(e, v)}
        >
          <Ligne hauteur={degre.ligne} colonne={NOM_DU_VERROU} valeur={ecrireEnLigne(v.cible.r, v.valeur)}>
            {#snippet etiquette()}
              <span class="cadenas"><Icone nom="cadenas" taille={11} /></span>
              <span class="nom">{v.cible.nom}</span>
            {/snippet}
            <Glissiere
              id={v.cible.r.id as IdReglage}
              valeur={v.valeur}
              changer={(x, geste) => verrouiller(v.texte, x, geste)}
              centre={v.cible.r.centre !== null}
              largeur={rail - (NOM_DU_VERROU - 60)}
              etiquette={COMPO_SON.verrou(v.cible.nom)}
            />
          </Ligne>
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .pas {
    display: flex;
    flex: 0 1 auto;
    flex-direction: column;
    gap: 2px;
    min-height: 0;
  }
  /* 15 et 6 : le titre et son écart, que disposition.ts compte. */
  /* Plus haut que le titre, qui ne grandit pas pour lui. */
  .tout {
    margin: -3px 0 -3px 2px;
    display: flex;
  }
  .titre {
    display: flex;
    flex: none;
    align-items: center;
    gap: 8px;
    height: 15px;
    margin-bottom: 4px;
  }
  .ressort {
    flex: 1;
  }
  .lequel {
    font-size: 12px;
    font-weight: 680;
    color: var(--blanc);
  }
  .ou {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .verrous {
    display: flex;
    flex: 0 1 auto;
    flex-direction: column;
    gap: 2px;
    min-height: 0;
    overflow: hidden auto;
    /* Dans la plus petite fenêtre, la liste défile : son ascenseur ne tranche pas sur le panneau. */
    scrollbar-width: thin;
    scrollbar-color: var(--releve) transparent;
  }
  .cadenas {
    display: flex;
    flex: none;
    color: var(--citron);
  }
  .nom {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 600;
    color: var(--citron);
  }
</style>

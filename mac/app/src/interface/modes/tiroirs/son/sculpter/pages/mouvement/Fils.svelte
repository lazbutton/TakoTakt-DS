<script lang="ts">
  // La table des fils (table_fils() des maquettes) : qui fait bouger quoi, et de combien, jusqu'à 256 lignes. « Lier »
  // en pose un (une source, puis un réglage) ; un clic sur une ligne ouvre ses huit réglages sous la table.
  import { ecrireEnLigne, MODULES, NOMBRES, reglage, type IdReglage } from '../../../../../../../gen/registre';
  import { valeurParmi, viseSurLaPiste, type Fil } from '../../../../../../../modele';
  import { Bouton, BoutonNu, Carte, Menu, nouveauGeste } from '../../../../../../composants/grille';
  import { poserFil, retirerFil } from '../../../../../../ecrans/modulation/fils';
  import { placeDuFil, valeurDeBorne } from '../../../../../../ecrans/modulation/lois';
  import { atelier } from '../../../../../../etat/atelier.svelte';
  import { magasin } from '../../../../../../etat/magasin.svelte';
  import { MOUVEMENT as T } from '../../../../../../textes/sculpter-mouvement';
  import { sculpter } from '../../etat.svelte';
  import { nomDeSource, sourcesDe } from '../../noms';
  import Reglage from '../../Reglage.svelte';
  import LigneDeFil from './LigneDeFil.svelte';
  import { cibleCourte, ciblesALier } from './mouvement';

  interface Props {
    /** La source du fil qu'on vient de choisir : la page y montre sa rangée. */
    montrer: (source: string) => void;
  }
  let { montrer }: Props = $props();

  const tranche = $derived(atelier.piste);
  const fils = $derived(atelier.projet.pistes[tranche]?.son.fils ?? []);
  const poses = $derived(fils.flatMap((f, rang) => (f === null ? [] : [{ rang, fil: f as Fil }])));

  /** La ligne choisie, et si ses réglages sont montrés. */
  let choisi = $state(-1);
  let ouvert = $state(false);
  const choisie = $derived(poses.find((p) => p.rang === choisi) ?? poses[0]);
  const detail = $derived(ouvert && choisie?.rang === choisi ? choisie : undefined);

  // Une autre piste : ses fils, sa table.
  $effect.pre(() => {
    void tranche;
    ouvert = false;
    choisi = -1;
  });

  function ouvrir(rang: number): void {
    if (ouvert && choisi === rang) {
      ouvert = false;
      return;
    }
    choisi = rang;
    ouvert = true;
    montrer(fils[rang]?.source ?? '');
  }

  const COURTS = MODULES.find((m) => m.module === 'fil')?.reglages ?? [];
  const BORNES = ['minimum', 'maximum'];

  /** Une borne s'écrit dans l'unité du réglage visé ; une hauteur, en % de la course. */
  function texteDe(court: string, rang: number): string | undefined {
    if (!BORNES.includes(court) || detail === undefined) return undefined;
    const but = viseSurLaPiste(atelier.projet, tranche, detail.fil.cible, 'fil')?.r;
    if (but === undefined || (but.etendueMod !== null && but.etendueMod > 0)) return undefined;
    const v = valeurParmi(fils[rang]?.reglages ?? {}, reglage(`fil.${court}` as IdReglage));
    return ecrireEnLigne(but, valeurDeBorne(but, v));
  }

  // « Lier » : d'abord qui, puis quoi.
  let menuSources = $state<HTMLElement | null>(null);
  let menuCibles = $state<HTMLElement | null>(null);
  let source = $state('');
  const groupes = $derived(sourcesDe(atelier.kit));
  const sources = $derived([...groupes.mouvement, ...groupes.jeu, ...groupes.macros]);
  const cibles = $derived(ciblesALier(tranche, atelier.projet.pistes[tranche]?.effets ?? [], atelier.kit));

  function choisirSource(i: number, ancre: HTMLElement): void {
    source = sources[i] ?? '';
    // Le premier menu se ferme avant que le second s'ouvre.
    setTimeout(() => (menuCibles = ancre));
  }

  function choisirCible(i: number): void {
    // Le premier choix : n'importe quel réglage, en le touchant.
    if (i === 0) {
      sculpter.prendre(source);
      return;
    }
    const cible = cibles[i - 1]?.cible;
    if (cible === undefined) return;
    const deja = placeDuFil(fils, source, cible);
    if (deja !== null) {
      atelier.annoncer(T.fils.deja);
      choisi = deja;
      ouvert = true;
      return;
    }
    const rang = poserFil(atelier, tranche, source, cible, nouveauGeste());
    if (rang === null) atelier.annoncer(T.fils.pleine, true);
    else {
      choisi = rang;
      ouvert = true;
      montrer(source);
    }
  }
</script>

<div class="fils">
  <Carte souple marge="12px 3px 10px 12px" role="group" aria-label={T.fils.titre}>
    <div class="corps">
      <div class="entete">
        <span class="nom">{T.fils.titre}</span>
        <span class="combien">{T.fils.combien(poses.length, NOMBRES.fils)}</span>
        <span class="pousse"></span>
        <Bouton icone="plus" aria-haspopup="listbox" onclick={(e) => (menuSources = e.currentTarget as HTMLElement)}>
          {T.fils.lier}
        </Bouton>
      </div>
      <div class="liste">
        <table>
          <thead>
            <tr>
              <th scope="col" class="c1">{T.fils.colonnes.qui}</th>
              <th scope="col" class="c2">{T.fils.colonnes.quoi}</th>
              <th scope="col" class="c3">{T.fils.colonnes.combien}</th>
            </tr>
          </thead>
          <tbody>
            {#each poses as p (p.rang)}
              <LigneDeFil rang={p.rang} fil={p.fil} choisie={p.rang === choisie?.rang} ouvrir={() => ouvrir(p.rang)} />
            {/each}
          </tbody>
        </table>
        {#if poses.length === 0}<p>{T.fils.aucun}</p>{/if}
      </div>
      {#if detail}
        {const nom = $derived(nomDeSource(detail.fil.source))}
        {const vers = $derived(cibleCourte(detail.fil.cible))}
        <div class="detail" role="group" aria-label={T.fils.reglages(nom, vers)}>
          <div class="titre">
            <span class="qui">{nom}</span>
            <span class="vers">{vers}</span>
            <span class="pousse"></span>
            <BoutonNu
              icone="corbeille"
              cote={24}
              taille={14}
              etiquette={T.fils.retirer}
              onclick={() => {
                retirerFil(atelier, magasin, tranche, detail.rang, nouveauGeste());
                ouvert = false;
              }}
            />
            <BoutonNu icone="croix" cote={24} taille={12} etiquette={T.fils.fermer} onclick={() => (ouvert = false)} />
          </div>
          <div class="grille">
            {#each COURTS as court (`${detail.rang} ${court}`)}
              <Reglage
                id={`fil.${court}` as IdReglage}
                rang={detail.rang}
                rangee={T.fils.reglages(nom, vers)}
                texte={texteDe(court, detail.rang)}
              />
            {/each}
          </div>
        </div>
      {/if}
    </div>
  </Carte>
</div>

{#if menuSources}
  <Menu
    etiquette={T.fils.source}
    options={sources.map(nomDeSource)}
    choisi={-1}
    traits={[groupes.mouvement.length, groupes.mouvement.length + groupes.jeu.length]}
    ancre={menuSources}
    choisir={(i) => {
      if (menuSources) choisirSource(i, menuSources);
    }}
    fermer={(rendre) => {
      if (rendre) menuSources?.focus();
      menuSources = null;
    }}
  />
{/if}
{#if menuCibles}
  <Menu
    etiquette={T.fils.cible}
    options={[T.fils.toucher, ...cibles.map((c) => c.nom)]}
    choisi={-1}
    traits={cibles.flatMap((c, i) => (i === 0 || cibles[i - 1]?.groupe !== c.groupe ? [i + 1] : []))}
    ancre={menuCibles}
    choisir={choisirCible}
    fermer={(rendre) => {
      if (rendre) menuCibles?.focus();
      menuCibles = null;
    }}
  />
{/if}

<style>
  .fils {
    flex: 0 0 372px;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  @media (max-width: 1300px) {
    .fils {
      flex-basis: 300px;
    }
  }
  .corps {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
  }
  .entete {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 32px;
    flex: none;
    padding-right: 9px;
  }
  .nom {
    font-size: 11px;
    font-weight: 750;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--legende);
  }
  .combien {
    font-size: 11px;
    color: var(--discret);
  }
  .pousse {
    flex: 1;
  }
  .liste {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
    scrollbar-width: thin;
    scrollbar-color: var(--releve) transparent;
  }
  table {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
  }
  thead th {
    position: sticky;
    top: 0;
    z-index: 1;
    padding: 0 10px 8px;
    border-bottom: 1px solid var(--filet);
    background: var(--facade);
    font-size: 11px;
    font-weight: 600;
    text-align: left;
    color: var(--legende);
  }
  .c1 {
    width: 24%;
  }
  .c2 {
    width: 42%;
  }
  .c3 {
    width: 34%;
  }
  /* La petite fenêtre : la source d'abord, elle ne se devine pas. */
  @media (max-width: 1300px) {
    thead th {
      padding-inline: 6px;
    }
    .c1 {
      width: 30%;
    }
    .c2 {
      width: 37%;
    }
    .c3 {
      width: 33%;
    }
  }
  thead th.c3 {
    text-align: right;
  }
  p {
    margin: 0;
    padding: 12px 10px;
    font-size: 13px;
    color: var(--discret);
  }
  .detail {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 6px;
    border-radius: 11px;
    background: var(--panneau);
  }
  .titre {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    padding: 0 6px;
    font-size: 12px;
    white-space: nowrap;
  }
  .qui {
    font-weight: 700;
    color: var(--citron);
  }
  .vers {
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--texte);
  }
  .grille {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .grille :global(.corps) {
    padding: 3px 6px 4px;
  }
</style>

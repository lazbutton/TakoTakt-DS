<script lang="ts">
  // La carte, le dossier ou ce qui est venu par le Wi-Fi, et ses projets (table_projets() des maquettes). On regarde une
  // ligne ; un double clic la reprend. Les flèches et Entrée sont à la feuille.
  import { Bouton, Icone, Puce } from '../../composants/grille';
  import { cleDe, imports } from '../../etat/import.svelte';
  import { jour, tempo, tonalite } from '../../etat/vues';
  import { auMorceau, valeurDe } from '../../../modele';
  import type { FichierSds } from '../../../pont/api';
  import { REPRENDRE as T } from '../../textes/depart';
  import { WIFI } from '../../textes/wifi';

  let { reprendre }: { reprendre: () => void } = $props();

  const carte = $derived(imports.source === 'carte');
  const parWifi = $derived(imports.source === 'wifi');
  const vu = $derived(imports.vu);
  const n = $derived(imports.fichiers.length);
  const titre = $derived(
    parWifi ? WIFI.titre : carte ? (vu === null ? T.pasDeCarte : T.carteDe) : (vu?.nom ?? T.dossier),
  );
  const { ecoute, adresses, arrive } = $derived(imports.wifi);
  const allume = $derived(ecoute === 'oui' || ecoute === 'refuse');
  const etat = $derived.by(() => {
    if (ecoute === 'oui') return adresses.length === 0 ? WIFI.etat.sansReseau : WIFI.etat.oui(adresses);
    return WIFI.etat[ecoute];
  });

  /** Ce que montre une ligne : le nom du projet vient du projet, celui du fichier en attendant. */
  function ligne(f: FichierSds): { nom: string; tempo: string; ton: string; scenes: string; echec: boolean } {
    const l = imports.lireUn(f);
    if (l.etat !== 'lu') {
      const ton = l.etat === 'lecture' ? T.enLecture : T.illisible;
      return { nom: f.nom, tempo: '', ton, scenes: '', echec: l.etat === 'echec' };
    }
    const p = l.projet;
    const scenes = String(valeurDe(p, auMorceau('morceau.nb_scenes')));
    return { nom: p.nom || f.nom, tempo: tempo(p), ton: tonalite(p), scenes, echec: false };
  }

  // La ligne regardée reste en vue quand on y va aux flèches.
  let liste: HTMLElement | undefined = $state();
  $effect(() => {
    liste?.children[imports.choisi]?.scrollIntoView({ block: 'nearest' });
  });
</script>

<section aria-label={titre}>
  <header>
    <span class="case"><Icone nom={parWifi ? 'wifi' : 'carte'} taille={20} epaisseur={1.7} /></span>
    <span class="textes">
      <span class="titre">{titre}</span>
      {#if parWifi}<span class="chemin" title={etat}>{etat}</span>
      {:else if carte && vu !== null}<span class="chemin">{T.chemin}</span>{/if}
    </span>
    {#if parWifi}
      <Bouton hauteur={30} corps={12} onclick={() => void imports.ecouterLeWifi(!allume)}>
        {allume ? WIFI.eteindre : WIFI.allumer}
      </Bouton>
    {:else if !carte}
      <Bouton icone="dossier" hauteur={30} corps={12} onclick={() => void imports.choisirDossier()}>
        {T.autreDossier}
      </Bouton>
    {/if}
    {#if vu !== null && !(parWifi && n === 0)}<Puce teinte="cyan" hauteur={24} corps={12}>{T.projets(n)}</Puce>{/if}
  </header>

  {#if parWifi && arrive !== null}
    {const pourCent = $derived(Math.round(arrive.part * 100))}
    {const quoi = $derived(WIFI.arrive(arrive.morceau, arrive.console))}
    <div class="arrive" role="progressbar" aria-label={quoi} aria-valuenow={pourCent}>
      <span class="nom">{quoi}</span><span class="chiffre">{pourCent} %</span>
      <span class="barre"><span style:width="{pourCent}%"></span></span>
    </div>
  {/if}

  {#if n > 0}
    <div class="colonnes" aria-hidden="true">
      <span>{T.colonnes.nom}</span>
      <span>{T.colonnes.tempo}</span>
      <span>{T.colonnes.ton}</span>
      <span class="droite">{T.colonnes.scenes}</span>
      <span class="droite">{T.colonnes.date}</span>
    </div>
    <div class="liste" role="listbox" aria-label={T.liste} bind:this={liste}>
      {#each imports.fichiers as f, i (cleDe(f))}
        {const l = $derived(ligne(f))}
        <button
          type="button"
          role="option"
          data-ligne
          aria-selected={i === imports.choisi}
          class={{ choisie: i === imports.choisi, echec: l.echec }}
          onclick={() => imports.choisir(i)}
          onfocus={() => imports.choisir(i)}
          ondblclick={() => {
            imports.choisir(i);
            reprendre();
          }}
        >
          <span class="nom">{l.nom}</span>
          <span class="chiffre">{l.tempo}</span>
          <span class="chiffre">{l.ton}</span>
          <span class="chiffre droite">{l.scenes}</span>
          <span class="date droite">{jour(f.modifie)}</span>
        </button>
      {/each}
    </div>
  {:else if !parWifi}
    <p>
      {#if vu !== null}{T.aucun}{:else if carte}{imports.cartes === null
          ? T.enLecture
          : T.branche}{:else}{T.choisisUnDossier}{/if}
    </p>
    {#if vu === null && imports.cartes !== null}
      <span class="chercher">
        <Bouton icone="dossier" onclick={() => void imports.choisirDossier()}>{T.autreDossier}</Bouton>
      </span>
    {/if}
  {/if}
  {#if parWifi}
    <p class="guide">
      <strong>{WIFI.commentFaire}</strong>
      <span>{WIFI.memeReseau}</span>
      {#if ecoute === 'refuse'}<span class="alerte">{WIFI.autoriser}</span>{/if}
    </p>
  {/if}
</section>

<style>
  section {
    flex: 0 1 640px;
    min-width: 0;
    min-height: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    padding: 18px 16px 8px;
    border-radius: 14px;
    background: var(--facade);
    white-space: nowrap;
  }
  header {
    height: 40px;
    flex: none;
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 14px;
  }
  .case {
    width: 40px;
    height: 40px;
    flex: none;
    border-radius: 11px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--releve);
    color: var(--cyan);
  }
  .textes {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
    overflow: hidden;
  }
  .titre {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 16px;
    font-weight: 700;
    color: var(--blanc);
  }
  .chemin {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .colonnes,
  button {
    display: grid;
    grid-template-columns: 34% 16% 22% 12% 16%;
    align-items: center;
    box-sizing: border-box;
  }
  /* Des colonnes d'un tableau : leur part de toute la largeur, et 12 de marge dans chacune. */
  .colonnes span,
  button span {
    min-width: 0;
    padding: 0 12px;
  }
  .colonnes {
    flex: none;
    padding-bottom: 9px;
    border-bottom: 1px solid var(--filet);
    font-size: 11px;
    font-weight: 600;
    color: var(--legende);
  }
  .liste {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    scrollbar-width: none;
  }
  button {
    width: 100%;
    height: 47px;
    border-bottom: 1px solid var(--filet);
    text-align: left;
  }
  button:hover {
    background: var(--panneau);
  }
  button.choisie {
    background: color-mix(in srgb, var(--rose) 20%, var(--facade));
  }
  button span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .nom {
    font-size: 14px;
    font-weight: 680;
    color: var(--blanc);
  }
  .chiffre {
    font-size: 13px;
    font-weight: 500;
    color: var(--second);
  }
  .date {
    font-size: 13px;
    font-weight: 500;
    color: var(--legende);
  }
  .echec .nom {
    color: var(--legende);
  }
  .droite {
    text-align: right;
  }
  p {
    margin: 0;
    padding: 24px 8px 12px;
    white-space: normal;
    font-size: 13px;
    font-weight: 500;
    color: var(--legende);
  }
  .chercher {
    display: flex;
    padding: 0 8px;
  }
  .arrive {
    flex: none;
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 10px 12px;
    margin-bottom: 14px;
    padding: 12px;
    border-radius: 10px;
    background: var(--panneau);
  }
  .arrive .nom {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .barre {
    grid-column: 1 / -1;
    height: 4px;
    border-radius: 2px;
    background: var(--releve);
  }
  .barre span {
    display: block;
    height: 100%;
    border-radius: 2px;
    background: var(--rose);
  }
  .guide {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 14px 12px;
    line-height: 1.45;
  }
  .guide strong {
    font-weight: 600;
    color: var(--second);
  }
  .alerte {
    color: var(--rose);
  }
  /* Une petite fenêtre : la liste cède de la place à ce qui arrive. */
  @media (max-width: 1300px) {
    section {
      flex-basis: 540px;
    }
  }
</style>

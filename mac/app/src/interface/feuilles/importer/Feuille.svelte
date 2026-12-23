<script lang="ts">
  // Reprendre un morceau de la DS (importer() de outils/maquettes_grille.py, grille/Importer) : la carte R4 ou un
  // dossier à gauche, le projet regardé et ce qui en arrive à droite. Rien n'est écrit sur la carte.
  //
  // Ce qui lit et ce qui écoute est l'état de l'ancien écran Importer (etat/import.svelte.ts), ses sons poussés
  // aussi (sons.svelte.ts) ; ses coches ne servent pas ici : on reprend celui qu'on regarde. Les écrans de la DS
  // (Apercu.svelte, S89) sont venus après la planche, qui ne les montre pas.
  import { onDestroy } from 'svelte';

  import { Bouton, Icone, Segments } from '../../composants/grille';
  import { POUSSES, sonsDeLImport } from './sons.svelte';
  import { pousser } from './pousses';
  import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
  import { atelier } from '../../etat/atelier.svelte';
  import { imports } from '../../etat/import.svelte';
  import { lieux } from '../../etat/lieux.svelte';
  import { REPRENDRE as T } from '../../textes/depart';
  import Arrivees from './Arrivees.svelte';
  import { toutEntendre } from './arrivees';
  import Projets from './Projets.svelte';

  let racine: HTMLElement | undefined = $state();

  // La première fois, macOS peut demander l'accès au volume.
  $effect(() => void imports.regarderLesCartes());
  onDestroy(() => atelier.finirEcoute());

  /** Ouvert depuis le départ, on y revient. */
  function fermer(): void {
    if (lieux.feuille?.pour === 'depart') lieux.ouvrir('depart');
    else lieux.fermer();
  }

  /** Un à la fois : un second clic pendant qu'on lit les sons ne fait rien. */
  let enCours = false;
  async function reprendre(): Promise<void> {
    const l = imports.lecture;
    if (enCours || l.etat !== 'lu') return;
    enCours = true;
    try {
      // Recopié de ecrans/importer/sons.svelte.ts, qui n'a pas de place pour le morceau entier.
      let p = l.projet;
      if (sonsDeLImport.choix === POUSSES) p = await pousser(p, sonotheque.index, (id) => sonotheque.fichier(id));
      if (await atelier.ouvrirImporte(toutEntendre(p))) lieux.aller('composer');
    } finally {
      enCours = false;
    }
  }

  // Avant la fenêtre (en capture) : ici Échap, les flèches, Entrée et Espace sont à la feuille. La barre et ses
  // menus gardent les leurs.
  function touche(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const d = e.target;
    if (d !== document.body && !(d instanceof Node && racine?.parentElement?.contains(d))) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      fermer();
      return;
    }
    const el = d instanceof Element ? d : null;
    // Un choix (la source, les sons) garde ses flèches ; un bouton, hors des lignes, garde Entrée et Espace.
    const bouton = el?.closest('button');
    if (el?.closest('[role=radiogroup]') || (bouton && !bouton.hasAttribute('data-ligne'))) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = imports.fichiers.length;
      if (n > 0) imports.choisir(Math.min(Math.max(imports.choisi + (e.key === 'ArrowDown' ? 1 : -1), 0), n - 1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (e.repeat) return;
      if (e.key === 'Enter') void reprendre();
      else imports.basculerEcoute();
    }
  }
</script>

<svelte:window onkeydowncapture={touche} />

<div class="importer" role="dialog" aria-label={T.titre} bind:this={racine}>
  <header>
    <h1>{T.titre}</h1>
    <Segments
      noms={[T.carte, T.dossier]}
      choisi={imports.source === 'carte' ? 0 : 1}
      choisir={(i) => void imports.choisirSource(i === 0 ? 'carte' : 'dossier')}
      etiquette={T.source}
      hauteur={34}
      corps={13}
      neutre
    />
    <span class="intacte">
      <Icone nom="cadenas" taille={13} />{imports.source === 'carte' ? T.intacte : T.dossierIntact}
    </span>
    <Bouton hauteur={34} onclick={fermer}>{T.fermer}</Bouton>
  </header>
  <div class="corps">
    <Projets reprendre={() => void reprendre()} />
    <Arrivees reprendre={() => void reprendre()} />
  </div>
</div>

<style>
  .importer {
    width: 100%;
    height: 100%;
    min-width: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 14px 16px 16px;
    background: var(--ecran);
  }
  header {
    height: 40px;
    flex: none;
    display: flex;
    align-items: center;
    gap: 18px;
    white-space: nowrap;
  }
  h1 {
    margin: 0;
    font-size: 22px;
    font-weight: 740;
    letter-spacing: -0.01em;
    color: var(--blanc);
  }
  .intacte {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .corps {
    flex: 1;
    min-height: 0;
    display: flex;
    gap: 12px;
  }
</style>

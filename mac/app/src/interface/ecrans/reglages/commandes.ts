// Ce que le menu de macOS demande à la fenêtre, et la fenêtre des réglages qu'il ouvre. Les raccourcis
// tapés dans la page sont pris par le cadre (preventDefault), qui empêche alors le menu de les refaire.
import { mount, unmount } from 'svelte';

import type { Pont } from '../../../pont/api';
import { atelier } from '../../etat/atelier.svelte';
import { lieux } from '../../etat/lieux.svelte';
import { magasin } from '../../etat/magasin.svelte';
import type { CommandeMenu } from '../../textes/menus';
import Ecran from './Ecran.svelte';
import { vue, type OngletReglages } from './ouvert.svelte';
import { sortie } from './sortie.svelte';

let ouverte: ReturnType<typeof mount> | null = null;

export function ouvrirReglages(onglet: OngletReglages): void {
  vue.onglet = onglet;
  if (ouverte !== null) return;
  sortie.montree = true;
  magasin.envoyer({ type: 'sorties_lire' });
  ouverte = mount(Ecran, { target: document.body, props: { fermer: fermerReglages } });
}
export function fermerReglages(): void {
  const f = ouverte;
  ouverte = null;
  sortie.montree = false;
  if (f !== null) void unmount(f);
}

/** Dans un champ de texte, ⌘Z défait la frappe, pas le projet. */
function dansUnChamp(commande: 'undo' | 'redo'): boolean {
  if (!(document.activeElement?.matches('input, textarea') ?? false)) return false;
  // Déprécié, mais seul moyen de parler à l'historique du champ.
  document.execCommand(commande);
  return true;
}

export function executer(commande: CommandeMenu): void {
  if (commande === 'interface') {
    fermerReglages();
    return lieux.choisirInterface(lieux.interface === 'nouvelle' ? 'ancienne' : 'nouvelle');
  }
  // La nouvelle fenêtre fait à sa façon ce qui touche à ce qu'elle montre (les réglages, importer, exporter) ; le reste
  // est commun.
  if (lieux.interface === 'nouvelle' && lieux.commande?.(commande) === true) return;
  if (commande === 'reglages') return ouvrirReglages('son');
  if (commande === 'apropos') return ouvrirReglages('apropos');
  fermerReglages();
  switch (commande) {
    case 'nouveau':
      return void atelier.nouveau();
    case 'ouvrir':
      return void atelier.ouvrir();
    case 'enregistrer':
      return void atelier.enregistrer();
    case 'enregistrer-sous':
      return void atelier.enregistrerSous();
    case 'importer':
      return atelier.aller('importer');
    case 'exporter':
      if (magasin.pret) void atelier.exporter();
      return;
    case 'annuler':
      if (!dansUnChamp('undo')) atelier.annuler();
      return;
    case 'refaire':
      if (!dansUnChamp('redo')) atelier.refaire();
      return;
    case 'lire':
      return atelier.basculerLecture();
    case 'mixage':
      return atelier.aller('mixage');
    // Ceux de la nouvelle fenêtre : le menu de l'ancienne ne les a pas.
    case 'composer':
    case 'jouer':
    case 'sculpter':
    case 'mixer':
    case 'mode':
    case 'controleurs':
      return;
    default:
      atelier.onglet = commande;
      return atelier.aller('piste');
  }
}

export function brancherReglages(pont: Pont | undefined): void {
  sortie.brancher();
  pont?.menu?.suivre(executer);
}

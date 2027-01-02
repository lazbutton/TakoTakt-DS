// Ce que le menu de macOS demande à la fenêtre. Les raccourcis tapés dans la page sont pris par elle
// (preventDefault, Fenetre.svelte), ce qui empêche alors le menu de les refaire.
import type { Pont } from '../../pont/api';
import { quelle } from '../bureau/quelle.svelte';
import { atelier } from '../etat/atelier.svelte';
import { brasEntree } from '../etat/bras-entree.svelte';
import { entree } from '../etat/entree.svelte';
import { lieux } from '../etat/lieux.svelte';
import { modes } from '../etat/modes.svelte';
import { mini } from '../pupitre/mini.svelte';
import { GROSSISSEMENT, type CommandeMenu } from '../textes/menus';
import { ouvrirLeDepart } from '../feuilles/depart/ouvrir';
import { sortie } from '../feuilles/reglages/sortie.svelte';

/** Dans un champ de texte, ⌘Z défait la frappe, pas le projet. */
function dansUnChamp(commande: 'undo' | 'redo'): boolean {
  if (!(document.activeElement?.matches('input, textarea') ?? false)) return false;
  // Déprécié, mais seul moyen de parler à l'historique du champ.
  document.execCommand(commande);
  return true;
}

export function executer(commande: CommandeMenu): void {
  // La fenêtre fait à sa façon ce qui touche à ce qu'elle montre (les lieux, les réglages, importer, exporter) ; le
  // reste se fait ici.
  if (lieux.commande?.(commande) === true) return;
  switch (commande) {
    case 'nouveau':
      return void ouvrirLeDepart();
    case 'ouvrir':
      return void atelier.ouvrir();
    case 'enregistrer':
      return void atelier.enregistrer();
    case 'enregistrer-sous':
      return void atelier.enregistrerSous();
    case 'annuler':
      if (!dansUnChamp('undo')) atelier.annuler();
      return;
    case 'refaire':
      if (!dansUnChamp('redo')) atelier.refaire();
      return;
    case 'lire':
      return atelier.basculerLecture();
    // Le tour vit dans la nouvelle fenêtre : d'ici, il y passe.
    case 'tour':
      return void import('../bureau/tour/etat.svelte').then((m) => m.tour.commencer());
    case 'expert':
      return modes.basculerExpert();
    case 'mini':
      return mini.basculer();
    case 'etabli':
      return void import('../etabli/poser').then((m) => m.basculerLEtabli());
    case 'fenetre-neuve':
      return quelle.montrer('neuve');
    case 'fenetre-classique':
      return quelle.montrer('classique');
    // Fait par l'app (principal/fenetre.ts) : ils n'arrivent ici que refusés.
    case 'grossir':
      return atelier.annoncer(GROSSISSEMENT.auPlus);
    case 'reduire':
      return atelier.annoncer(GROSSISSEMENT.auMoins);
  }
}

export function brancherReglages(pont: Pont | undefined): void {
  sortie.brancher();
  entree.brancher();
  brasEntree.suivre();
  pont?.menu?.suivre(executer);
}

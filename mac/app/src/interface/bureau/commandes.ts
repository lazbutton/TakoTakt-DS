// Ce que le menu de macOS demande à cette fenêtre. Rend faux : à l'app de le faire (../modes/commandes.ts).
// Rien n'ouvre plus une feuille de la fenêtre d'avant (S660).
import { atelier } from '../etat/atelier.svelte';
import { annulation } from '../etabli/defaire';
import { compose } from './compose/etat.svelte';
import { bureau, type NomDeLieu } from './etat.svelte';
import { ouvrirLExport } from './feuilles/export/etat.svelte';
import { reprise } from './feuilles/importer/etat.svelte';
import { reglages } from './feuilles/reglages/etat.svelte';
import { montrerLesMorceaux } from './feuilles/songs/etat.svelte';
import { son } from './sound/etat.svelte';
import { tour } from './tour/etat.svelte';
import { LIEUX_CLASSIQUES_DU_MENU, LIEUX_DU_MENU, type LieuxDuMenu } from '../textes/menus';

const lieuDe = (commande: string): NomDeLieu | undefined => {
  const la: LieuxDuMenu = bureau.classique ? LIEUX_CLASSIQUES_DU_MENU : LIEUX_DU_MENU;
  const nom = Object.entries(la).find(([c]) => c === commande)?.[1].lieu;
  return bureau.lieux.find((l) => l === nom);
};
/** Celles de la fenêtre d'avant, qui n'ont rien à faire ici. */
const AILLEURS = new Set(['accords', 'dupliquer', 'expert']);

/** L'ancienne page, ou COMPOSE, là où l'on en était : le son ouvert y reste ouvert. MIX et LIVE sont les mêmes. */
function changerDePage(): void {
  const { lieu, classique } = bureau;
  const leSon = son.visible;
  bureau.aller(classique ? 'compose' : 'compo');
  if (leSon) son.ouvrir();
  else if (!classique) compose.etage = 'notes';
  if (lieu === 'mix' || lieu === 'live') bureau.aller(lieu);
}

export function commander(commande: string): boolean {
  const lieu = lieuDe(commande);
  if (lieu !== undefined) {
    bureau.aller(lieu);
    return true;
  }
  // Dans un champ, ⌘Z défait la frappe : l'app le sait.
  const dansUnChamp = (): boolean => document.activeElement?.matches('input, textarea') ?? false;
  switch (commande) {
    case 'annuler':
    case 'refaire':
      if (dansUnChamp()) return false;
      if (commande === 'annuler') annulation.defaire();
      else annulation.refaire();
      return true;
    case 'point-poser':
      atelier.poserLePoint();
      return true;
    case 'point-revenir':
      atelier.revenirAuPoint();
      return true;
    case 'nouveau':
    case 'ouvrir':
      montrerLesMorceaux(commande === 'nouveau');
      return true;
    case 'importer':
      reprise.montrer();
      return true;
    case 'sculpter':
      // Son raccourci d'avant n'existe plus dans COMPOSE ; demandé autrement, tout le son s'ouvre à la place des notes.
      son.ouvrir();
      return true;
    case 'page-classique':
      changerDePage();
      return true;
    case 'tour':
      void tour.commencer();
      return true;
    case 'exporter':
      ouvrirLExport();
      return true;
    case 'reglages':
      reglages.montrer('son');
      return true;
    case 'ipad':
      reglages.montrer('ecrans');
      return true;
    case 'apropos':
      reglages.montrer('apropos');
      return true;
    case 'controleurs':
      reglages.montrer('horloge');
      return true;
    default:
      return AILLEURS.has(commande);
  }
}

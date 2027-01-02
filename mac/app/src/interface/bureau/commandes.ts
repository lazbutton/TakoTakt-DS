// Ce que le menu de macOS demande à cette fenêtre. Rend faux : à l'app de le faire (../modes/commandes.ts).
// Rien n'ouvre plus une feuille de la fenêtre d'avant (S660).
import { atelier } from '../etat/atelier.svelte';
import { annulation } from '../etabli/defaire';
import { bureau, type NomDeLieu } from './etat.svelte';
import { ouvrirLExport } from './feuilles/export/etat.svelte';
import { reprise } from './feuilles/importer/etat.svelte';
import { reglages } from './feuilles/reglages/etat.svelte';
import { montrerLesMorceaux } from './feuilles/songs/etat.svelte';
import { tour } from './tour/etat.svelte';

const LIEU: Readonly<Record<string, NomDeLieu>> = { composer: 'compo', sculpter: 'sound', mixer: 'mix', jouer: 'live' };
/** Celles de la fenêtre d'avant, qui n'ont rien à faire ici. */
const AILLEURS = new Set(['accords', 'dupliquer', 'expert']);

export function commander(commande: string): boolean {
  const lieu = Object.hasOwn(LIEU, commande) ? LIEU[commande] : undefined;
  if (lieu !== undefined) {
    bureau.aller(lieu);
    return true;
  }
  // Dans un champ, ⌘Z défait la frappe : l'app le sait.
  const dansUnChamp = document.activeElement?.matches('input, textarea') ?? false;
  switch (commande) {
    case 'annuler':
    case 'refaire':
      if (dansUnChamp) return false;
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

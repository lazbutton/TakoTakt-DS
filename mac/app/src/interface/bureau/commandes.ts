// Ce que le menu de macOS demande à cette fenêtre. Rend faux : à l'app de le faire (../modes/commandes.ts).
//
// Ce que la nouvelle fenêtre n'a pas encore s'ouvre tel quel, dans sa feuille d'avant (Feuilles.svelte) : l'import de la DS, les réglages,
// moins leur page des claviers, qui nomme les machines : « Controllers » ouvre celle d'ici (feuilles/midi/).
import { annulation } from '../etabli/defaire';
import { lieux } from '../etat/lieux.svelte';
import { importer } from '../modes/actions';
import { bureau, type NomDeLieu } from './etat.svelte';
import { ouvrirLExport } from './feuilles/export/etat.svelte';
import { montrerLesMorceaux } from './feuilles/songs/etat.svelte';

const LIEU: Readonly<Record<string, NomDeLieu>> = { composer: 'compo', sculpter: 'sound', mixer: 'mix', jouer: 'live' };
/** Celles de la fenêtre d'avant, qui n'ont rien à faire ici. */
const AILLEURS = new Set(['accords', 'dupliquer', 'expert']);

export function commander(commande: string): boolean {
  const lieu = Object.hasOwn(LIEU, commande) ? LIEU[commande] : undefined;
  if (lieu !== undefined) {
    lieux.fermer();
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
    case 'nouveau':
    case 'ouvrir':
      lieux.fermer();
      montrerLesMorceaux(commande === 'nouveau');
      return true;
    case 'importer':
      importer();
      return true;
    case 'exporter':
      lieux.fermer();
      ouvrirLExport();
      return true;
    case 'reglages':
      lieux.ouvrirPardessus('reglages', { page: 'son', sansClaviers: true });
      return true;
    case 'ipad':
      lieux.ouvrirPardessus('reglages', { page: 'ipad', sansClaviers: true });
      return true;
    case 'apropos':
      lieux.ouvrirPardessus('reglages', { page: 'apropos', sansClaviers: true });
      return true;
    case 'controleurs':
      lieux.fermer();
      if (bureau.feuille !== 'midi') bureau.ouvrir('midi');
      return true;
    default:
      return AILLEURS.has(commande);
  }
}

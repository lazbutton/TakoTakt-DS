// TakoTakt Atelier : un fichier donné par macOS (un double-clic dans le Finder, un fichier glissé sur l'icône). Sans
// Electron : principal.ts écoute « open-file », canaux.ts répond à la page.
//
// N'importe quel programme peut envoyer un chemin ainsi (« open -a ») : il n'est pas à croire. Il reste ici. La page
// apprend seulement qu'un fichier attend ; elle le prend (« prendre » : elle n'en sait que la sorte, de quoi demander
// d'abord s'il faut enregistrer le projet ouvert), puis le fait lire (« juger »). Ni l'un ni l'autre n'a d'argument.
//
// Une seule place : un projet s'ouvre à la fois, donc le dernier venu remplace celui qui attendait. Un fichier d'une
// autre sorte ne chasse pas celui qui peut s'ouvrir. Rien n'est lu avant que la page ne le demande.
import { realpath } from 'node:fs/promises';
import { basename, dirname, extname } from 'node:path';

import { TAILLE_MAX } from '../modele/lire';
import type { DossierSds, Resultat, SorteRecue } from '../pont/api';
import { SDS_MAX } from './ds';
import { echec, lire, nomDe, raisonDe } from './fichiers';

/** Ce que dit l'extension ; LaunchServices n'oblige personne à la respecter. */
export function sorteDe(chemin: string): SorteRecue {
  switch (extname(chemin).toLowerCase()) {
    case '.atelier':
      return 'atelier';
    case '.sds':
      return 'sds';
    default:
      return 'autre';
  }
}

/** Le début du fichier est celui de sa sorte : « SYDS » (source/coeur/projet.h), ou l'accolade d'un JSON. */
function commenceBien(sorte: 'atelier' | 'sds', octets: Uint8Array): boolean {
  if (sorte === 'sds') return new TextDecoder('latin1').decode(octets.subarray(0, 4)) === 'SYDS';
  return /^\uFEFF?\s*\{/.test(new TextDecoder().decode(octets.subarray(0, 256)));
}

export type Juge = { sorte: 'atelier'; chemin: string } | { sorte: 'sds'; chemin: string; dossier: DossierSds };

/** Ce fichier est-il ce que dit son nom ? « chemin » : le vrai, si un lien y menait. */
export async function juger(donne: string): Promise<Resultat<Juge>> {
  let chemin;
  try {
    // Un lien « x.atelier » vers autre chose : c'est le nom de ce qu'il désigne qui compte.
    chemin = await realpath(donne);
  } catch (e) {
    return echec(raisonDe(e, 'lecture'), e);
  }
  const sorte = sorteDe(chemin);
  if (sorte === 'autre' || sorte !== sorteDe(donne)) return echec('refuse', `${chemin}: neither a .atelier nor a .sds`);
  const lu = await lire(chemin, sorte === 'sds' ? SDS_MAX : TAILLE_MAX, { lien: false });
  if (!lu.ok) return lu;
  if (!commenceBien(sorte, lu.octets)) {
    return echec(sorte === 'sds' ? 'illisible' : 'lecture', `${chemin}: not the content of a .${sorte}`);
  }
  if (sorte === 'atelier') return { ok: true, sorte, chemin };
  // Lui seul, pas ses voisins : l'utilisateur n'a désigné que lui.
  const fichier = { chemin, nom: nomDe(chemin), taille: lu.octets.length, modifie: lu.modifie };
  return { ok: true, sorte, chemin, dossier: { nom: basename(chemin), chemin: dirname(chemin), fichiers: [fichier] } };
}

export class Recus {
  private attend: string | null = null;
  private pris: string | null = null;

  /** « prevenir » : dit à la page qu'un fichier attend. Pas encore là, elle le demandera en arrivant. */
  constructor(private readonly prevenir: () => void) {}

  recevoir(chemin: string): void {
    if (this.attend === null || sorteDe(chemin) !== 'autre' || sorteDe(this.attend) === 'autre') this.attend = chemin;
    this.prevenir();
  }

  /** Le redit, si un fichier attend toujours : on ne pouvait pas le prendre plus tôt. */
  rappeler(): void {
    if (this.attend !== null) this.prevenir();
  }

  /** La page prend celui qui attend. Si elle ne le fait pas lire ensuite, il est oublié. */
  prendre(): SorteRecue | null {
    this.pris = this.attend;
    this.attend = null;
    return this.pris === null ? null : sorteDe(this.pris);
  }

  /** Juge celui que la page a pris, une fois. */
  async juger(): Promise<Resultat<Juge>> {
    const chemin = this.pris;
    this.pris = null;
    return chemin === null ? echec('refuse', 'no file received') : juger(chemin);
  }
}

// Ce que montre le panneau de droite de COMPO : le son du bras, l'accord qu'on règle, le motif du bras, ou le morceau. Un
// seul à la fois. Choisir un autre bras ramène à son son. Rien n'en est gardé avec le morceau.
import { atelier } from '../../etat/atelier.svelte';
import { bureau } from '../etat.svelte';
import { idee } from './idee.svelte';

export type NomDeCote = 'son' | 'accord' | 'motif' | 'morceau';

class Cote {
  private x = $state.raw<{ readonly nom: NomDeCote; readonly piste: number }>({ nom: 'son', piste: -1 });

  /** Le nom du panneau, celui de son dossier (../panneaux/). */
  get nom(): NomDeCote {
    return this.x.piste === atelier.piste ? this.x.nom : 'son';
  }
  /** Le montre. « croix » : le réglage qu'on y trouve choisi. */
  montrer(nom: NomDeCote, croix: string | null = null): void {
    bureau.croix = croix;
    this.x = { nom, piste: atelier.piste };
  }
  /** Le montre ; il y est déjà : le son revient. */
  basculer(nom: NomDeCote, croix: string | null = null): void {
    if (this.nom === nom) this.montrer('son');
    else this.montrer(nom, croix);
  }
}
export const cote = new Cote();

/** Échap, pour les quatre panneaux : l'idée d'abord, puis le cadre (la fenêtre s'en charge), puis le son revient. */
export function touche(e: KeyboardEvent): boolean {
  if (e.key !== 'Escape' || e.metaKey || bureau.saisie !== null || bureau.feuille !== null) return false;
  if (idee.tient) {
    idee.revenir();
    return true;
  }
  if (bureau.croix !== null || cote.nom === 'son') return false;
  cote.montrer('son');
  return true;
}

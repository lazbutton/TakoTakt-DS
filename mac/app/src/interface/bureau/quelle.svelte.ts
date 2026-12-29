// Laquelle des deux fenêtres l'app montre : la nouvelle (ce dossier) ou celle d'avant (../modes/). Un réglage de l'app
// (localStorage), jamais du morceau ; au menu View, « New window » et « Classic window ». Tant qu'on n'a rien choisi,
// l'app s'ouvre sur la nouvelle (`menu.dOffice` du pont) ; un essai, sur celle d'avant.
//
// Passer de l'une à l'autre ne touche ni au morceau, ni au moteur : c'est le même atelier. Seul ce qu'une main tenait se
// lâche.
import { atelier } from '../etat/atelier.svelte';

export type QuelleFenetre = 'neuve' | 'classique';
/** Pas « atelier.fenetre » : ce qu'y gardait la première version, qui s'ouvrait sur celle d'avant, ne compte plus. */
export const CLE_FENETRE = 'atelier.fenetre.2';

function lue(): QuelleFenetre {
  // Un essai sans page importe ceci par les commandes du menu.
  if (typeof window === 'undefined') return 'classique';
  const dOffice = window.atelier.menu?.dOffice ?? 'classique';
  try {
    const choisie = localStorage.getItem(CLE_FENETRE);
    return choisie === 'neuve' || choisie === 'classique' ? choisie : dOffice;
  } catch {
    return dOffice;
  }
}

class Quelle {
  fenetre = $state<QuelleFenetre>(lue());

  montrer(fenetre: QuelleFenetre): void {
    if (fenetre === this.fenetre) return;
    atelier.jeu.toutLacher();
    atelier.finirEssai();
    this.fenetre = fenetre;
    try {
      localStorage.setItem(CLE_FENETRE, fenetre);
    } catch {
      // Un rangement plein : elle vaut pour cette fois.
    }
  }
}
export const quelle = new Quelle();

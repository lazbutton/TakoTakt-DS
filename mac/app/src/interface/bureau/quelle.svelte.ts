// Laquelle des deux fenêtres l'app montre : la nouvelle (ce dossier) ou celle d'avant (../modes/). Un réglage de l'app
// (localStorage), jamais du morceau ; au menu View, « New window » et « Classic window ». Celle d'avant s'ouvre d'office
// jusqu'à S661.
//
// Passer de l'une à l'autre ne touche ni au morceau, ni au moteur : c'est le même atelier. Seul ce qu'une main tenait se
// lâche.
import { atelier } from '../etat/atelier.svelte';

export type QuelleFenetre = 'neuve' | 'classique';
export const CLE_FENETRE = 'atelier.fenetre';

function lue(): QuelleFenetre {
  try {
    return localStorage.getItem(CLE_FENETRE) === 'neuve' ? 'neuve' : 'classique';
  } catch {
    return 'classique';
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

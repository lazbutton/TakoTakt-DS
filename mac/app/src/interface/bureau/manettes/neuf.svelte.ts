// Un bras de plus, demandé d'un contrôleur : la feuille ADD A TRACK s'ouvre, une molette passe d'un type à l'autre, un appui
// le prend. La feuille montre celui qui est choisi. Ouverte à la souris, elle n'en a aucun.
import type { Sorte } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { SORTES } from '../../../modele/manettes/compo';
import { sorteProposee } from '../../modes/zones/pistes/gestes';
import { COMPO_PISTES } from '../../textes/compo-pistes';
import { bureau } from '../etat.svelte';
import { ajouterUnBras } from '../gestes';

const FEUILLE = 'neuf';
const ORDRE = SORTES.map((s) => s.id);

class Neuf {
  private choisie = $state<Sorte | null>(null);

  /** Celui que montre la feuille ; null : elle est fermée, ou à la souris. */
  readonly nouvelle = $derived.by((): { readonly place: number; readonly sorte: Sorte } | null =>
    bureau.feuille === FEUILLE && this.choisie !== null
      ? { place: atelier.places.length + 1, sorte: this.choisie }
      : null,
  );
  demander(place: number | null): void {
    if (place === null) {
      if (this.nouvelle !== null) bureau.fermer();
      this.choisie = null;
      return;
    }
    const sorte = sorteProposee(atelier.projet, ORDRE);
    if (sorte === null) return atelier.annoncer(COMPO_PISTES.plusDePlace);
    this.choisie = sorte;
    if (bureau.feuille !== FEUILLE) bureau.ouvrir(FEUILLE);
  }
  montrer(sorte: Sorte): void {
    this.choisie = sorte;
  }
  creer(sorte: Sorte): void {
    this.choisie = null;
    void ajouterUnBras(sorte);
  }
  /** Prise à la souris. */
  lacher(): void {
    this.choisie = null;
  }
}
export const neuf = new Neuf();

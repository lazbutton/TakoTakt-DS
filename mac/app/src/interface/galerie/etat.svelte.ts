// L'état de la galerie : la valeur de chaque réglage montré, et le journal de ce que les composants ont
// demandé. Les essais (essais/app/galerie.test.ts) le lisent par window.galerie.
import { reglage, type IdReglage } from '../../gen/registre';
import type { MessageDuMoteur } from '../../pont/api';
import { compte } from '../composants';

export interface Changement {
  id: string;
  valeur: number;
  geste: number;
}

class Etat {
  valeurs: Partial<Record<IdReglage, number>> = $state({});
  readonly journal: Changement[] = [];

  lire(id: IdReglage): number {
    return this.valeurs[id] ?? reglage(id).defaut;
  }
  noter(id: string, valeur: number, geste = 0): void {
    this.journal.push({ id, valeur, geste });
  }
  readonly changer = (id: IdReglage, valeur: number, geste: number): void => {
    this.valeurs[id] = valeur;
    this.noter(id, valeur, geste);
  };
}

export const etat = new Etat();

declare global {
  interface Window {
    galerie: {
      etat: Etat;
      compte: typeof compte;
      /** Fait dire cela au faux moteur (EnVrai.svelte). */
      dire?: (lot: MessageDuMoteur[]) => void;
    };
  }
}
window.galerie = { etat, compte };

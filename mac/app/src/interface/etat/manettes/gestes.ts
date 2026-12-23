// Les gestes des contrôleurs, en gestes de l'app : un même numéro vaut une seule annulation. Les rôles
// (modele/manettes/) comptent les leurs sans horloge ; ici, une commande qui se repose commence un autre geste. Un pas
// qu'on tient garde le sien aussi longtemps que le doigt est posé.
import type { Action } from '../../../modele/manettes';
import { nouveauGeste } from '../../composants/gestes';

/** Une molette, un fader qui se repose ce temps-là (en ms) commence une autre annulation : comme etat/claviers. */
export const REPOS = 800;
/** Au-delà, les plus anciens s'oublient. */
const GARDES = 64;

export class Gestes {
  private readonly faits = new Map<number, { numero: number; quand: number }>();

  /** Le numéro de l'app pour ce geste des rôles. « tenu » : celui d'un doigt encore posé. */
  numero(role: number, tenu: boolean, quand: number): number {
    const deja = this.faits.get(role);
    const suite = deja !== undefined && (tenu || quand - deja.quand < REPOS);
    const numero = suite ? deja.numero : nouveauGeste();
    this.faits.delete(role);
    this.faits.set(role, { numero, quand });
    for (const [vieux] of this.faits) {
      if (this.faits.size <= GARDES) break;
      this.faits.delete(vieux);
    }
    return numero;
  }
}

/** Les actions d'un seul événement qui touchent plusieurs pas tenus : une touche jouée les change tous, et s'annule
 * d'un coup. Elles prennent le geste du dernier doigt posé. */
export function dUnSeulGeste(actions: readonly Action[]): readonly Action[] {
  const dernier = Math.max(...actions.map((a) => (surUnPasTenu(a) ? a.geste : -1)));
  return dernier < 0 ? actions : actions.map((a) => (surUnPasTenu(a) ? { ...a, geste: dernier } : a));
}
const surUnPasTenu = (a: Action): a is Extract<Action, { faire: 'poser_note' | 'verrouiller' }> =>
  a.faire === 'poser_note' || a.faire === 'verrouiller';

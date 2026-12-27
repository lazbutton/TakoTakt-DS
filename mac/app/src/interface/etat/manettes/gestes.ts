// Les gestes des contrôleurs, en gestes de l'app : un même numéro vaut une seule annulation. Les rôles
// (modele/manettes/) comptent les leurs sans horloge ; ici, une commande qui se repose commence un autre geste. Un pas
// qu'on tient garde le sien aussi longtemps que le doigt est posé.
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

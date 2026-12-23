// TakoTakt Atelier : la télémétrie du moteur, regroupée avant d'aller à la fenêtre. D'une image à
// l'autre, seuls comptent la dernière position, les derniers niveaux, ce que font les effets et les LFO en ce
// moment ; le reste passe en entier.
import type { MessageDuMoteur } from '../pont/api';

export function cleDeTelemetrie(m: MessageDuMoteur): string | null {
  switch (m.type) {
    case 'position':
    case 'deroule':
    case 'niveaux':
    case 'largeur':
    case 'voix':
    case 'charge':
    case 'spectres':
    case 'jouent':
    case 'baisses':
    case 'export_avance':
      return m.type;
    case 'controle_midi':
      return `bouton ${m.entree} ${m.canal} ${m.numero}`;
    case 'sondes':
    case 'modulations':
      return `${m.type} ${m.tranche}`;
    default:
      return null;
  }
}

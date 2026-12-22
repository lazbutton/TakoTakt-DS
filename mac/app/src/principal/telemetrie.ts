// TakoTakt Atelier : la télémétrie du moteur, regroupée avant d'aller à la fenêtre. D'une image à
// l'autre, seule la dernière position et les derniers niveaux comptent ; le reste passe en entier.
import type { MessageDuMoteur } from '../pont/api';

export function cleDeTelemetrie(m: MessageDuMoteur): string | null {
  switch (m.type) {
    case 'position':
    case 'niveaux':
    case 'voix':
    case 'charge':
    case 'spectres':
    case 'export_avance':
      return m.type;
    case 'controle_midi':
      return `bouton ${m.entree} ${m.canal} ${m.numero}`;
    case 'sondes':
      return `sondes ${m.tranche}`;
    default:
      return null;
  }
}

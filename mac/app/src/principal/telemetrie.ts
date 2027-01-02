// TakoTakt Atelier : la télémétrie du moteur, regroupée avant d'aller à la fenêtre. D'une image à
// l'autre, seuls comptent la dernière position, les derniers niveaux, ce que font les effets et les LFO en ce
// moment, et la liste des plugins, redite en entier à chaque paquet regardé ; le reste passe en entier.
import type { MessageDuMoteur } from '../pont/api';

export function cleDeTelemetrie(m: MessageDuMoteur): string | null {
  switch (m.type) {
    case 'position':
    case 'deroule':
    case 'niveaux':
    case 'niveaux_suite':
    case 'largeur':
    case 'voix':
    case 'voix_suite':
    case 'charge':
    case 'spectres':
    case 'spectres_suite':
    case 'jouent':
    case 'jouent_suite':
    case 'variations':
    case 'cases':
    case 'baisses':
    case 'baisses_suite':
    case 'export_avance':
    case 'plugins':
    case 'spectre_effets':
    case 'charge_bras':
      return m.type;
    case 'plugin_valeur':
    case 'plugin_tourne':
      return `${m.type} ${m.tranche} ${m.emplacement} ${m.bouton}`;
    case 'controle_midi':
      return `bouton ${m.entree} ${m.canal} ${m.numero}`;
    case 'sondes':
    case 'modulations':
    case 'niveaux_futs':
    case 'niveaux_etages':
    case 'enveloppes':
      return `${m.type} ${m.tranche}`;
    default:
      return null;
  }
}

/** Un pad ou une touche d'un contrôleur : on l'attend au doigt. Une molette ou un fader, qui parle deux cents fois par
 * seconde, reste dans les lots. L'onde d'un fût, elle, suit le réglage qu'on tire (S303). */
export function presse(m: MessageDuMoteur): boolean {
  if (m.type === 'fut_onde') return true;
  return m.type === 'surface_midi' && ((m.message[0] ?? 0) & 0xe0) === 0x80;
}

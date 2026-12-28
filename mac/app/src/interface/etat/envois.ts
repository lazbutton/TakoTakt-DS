// TakoTakt Atelier : ce qui se remplace quand l'interface envoie plus vite que le moteur n'a besoin.
// Un curseur qu'on tire change le même réglage des centaines de fois par seconde : seule la dernière
// valeur compte. Une note, un effet posé, un pas verrouillé ne se perdent jamais (pont/regroupeur.ts).
import type { MessageDeLInterface } from '../../pont/api';

/** Ce qu'on joue à la main n'attend pas son soixantième de seconde (S412) : le lot part à la fin de la tâche en cours,
 * avec ce qui attendait devant lui. Un accord joué d'un geste reste donc ensemble, et l'ordre est gardé. */
export function presseDEnvoi(m: MessageDeLInterface): boolean {
  return m.type === 'note' || m.type === 'frappe' || m.type === 'frappe_piste';
}

export function cleDEnvoi(m: MessageDeLInterface): string | null {
  switch (m.type) {
    case 'reglage':
      return `r ${m.tranche} ${m.rang} ${m.id}`;
    case 'molette':
      return `m ${m.tranche} ${m.quoi}`;
    case 'ecoute':
      return 'ecoute';
    case 'fut_onde_lire':
      return `onde ${m.cle}`;
    default:
      return null;
  }
}

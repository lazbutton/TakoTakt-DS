// TakoTakt Atelier : la permission d'écouter une entrée son, sur le Mac (Pont.micro). macOS la donne à l'app : le moteur, qu'elle
// lance, écoute sous son nom. Lancée depuis le dépôt (`make lancer`), c'est Electron ou le terminal qui la porte : elle ne se
// juge que dans l'app installée.
import { systemPreferences } from 'electron';

import type { PermissionMicro } from '../pont/api';
import { enEssai } from './mode';

export function permissionMicro(): PermissionMicro {
  // À l'essai, le moteur n'ouvre aucune entrée : la sienne est un câble. macOS n'a rien à demander à personne.
  if (enEssai()) return 'accordee';
  const p = systemPreferences.getMediaAccessStatus('microphone');
  if (p === 'granted') return 'accordee';
  return p === 'not-determined' ? 'a_demander' : 'refusee';
}

export async function demanderLeMicro(): Promise<PermissionMicro> {
  if (enEssai()) return 'accordee';
  return (await systemPreferences.askForMediaAccess('microphone')) ? 'accordee' : 'refusee';
}

// Les sons d'usine, dans l'app : Vite les prend de mac/sons à la compilation. L'index est dans le programme de la
// fenêtre ; chaque son est un morceau à part, lu quand on le demande. Rien ne se lit sur le disque en dehors de
// l'app (la session refuse tout ce qui n'est pas son dossier d'interface).
import indexBrut from '../../../../../sons/index.json?raw';

import { lireFichierSon, lireIndex, type FichierSon, type SonIndexe } from '../../../modele';

const FICHIERS = import.meta.glob<string>('../../../../../sons/*/*.json', { query: '?raw', import: 'default' });

export const INDEX: readonly SonIndexe[] = lireIndex(indexBrut);

export async function lireUsine(id: string): Promise<FichierSon> {
  const morceau = FICHIERS[`../../../../../sons/${id}.json`];
  if (morceau === undefined) throw new Error(`aucun son « ${id} » dans l’app`);
  return lireFichierSon(await morceau());
}

// Les touches de la banque ouverte, dans sa feuille et dans la bande de COMPOSE. Taper cherche ; les flèches passent d'un son
// à l'autre ; Entrée prend ; Échap efface ce qu'on cherche, puis rend le son d'avant.
import { atelier } from '../../etat/atelier.svelte';
import { bureau } from '../etat.svelte';
import type { Boite } from '../place';
import { banque } from './etat.svelte';
import { enregistreur } from './enregistrer.svelte';
import { voisinDeFichier } from './fichiers';
import { taper } from './liste';
import { voisin } from './sons';

const FLECHES: Readonly<Record<string, readonly [dc: number, dl: number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
/** Une touche qui écrit un signe : ouverte, la banque la prend, et ce qu'on joue en bas ne la joue pas. */
const ecrit = (touche: string): boolean => [...touche].length === 1 && touche !== ' ';

/** « noms » : où ils sont ; les flèches montent et descendent d'une rangée. Vrai : elle est prise. */
export function toucheDeLaBanque(e: KeyboardEvent, noms: Boite | null): boolean {
  // Un nom qu'on écrit a ses touches à lui.
  if (e.metaKey || e.ctrlKey || e.altKey || bureau.saisie !== null) return false;
  if (enregistreur.ouvert) return enregistreur.touche(e);
  if (e.key === 'Enter') {
    void banque.prendre();
    return true;
  }
  if (e.key === 'Escape') {
    if (!banque.effacerLaRecherche()) banque.revenir();
    return true;
  }
  // Sur un kit, les lettres sont les fûts : on les joue pour l'entendre. Dans ses fichiers, elles les cherchent.
  if (atelier.kit && !banque.desFichiers) return false;
  const f = FLECHES[e.key];
  // Dans la bande, une seule colonne : ← et → restent à la page, qui change de section.
  if (f !== undefined && noms !== null && !(banque.enBande && f[0] !== 0)) {
    (banque.desFichiers ? voisinDeFichier : voisin)(...f, noms);
    return true;
  }
  const s = taper(banque.recherche, e.key);
  if (s === null) return banque.enBande && ecrit(e.key);
  banque.ecrire(s);
  return true;
}

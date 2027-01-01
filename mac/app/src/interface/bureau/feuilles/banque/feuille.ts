// La banque de sons du bras choisi : le nom du son, à droite, l'ouvre. Taper cherche ; les flèches passent d'un son à
// l'autre ; Entrée prend ; Échap efface ce qu'on cherche, puis rend le son d'avant.
import { atelier } from '../../../etat/atelier.svelte';
import { enregistreur } from '../../banque/enregistrer.svelte';
import { BANQUE, banque } from '../../banque/etat.svelte';
import { lesFichiers, voisinDeFichier } from '../../banque/fichiers';
import { lesKits } from '../../banque/kits';
import { taper } from '../../banque/liste';
import { lesSons, voisin } from '../../banque/sons';
import { bureau } from '../../etat.svelte';
import type { Lieu } from '../../page';
import type { Boite } from '../../place';

const FLECHES: Readonly<Record<string, readonly [dc: number, dl: number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
/** Où sont les noms : les flèches montent et descendent d'une rangée. */
let noms: Boite | null = null;

export const feuille: Lieu = {
  besoins: () => ({ bras: true, droite: true, bas: 0 }),
  droite: () => (banque.desFichiers ? 'fichiers' : atelier.kit ? 'son' : BANQUE),
  zones(b) {
    if (banque.desFichiers) {
      const l = lesFichiers(b, atelier.kit);
      noms = l.find((z) => z.nom === 'banque, les fichiers') ?? null;
      return l;
    }
    if (atelier.kit) return lesKits(b);
    const l = lesSons(b);
    noms = l.at(-1) ?? null;
    return l;
  },
  touche(e) {
    // Un nom qu'on écrit a ses touches à lui.
    if (e.metaKey || e.ctrlKey || e.altKey || bureau.saisie !== null) return false;
    if (enregistreur.ouvert) return enregistreur.touche(e);
    if (e.key === 'Enter') {
      void banque.prendre();
      return true;
    }
    if (e.key === 'Escape') {
      if (banque.recherche === '') banque.revenir();
      else banque.ecrire('');
      return true;
    }
    // Sur un kit, les lettres sont les fûts : on les joue pour l'entendre. Dans ses fichiers, elles les cherchent.
    if (atelier.kit && !banque.desFichiers) return false;
    const f = FLECHES[e.key];
    if (f !== undefined && noms !== null) {
      (banque.desFichiers ? voisinDeFichier : voisin)(...f, noms);
      return true;
    }
    const s = taper(banque.recherche, e.key);
    if (s === null) return false;
    banque.ecrire(s);
    return true;
  },
};

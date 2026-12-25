// Où l'on a laissé le dernier morceau (S210) : la piste choisie, le mode, les pages ouvertes. Le projet les garde quand
// on l'enregistre ; entre deux enregistrements, l'app les note ici, avec le fichier dont elles parlent. Au lancement
// suivant, le morceau rouvert y revient (feuilles/depart/ouvrir.ts). Dans le localStorage de l'app, jamais au projet.
import type { Reglages } from '../../modele';
import { atelier } from './atelier.svelte';

const CLE = 'depart.laisse';

/** Note la place à chaque fois qu'elle change ; rend de quoi arrêter. Un morceau sans fichier ne se note pas. */
export function noterOuLOnEst(): () => void {
  return $effect.root(() => {
    $effect(() => {
      const chemin = atelier.fichier?.chemin;
      if (chemin === undefined) return;
      try {
        localStorage.setItem(CLE, JSON.stringify({ chemin, ecran: atelier.place }));
      } catch (e) {
        console.warn(`${CLE} : ${String(e)}`);
      }
    });
  });
}

const unObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Où l'on a laissé ce fichier, dans ce que l'app a noté ; rien : c'est d'un autre qu'elle parle, ou elle est abîmée.
 * Chaque écran revérifie ce qu'il y lit (garder.ts), comme dans un fichier. */
export function placeLaissee(chemin: string, note: string | null = localStorage.getItem(CLE)): Reglages {
  let v: unknown;
  try {
    v = JSON.parse(note ?? 'null');
  } catch {
    return {};
  }
  return unObjet(v) && v['chemin'] === chemin && unObjet(v['ecran']) ? (v['ecran'] as Reglages) : {};
}

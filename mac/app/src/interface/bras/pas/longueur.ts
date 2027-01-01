// LENGTH : ce que tient une note, dit d'un seul nombre et réglé par crans (modele/tenue.ts). Une seule case pour deux
// réglages : « pas.duree », des pas entiers, et « pas.part », ce qu'elle tient du dernier.
import {
  cranDe,
  CRANS,
  deLaTenue,
  direLaTenue,
  plusLoin,
  tenueDe,
  tenueDuCran,
  valeurDe,
  type Projet,
} from '../../../modele';
import { ensemble, montrer, regler, remettre, type Montre, type Plus } from '../sound/montre';

/** Le chemin d'un doigt pour tous les crans, en unités : deux et demie pour chacun. */
const COURSE = 180;
const BOUT = CRANS - 1;
/** Où est cette tenue sur la course, de 0 à 1. */
export const placeDeLaTenue = (t: number): number => cranDe(t) / BOUT;

export function laLongueur(p: Projet, tranche: number, rang: number, plus: Plus): Montre {
  const duree = { tranche, rang, id: 'pas.duree' } as const;
  const part = { tranche, rang, id: 'pas.part' } as const;
  const tenue = (q: Projet): number => tenueDe(q.pistes[tranche]?.pas[rang]?.reglages ?? {});
  const t = tenue(p);
  return {
    ...montrer(p, duree, plus),
    place: placeDeLaTenue(t),
    dit: direLaTenue(t),
    course: COURSE,
    ecrire(vers, depart) {
      if (vers === depart?.place) return remettre(p, depart.projet, [duree, part]);
      const de = tenue(depart?.projet ?? p);
      // Entre deux crans, le premier est celui d'à côté, dans le sens du doigt.
      const entre = tenueDuCran(cranDe(de)) !== de && Math.abs(vers * BOUT - cranDe(de)) < 1;
      const w = deLaTenue(entre ? plusLoin(de, vers > placeDeLaTenue(de) ? 1 : -1) : tenueDuCran(vers * BOUT));
      return ensemble([duree, part].flatMap((a) => (valeurDe(p, a) === w[a.id] ? [] : [regler(a, w[a.id])])));
    },
  };
}

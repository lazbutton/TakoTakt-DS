// La phrase que joue une piste : ses pas dans l'ordre où la boucle les lit, depuis la variation où elle commence
// (modele/variations.ts). Ce qui dessine un motif lit cette piste-là : son pas k est celui que joue le moteur au pas k de
// la boucle. Des fonctions pures, et la même piste rend toujours le même objet : une image ne recalcule rien.
import { NOMBRES } from '../../../gen/registre';
import {
  avecPiste,
  enTour,
  PAS_PAR_VARIATION,
  type Piste,
  type Projet,
  pasEcrit,
  PAS_PAR_MOITIE,
  tourDe,
} from '../../../modele';

const tournees = new WeakMap<Piste, Piste[]>();
const mesures = new WeakMap<Piste, Piste>();

/** Cette piste, lue depuis cette variation. */
export function enPhrase(piste: Piste, variation: number): Piste {
  if (variation === 0) return piste;
  let l = tournees.get(piste);
  if (l === undefined) tournees.set(piste, (l = []));
  return (l[variation] ??= {
    ...piste,
    pas: enTour(piste.pas, variation, tourDe(piste)),
    futs: piste.futs.map((f, i) => ({ ...f, frappes: enTour(f.frappes, variation, tourDe(piste, i)) })),
  });
}
/** Cette piste, comme si elle ne jouait que cette variation : une mesure, qui tourne. */
export function enMesure(piste: Piste, variation: number): Piste {
  const p = enPhrase(piste, variation);
  let m = mesures.get(p);
  if (m === undefined) {
    const motif = { ...p.motif, 'motif.longueur': PAS_PAR_VARIATION };
    const futs = p.futs.map((f) => ({ ...f, reglages: { ...f.reglages, 'fut_jeu.longueur': 0 } }));
    mesures.set(p, (m = { ...p, motif, futs }));
  }
  return m;
}
/** Le morceau, où cette piste est à la place de la sienne. Un projet à regarder, jamais à écrire. */
export const avecLaPiste = (p: Projet, tranche: number, piste: Piste): Projet => ({
  ...p,
  pistes: avecPiste(p.pistes, tranche, piste),
});

/** Le pas écrit (0 à 127, avec sa fraction) que lit une boucle de cette longueur au pas k. */
export function pasLu(variation: number, longueur: number, k: number): number {
  const rang = ((k % longueur) + longueur) % longueur;
  return pasEcrit(variation, rang, longueur > PAS_PAR_MOITIE ? NOMBRES.pas : PAS_PAR_MOITIE);
}

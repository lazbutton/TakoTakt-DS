// Ce que chaque piste pèse dans le morceau, tiré de ses pas : ses notes (partition.ts de l'écran Pas), leur
// vélocité, leur durée, et le volume de sa tranche. Une silhouette, pas une mesure du son : le moteur ne
// rend pas le morceau d'avance. essais/unitaires/mixage-profil.test.ts.
import { reglage } from '../../../gen/registre';
import { BATTERIE, PAS_VIDE, valeurDe, valeurParmi, type Projet } from '../../../modele';
import { sEntendent } from '../../etat/vues';
import { MESURE, NOIRE, Partition, periode } from '../pas/partition';

/** Au-delà, on ne montre que le début : les mesures se liraient mal. */
export const MESURES_MAX = 16;
/** Ce que dure un pas de la position du moteur (la double croche), en impulsions. */
export const DOUBLE_CROCHE = NOIRE / 4;

export interface Profil {
  /** Les mesures montrées. */
  mesures: number;
  /** Pour chaque piste, son poids à n instants égaux du morceau montré, de 0 à 1. */
  pistes: readonly (readonly number[])[];
}

const PISTES = 5;
/** Ce qu'une frappe laisse au bout d'une noire : sa traîne, courte. */
const CHUTE_FRAPPE = NOIRE / 2;

/** Ajoute à « poids » une note de « de » à « de + duree » impulsions, qui s'éteint en route. */
function noter(poids: number[], total: number, de: number, duree: number, force: number): void {
  const pas = total / poids.length;
  const fin = de + Math.max(duree, pas);
  for (let i = Math.max(0, Math.floor(de / pas)); i < poids.length && i * pas < fin; i++) {
    const t = Math.min(Math.max((i * pas - de) / Math.max(fin - de, 1), 0), 1);
    poids[i] = Math.max(poids[i] ?? 0, force * (1 - 0.6 * t));
  }
}

/** « entendues », « futs » : les pistes et les fûts qui s'entendent, coupures de la scène comprises ; sans elles,
 * d'après le projet seul. */
export function profil(
  p: Projet,
  n = 400,
  entendues: readonly boolean[] = sEntendent(p),
  futs?: readonly boolean[],
): Profil {
  const mesures = Math.min(Math.round(periode(p) / MESURE), MESURES_MAX);
  const total = mesures * MESURE;
  const volume = reglage('tranche.volume');
  const pistes = Array.from({ length: PISTES }, (_, t): number[] => {
    const piste = p.pistes[t];
    const poids = new Array<number>(n).fill(0);
    if (piste === undefined || entendues[t] !== true) return poids;
    const db = valeurDe(p, { tranche: t, rang: 0, id: 'tranche.volume' });
    if (db <= volume.min) return poids;
    const gain = 10 ** (db / 20);
    const partition = new Partition(p.morceau, piste, t);
    if (t === BATTERIE) {
      for (let k = 0; k * partition.d < total; k++) {
        const i = partition.rang(k);
        const forces = piste.futs.map((f, rang) => {
          if (!(futs?.[rang] ?? valeurDe(p, { tranche: t, rang, id: 'fut_jeu.muet' }) === 0)) return 0;
          const frappe = (f.frappes[i] ?? PAS_VIDE).reglages;
          if (valeurParmi(frappe, reglage('frappe.actif')) === 0) return 0;
          return valeurParmi(frappe, reglage('frappe.velocite')) / 127;
        });
        const force = Math.max(0, ...forces);
        if (force > 0) noter(poids, total, k * partition.d, CHUTE_FRAPPE, force);
      }
    } else {
      for (const x of partition.joues(0, total)) {
        // Plusieurs notes d'un coup pèsent un peu plus qu'une.
        const epaisseur = Math.min(1 + 0.25 * (x.uneSeule ? 0 : x.notes.length - 1), 1.75);
        noter(poids, total, x.k * partition.d, x.duree * partition.d, (x.velocite / 127) * epaisseur);
      }
    }
    // Comme l'œil entend : le faible reste visible.
    return poids.map((v) => (v * gain) ** 0.62);
  });
  return { mesures, pistes };
}

/** La tête de lecture, de 0 à 1 sur les mesures montrées ; pas : la position du moteur, en doubles croches. */
export function tete(pas: number, mesures: number): number {
  const total = (mesures * MESURE) / DOUBLE_CROCHE;
  return (((pas % total) + total) % total) / total;
}

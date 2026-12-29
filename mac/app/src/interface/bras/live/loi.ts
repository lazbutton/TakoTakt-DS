// Un doigt, deux axes : ce que demande au moteur un doigt posé en (u, v), et ce que le moteur en fait, pour que le dessin
// du haut montre la vraie valeur. Sans écran. La table est celle de moteur/src/live/LISEZMOI.md (« Le doigt »), les
// valeurs celles de Live::regler (moteur/src/live/live.cpp) : une loi changée là se reporte ici.
import type { EffetIncline } from '../../etat/live.svelte';

export const DOIGTS = ['filter', 'echo', 'crush', 'space'] as const;
export type GesteDuDoigt = (typeof DOIGTS)[number];
export const EFFET: Readonly<Record<GesteDuDoigt, EffetIncline>> = {
  filter: 'filtre',
  echo: 'echo',
  crush: 'bits',
  space: 'reverbe',
};
/** Ce qui part dans l'écho et dans la réverbe tant que le doigt est posé : il ne règle que le reste. */
const DANS_L_ESPACE = 0.7;
/** Une place sur la surface, de 0 à 1 : vers la droite, vers le haut. */
export type Place = readonly [u: number, v: number];
export interface Demande {
  readonly dose: number;
  readonly x: number;
  readonly y: number;
}

const borne = (v: number, a = 0, b = 1): number => Math.min(Math.max(v, a), b);
export function demander(geste: GesteDuDoigt, [u0, v0]: Place): Demande {
  const [u, y] = [borne(u0), 2 * borne(v0) - 1];
  switch (geste) {
    // Il change de côté la dose à 0 : au milieu, rien.
    case 'filter':
      return u <= 0.5 ? { dose: 1 - 2 * u, x: 0, y } : { dose: 2 * u - 1, x: 1, y };
    case 'crush':
      return { dose: u, x: 0, y };
    default:
      return { dose: DANS_L_ESPACE, x: 2 * u - 1, y };
  }
}

// --- Ce que le moteur en fait --------------------------------------------------------------------------------

const entre = (a: number, b: number, x: number): number => a * (b / a) ** x;
/** Le fondu du moteur (mixage/fondu.h). */
const doux = (x: number): number => x * x * (3 - 2 * x);
const debut = (dose: number, bout: number): number => doux(Math.min(1, dose / bout));

/** Le côté, la coupure en Hz, la résonance. */
export const leFiltre = ({ dose, x, y }: Demande): { grave: boolean; hz: number; reso: number } => ({
  grave: x <= 0,
  hz: x > 0 ? entre(20, 4800, dose) : entre(18000, 110, dose),
  reso: (30 + (y > 0 ? 50 : 30) * y) * debut(dose, 0.25),
});
/** Ce qui part dans un effet d'espace, pour cette dose. */
const depart = (dose: number): number => dose * (0.35 + 0.65 * dose);
const PLUS_LONG = [3, 4, 6, 8] as const;
/** Le temps en doubles croches, le retour, ce qui y part. */
export const lEcho = ({ dose, x, y }: Demande): { pas: number; retour: number; part: number } => ({
  pas: x <= 0 ? Math.round(3 + 2 * x) : (PLUS_LONG[Math.round(3 * x)] ?? 8),
  retour: 55 + (y > 0 ? 41 : 45) * y,
  part: 100 * depart(dose),
});
export const lesBits = ({ dose, x, y }: Demande): { bits: number; hz: number; part: number } => ({
  bits: borne(12 - 8 * dose - 4 * y, 2, 16),
  hz: borne(entre(24000, 2400, dose) * 2 ** (-2 * x), 600, 48000),
  part: 100 * debut(dose, 0.3),
});
/** La durée en secondes, ce qui y part. */
export const laReverbe = ({ dose, x, y }: Demande): { duree: number; part: number } => ({
  duree: (x > 0 ? entre(3200, 14000, x) : entre(3200, 400, -x)) / 1000,
  part: Math.min(100 * depart(dose) * (1 + y), 100),
});

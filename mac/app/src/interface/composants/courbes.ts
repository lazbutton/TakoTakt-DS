// Les courbes des écrans, sans dessin : une enveloppe et son échelle de temps, l'axe des fréquences,
// la course d'un niveau. Essayé dans essais/unitaires/courbes.test.ts.
import { reglage, versNorme } from '../../gen/registre';

/** Les réglages d'une enveloppe, dans leur unité : des millisecondes, et le maintien en %. */
export interface ReglagesEnveloppe {
  delai: number;
  attaque: number;
  palier: number;
  declin: number;
  maintien: number;
  relache: number;
}

/**
 * Une enveloppe à l'instant t (ms), pour une note tenue « tenue » ms : attaque droite, déclin et
 * relâche exponentiels, à −60 dB au bout de la durée réglée. C'est la loi du moteur de la DS, celle
 * des maquettes.
 */
export function enveloppe(e: ReglagesEnveloppe, tenue: number, t: number): number {
  const maintien = e.maintien / 100;
  const montee = (u: number): number => {
    if (u < 0) return 0;
    if (u < e.attaque) return u / e.attaque;
    const v = u - e.attaque - e.palier;
    return v < 0 ? 1 : maintien + (1 - maintien) * 10 ** ((-3 * v) / Math.max(e.declin, 0.01));
  };
  if (t < tenue) return montee(t - e.delai);
  return montee(tenue - e.delai) * 10 ** ((-3 * (t - tenue)) / Math.max(e.relache, 0.01));
}

/** L'échelle de temps d'un écran d'enveloppe : toute sa durée, et l'instant où l'on lâche la note. */
export interface Echelle {
  duree: number;
  tenue: number;
}

/** L'échelle où l'enveloppe se voit en entier, avec un peu de maintien et un peu de silence au bout. */
export function echelleEnveloppe(e: ReglagesEnveloppe): Echelle {
  const avant = e.delai + e.attaque + e.palier + e.declin;
  const maintien = Math.max((avant + e.relache) * 0.8, 40);
  const tenue = avant + maintien;
  return { tenue, duree: (tenue + e.relache) * 1.15 };
}

/** Un pas de graduation rond (1, 2 ou 5 fois une puissance de dix), pour une dizaine de traits au plus. */
export function pasDeGraduation(duree: number): number {
  const brut = duree / 9;
  const p = 10 ** Math.floor(Math.log10(brut));
  return p * ([1, 2, 5].find((m) => m * p >= brut) ?? 10);
}

/** Un axe en octaves : de la fréquence à sa place (0 à 1), et retour. */
export interface AxeFrequence {
  min: number;
  max: number;
}
export function placeFrequence(a: AxeFrequence, f: number): number {
  return Math.log(f / a.min) / Math.log(a.max / a.min);
}
export function frequenceALaPlace(a: AxeFrequence, place: number): number {
  return a.min * (a.max / a.min) ** place;
}

const VOLUME = reglage('tranche.volume');

/** Où tombe un niveau en dB sur la course d'un curseur de volume, de bas (0) en haut (1). */
export function placeDb(db: number): number {
  return versNorme(VOLUME, db);
}

/** Le chemin SVG d'une suite de points (une décimale au plus, comme les maquettes). */
export function chemin(points: readonly (readonly [number, number])[], ferme = false): string {
  const n = (x: number): string => String(Math.round(x * 10) / 10);
  return points.length === 0 ? '' : `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join(' ')}${ferme ? 'Z' : ''}`;
}

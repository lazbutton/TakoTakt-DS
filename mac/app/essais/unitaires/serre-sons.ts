// Les deux longs sons que porte contrats/vecteurs/projets/v9_long.atelier, tels qu'ils étaient avant d'être serrés.
import type { ZoneDuLab } from '../../src/modele';

/** Cinq secondes à 8 kHz : une note qui monte par demi-secondes, un coup à chacune. */
export const pluie = (): Int16Array =>
  Int16Array.from({ length: 40_000 }, (_, i) => {
    const [k, u] = [Math.floor(i / 4000), (i % 4000) / 8000];
    return Math.round(16_000 * Math.sin(2 * Math.PI * (200 + 60 * k) * u) * Math.exp(-3 * u));
  });

/** Un orgue : une seconde qui s'ouvre, puis une boucle de quatre où tout tombe juste. */
export const [TETE, BOUCLE] = [32_728, 131_072] as const;
export function orgue(): ZoneDuLab {
  const x = Int16Array.from({ length: TETE + BOUCLE }, (_, i) => {
    const t = (2 * Math.PI * (i - TETE)) / BOUCLE;
    return Math.round(
      9000 * Math.min(i / 8000, 1) * (Math.sin(1048 * t) + 0.5 * Math.sin(2096 * t + 1) + 0.4 * Math.sin(3151 * t)),
    );
  });
  return { racine: 60, derniere: 127, tete: TETE, boucle: BOUCLE, octets: new Uint8Array(x.buffer) };
}

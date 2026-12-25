// Les barres du son derrière la réponse d'un filtre : ce que le moteur mesure à la sortie de la piste, ou, au
// silence, les harmoniques de la note qu'on montre. De 0 à 1, des graves aux aigus, de 20 Hz à 20 kHz.
import { SPECTRE } from '../../../../../etat/regards.svelte';

/** L'axe de l'écran d'un filtre. */
export const AXE = { min: SPECTRE.de, max: SPECTRE.a } as const;
export const BARRES = 44;
/** Le plancher montré, en dB. */
const PLANCHER = -60;

export const placeHz = (hz: number): number => Math.log(hz / AXE.min) / Math.log(AXE.max / AXE.min);
export const hzALaPlace = (place: number): number => AXE.min * (AXE.max / AXE.min) ** place;
const hauteur = (db: number): number => Math.min(Math.max(1 - db / PLANCHER, 0), 1);

/** D'après la mesure : autant de barres qu'on en montre, la plus haute de celles que chacune couvre. */
export function barresMesurees(bandes: readonly number[], n = BARRES): number[] {
  return Array.from({ length: n }, (_, i) => {
    const de = Math.floor((i * bandes.length) / n);
    const a = Math.max(Math.ceil(((i + 1) * bandes.length) / n), de + 1);
    return hauteur(Math.max(...bandes.slice(de, a)));
  });
}

/** D'après des raies (leur fréquence, leur niveau en dB) : chacune dans la barre où elle tombe. */
export function barresDesRaies(raies: readonly (readonly [number, number])[], n = BARRES): number[] {
  const barres = Array.from({ length: n }, () => 0);
  for (const [hz, db] of raies) {
    const i = Math.floor(placeHz(hz) * n);
    if (i >= 0 && i < n) barres[i] = Math.max(barres[i] ?? 0, hauteur(db));
  }
  return barres;
}

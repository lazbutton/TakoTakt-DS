// Un spectre du moteur, en courbe : sans écran.
/** Les bandes du moteur : 64, de 20 Hz à 20 kHz. */
const [DE, A] = [20, 20000] as const;
/** Ce qu'on en montre, et la course en dB. */
export const [GRAVE, AIGU] = [40, 16000] as const;
const [BAS, HAUT] = [-78, -2] as const;

export const placeDuHertz = (hz: number): number => Math.log(hz / GRAVE) / Math.log(AIGU / GRAVE);
/** La courbe d'un spectre, de 0 à 1 dans chaque sens. */
export function courbeDe(bandes: readonly number[]): [number, number][] {
  return bandes.flatMap((db, i): [number, number][] => {
    const x = placeDuHertz(DE * (A / DE) ** ((i + 0.5) / bandes.length));
    return x < 0 || x > 1 ? [] : [[x, Math.min(Math.max((db - BAS) / (HAUT - BAS), 0), 1)]];
  });
}
export const sonne = (bandes: readonly number[]): boolean => bandes.some((db) => db > BAS);

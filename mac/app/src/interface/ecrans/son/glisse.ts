// La glisse d'une note à la suivante, selon le moteur (voix/synthe.cpp). « Droite » arrive au bout de
// « melange.glisse » ; « Expo », la glisse de la DS, garde à chaque instant une part de l'écart : la durée vaut deux de
// ses constantes de temps, et à 1/128 de demi-ton la note y est. Essayé dans essais/unitaires/son-glisse.test.ts.
const CONSTANTES = 2;
const ARRIVEE = 1 / 128;
export const LOI = { droite: 0, expo: 1 } as const;

/** Ce qui reste de l'écart (en demi-tons, avec son signe) « t » ms après le départ. */
export function resteDeGlisse(loi: number, duree: number, ecart: number, t: number): number {
  if (duree <= 0) return 0;
  if (loi !== LOI.expo) return ecart * Math.max(0, 1 - t / duree);
  const reste = ecart * Math.exp((-CONSTANTES * t) / duree);
  return Math.abs(reste) < ARRIVEE ? 0 : reste;
}

/** Quand la note arrive, en ms. */
export function arriveeDeGlisse(loi: number, duree: number, ecart: number): number {
  if (loi !== LOI.expo) return duree;
  return (duree / CONSTANTES) * Math.max(0, Math.log(Math.abs(ecart) / ARRIVEE));
}

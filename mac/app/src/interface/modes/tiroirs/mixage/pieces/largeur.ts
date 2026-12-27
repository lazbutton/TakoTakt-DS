// La largeur de ce qui sort, comme la montre « La sortie » : le moteur dit ce que ses deux voies ont de commun
// (live.commun, de −1 à 1), l'écran montre ce qu'elles ont de différent. Une fonction pure.

/** Au-delà, les deux voies sont les mêmes à l'oreille. */
const MONO = 0.98;

/** « part » : la longueur de la barre, de 0 (mono) à 1 (rien de commun, ou pire). « phase » : que dire du passage en
 * mono. null : le moteur n'a encore rien dit, le son est resté mono. */
export function largeurDe(commun: number | null): { part: number; phase: 'mono' | 'sansTrou' | 'horsPhase' } {
  const c = commun ?? 1;
  return {
    part: Math.min(Math.max(1 - c, 0), 1),
    phase: c >= MONO ? 'mono' : c >= 0 ? 'sansTrou' : 'horsPhase',
  };
}

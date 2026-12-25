// « Mélange » : l'équilibre des deux premiers oscillateurs, un seul réglage pour deux niveaux. 0 : le premier seul ;
// 100 : le second seul. Essayé dans essais/unitaires/grille-sculpter.test.ts.

/** La part du second, en %. Deux oscillateurs muets : le premier seul. */
export const partDuSecond = (un: number, deux: number): number => (un + deux <= 0 ? 0 : (100 * deux) / (un + deux));

/** Les deux niveaux à cet équilibre, sans changer leur somme ; aucun ne passe 100, et ils baissent alors ensemble. */
export function niveauxDe(part: number, somme: number): [number, number] {
  const total = somme <= 0 ? 100 : somme;
  const t = Math.min(Math.max(part, 0), 100) / 100;
  const [un, deux] = [total * (1 - t), total * t];
  const trop = Math.max(un, deux, 100) / 100;
  return [un / trop, deux / trop];
}

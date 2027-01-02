// Ce qu'on attend au plus d'un fait, dans les essais de l'app entière : de quoi dire ce qui manque, jamais juger une durée.

/** D'office : assez pour une machine très chargée. */
export const PATIENCE = Number(process.env['ATELIER_PATIENCE'] ?? 60_000);
/**
 * Une patience plus courte, écrite dans un essai, vaut sur le Mac. Une machine de GitHub se fige parfois près de vingt
 * secondes (le 2 janvier 2027, entre deux pads de « compo-duo ») : elle y vaut le triple, sans dépasser celle d'office.
 */
export const patient = (ms: number): number =>
  process.env['GITHUB_ACTIONS'] === 'true' && ms < PATIENCE ? Math.min(3 * ms, PATIENCE) : ms;

// Les mots d'une ligne de bras, dans la console et dans la colonne.
import type { Toile } from '../../../bras/toile';
import { coupe, grain, largeurMot } from '../../traits';

/** Un nom coupé garde son numéro : « DRUMS » et « DRUMS 2 » restent deux bras. */
export function nomCoupe(nom: string, large: number, z: number): string {
  if (largeurMot(nom, z) <= large) return nom;
  const numero = / \d+$/.exec(nom)?.[0] ?? '';
  if (numero === '') return coupe(nom, large, z);
  return coupe(nom.slice(0, -numero.length), large - largeurMot(numero, z) - z, z) + numero;
}
/** Le son en entier, à la taille « z » : plus petit, plutôt que coupé. */
export function enEntier(s: string, large: number, voulue: number): { readonly s: string; readonly z: number } {
  const z = [voulue, 1.1, 1].find((k) => largeurMot(s, k) <= large) ?? 1;
  return { s: coupe(s, large, z), z };
}
/** « ··· » : il y a un menu. (x, y) : leur milieu. */
export function points(E: Toile, x: number, y: number, n: number): void {
  for (const dx of [-4, 0, 4]) grain(E, x + dx, y, n, 0.95);
}

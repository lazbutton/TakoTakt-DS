// Les huit tranches de Mixer : leur teinte, et les barres de leur spectre (spectre_tranche() des maquettes). Des
// fonctions pures : essais/unitaires/grille-mixer.test.ts.
import { SILENCE } from '../../../../etat/niveaux.svelte';

/** La teinte de chaque tranche sur la planche : les pistes à la leur, les retours ivoire, le général rose. */
export const TEINTES = ['rose', 'bleu', 'vert', 'violet', 'cyan', 'ivoire', 'ivoire', 'rose'] as const;

/** Le bas du spectre, en dB, comme les spectres de l'ancienne interface. */
export const PLANCHER = -54;
export const BARRES = 30;

/**
 * La hauteur de chaque barre, de 0 à 1, à partir des bandes d'un spectre : la puissance moyenne des bandes que la barre
 * couvre. Une barre où rien ne sonne est à 0 ; une barre qui sonne à peine garde un moignon (0,05), comme la planche.
 */
export function barresDe(bandes: readonly number[], n = BARRES): number[] {
  if (bandes.length === 0) return [];
  return Array.from({ length: n }, (_, k) => {
    const de = Math.floor((k * bandes.length) / n);
    const a = Math.max(Math.floor(((k + 1) * bandes.length) / n), de + 1);
    let somme = 0;
    let sonne = false;
    for (let i = de; i < a; i++) {
      const db = bandes[i] ?? SILENCE;
      if (db > SILENCE) {
        somme += 10 ** (db / 10);
        sonne = true;
      }
    }
    if (!sonne) return 0;
    const db = 10 * Math.log10(somme / (a - de));
    return Math.max(Math.min(1 - db / PLANCHER, 1), 0.05);
  });
}

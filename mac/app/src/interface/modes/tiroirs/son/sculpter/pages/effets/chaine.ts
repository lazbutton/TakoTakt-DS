// Ce qu'on fait à la chaîne : poser, déplacer, retirer, couper. Chaque geste est une opération du modèle
// (`poser_effet`, `deplacer_effet`, `regler`), donc une seule annulation. Sans Svelte : ses essais sont
// dans essais/unitaires/effets-chaine.test.ts.
import { NOMBRES, reglage } from '../../../../../../../gen/registre';
import { valeurParmi, type Effet, type Operation } from '../../../../../../../modele';

export type Chaine = readonly (Effet | null)[];

const ACTIF = 'emplacement.actif';

export const estAllume = (e: Effet): boolean => valeurParmi(e.reglages, reglage(ACTIF)) >= 0.5;

/** Le premier emplacement vide, ou null. */
export function premierLibre(c: Chaine): number | null {
  const i = c.findIndex((e) => e === null);
  return i < 0 ? null : i;
}

/** Poser un effet neuf, à ses valeurs par défaut, à la place de ce qui y était. */
export const poser = (tranche: number, emplacement: number, sorte: string): Operation => ({
  op: 'poser_effet',
  tranche,
  emplacement,
  effet: { sorte, reglages: {} },
});

export const retirer = (tranche: number, emplacement: number): Operation => ({
  op: 'poser_effet',
  tranche,
  emplacement,
  effet: null,
});

export const couper = (tranche: number, emplacement: number, e: Effet): Operation => ({
  op: 'regler',
  adresse: { tranche, rang: emplacement, id: ACTIF },
  valeur: estAllume(e) ? 0 : 1,
});

/**
 * L'effet de « de » passe en « vers ». Sur un emplacement vide, les autres ne bougent pas : les deux places
 * s'échangent. Sur un emplacement pris, ceux d'entre les deux glissent d'un cran. null : rien ne change.
 */
export function deplacer(tranche: number, c: Chaine, de: number, vers: number): Operation | null {
  if (de === vers || !c[de] || vers < 0 || vers >= NOMBRES.emplacements) return null;
  const aller: Operation = { op: 'deplacer_effet', tranche, de, vers };
  // Voisins, un déplacement est déjà un échange.
  if (c[vers] || Math.abs(vers - de) === 1) return aller;
  const videVenu = de < vers ? vers - 1 : vers + 1;
  return {
    op: 'ensemble',
    nom: 'deplacer',
    operations: [aller, { op: 'deplacer_effet', tranche, de: videVenu, vers: de }],
  };
}

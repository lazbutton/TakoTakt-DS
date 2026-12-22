// Un dossier à soi pour un essai, sous mac/build/ : rien n'est écrit hors du worktree.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

export const BUILD = join(import.meta.dirname, '..', '..', '..', 'build');
export const FAUX_MOTEUR = join(import.meta.dirname, '..', 'app', 'faux-moteur.ts');

export function dossierDEssai(nom: string): string {
  const d = join(BUILD, 'essais-unitaires', `${nom}-${process.pid}`);
  rmSync(d, { recursive: true, force: true });
  mkdirSync(d, { recursive: true });
  return d;
}

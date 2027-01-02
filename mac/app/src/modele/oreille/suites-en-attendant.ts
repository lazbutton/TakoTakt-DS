// En attendant modele/suites.ts (S823) : les mêmes noms, sur la seule suite du morceau. À ôter quand il arrive.
import { auMorceau, valeurDe, type Projet } from '../projet';
import type { Operation } from '../operations';

type DeLaSuite<T> = (p: Projet, suite: number) => T;
export const suiteDeLaScene: DeLaSuite<number> = () => 0;
export const rangDAccord = (suite: number, k: number): number => suite * 16 + k;
export const nombreDAccords: DeLaSuite<number> = (p) => valeurDe(p, auMorceau('morceau.nb_accords'));
export const scenesDeLaSuite: DeLaSuite<readonly number[]> = (p) =>
  Array.from({ length: valeurDe(p, auMorceau('morceau.nb_scenes')) }, (_, s) => s);
export const detacher: DeLaSuite<Operation | null> = () => null;

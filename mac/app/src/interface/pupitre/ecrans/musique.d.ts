import type { AccordDessine, Derniere, MotifDessine, NoteDessinee, PisteDessinee, SceneDessinee } from '../morceau';

export const TEMPO: number;
export const TONALITE: string;
export const FUTS: readonly string[];
export const SCENES: readonly SceneDessinee[];
export const PISTES: readonly PisteDessinee[];
export const RYTHME: readonly string[];
export const NOTES: Readonly<Record<string, readonly NoteDessinee[]>>;
export const MOTIF: MotifDessine;
export const ACCORDS: readonly AccordDessine[];
export const pas: (t: number, tempo?: number) => number;
export const secondes: (pas: number, tempo?: number) => number;
export const nomDeNote: (n: number) => string;
export function frappe(fut: number, t: number): { age: number; force: number };
export function prochaine(fut: number, t: number): { dans: number; force: number };
export function note(piste: string | number, t: number): Derniere;
export function niveau(rang: number, t: number): number;

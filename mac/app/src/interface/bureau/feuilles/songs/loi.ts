// La feuille des morceaux, sans écran (S650) : quand un morceau a été écrit, tel qu'on le dit, et ce que la liste montre.
import { BUREAU_MORCEAUX as T } from '../../../textes/bureau-morceaux';

const JOUR = 86_400_000;
const debutDuJour = (ms: number): number => new Date(ms).setHours(0, 0, 0, 0);

/** « TODAY », « YESTERDAY », « FRIDAY » dans la semaine, « DEC 20 », « DEC 20 2025 » une autre année. */
export function leJour(ms: number, maintenant = Date.now()): string {
  const ecart = Math.round((debutDuJour(maintenant) - debutDuJour(ms)) / JOUR);
  const d = new Date(ms);
  if (ecart === 0) return T.quand.aujourdhui;
  if (ecart === 1) return T.quand.hier;
  if (ecart > 1 && ecart < 7) return T.jours[d.getDay()] ?? '';
  const jour = `${T.mois[d.getMonth()] ?? ''} ${d.getDate()}`;
  return d.getFullYear() === new Date(maintenant).getFullYear() ? jour : `${jour} ${d.getFullYear()}`;
}
/** Le même, et l'heure : « TODAY 14:02 ». */
export function leMoment(ms: number, maintenant = Date.now()): string {
  const d = new Date(ms);
  const deux = (n: number): string => String(n).padStart(2, '0');
  return `${leJour(ms, maintenant)} ${deux(d.getHours())}:${deux(d.getMinutes())}`;
}

/** Le premier rang montré, pour que le choisi se voie : la liste ne bouge que s'il en sort. */
export function faireVoir(debut: number, choisi: number, tient: number, combien: number): number {
  const au = Math.max(combien - tient, 0);
  const d = choisi < debut ? choisi : choisi >= debut + tient ? choisi - tient + 1 : debut;
  return Math.min(Math.max(d, 0), au);
}

// --- Les fiches (S811) ------------------------------------------------------------------------------------------------

/** Les ordres de la liste. */
export const TRIS = ['recent', 'nom', 'tempo', 'duree'] as const;
export type Tri = (typeof TRIS)[number];
export const estUnTri = (v: unknown): v is Tri => (TRIS as readonly unknown[]).includes(v);

/** Ce qu'on trie et qu'on cherche d'un morceau. Sans tempo ni durée : pas encore lu, ou il ne se lit pas. */
export interface ATrier {
  readonly nom: string;
  /** La dernière fois qu'on l'a ouvert ou changé, en millisecondes ; Infinity : il est ouvert. */
  readonly quand: number;
  readonly tempo?: number;
  readonly ton?: string;
  readonly secondes?: number;
}

const sansAccents = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const parNom = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/** Chaque mot tapé se trouve dans son nom, son tempo ou sa tonalité, sans les accents ni la casse. */
export function convient(q: ATrier, tape: string): boolean {
  const ou = sansAccents(`${q.nom} ${q.tempo ?? ''} ${q.tempo === undefined ? '' : 'bpm'} ${q.ton ?? ''}`);
  return sansAccents(tape)
    .split(' ')
    .every((mot) => ou.includes(mot));
}
/** Le même ordre d'une fois sur l'autre : à égalité, le nom ; ce qu'on n'a pas encore lu va à la fin. */
export function ranger<T extends ATrier>(liste: readonly T[], tri: Tri): T[] {
  const rang = (q: ATrier): number =>
    tri === 'recent' ? -q.quand : tri === 'tempo' ? (q.tempo ?? Infinity) : (q.secondes ?? Infinity);
  return [...liste].sort((a, b) => {
    const [x, y] = [tri === 'nom' ? 0 : rang(a), tri === 'nom' ? 0 : rang(b)];
    return x < y ? -1 : x > y ? 1 : parNom.compare(a.nom, b.nom);
  });
}
/** « 3:04 », « 1:02:09 ». */
export function duree(secondes: number): string {
  const t = Math.floor(secondes + 1e-6);
  const deux = (n: number): string => String(n).padStart(2, '0');
  const [h, m, s] = [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60];
  return h > 0 ? `${h}:${deux(m)}:${deux(s)}` : `${m}:${deux(s)}`;
}
/** La forme : chaque section, à sa part de la largeur ; « entre » sépare deux blocs, et aucun n'est sous « au moins ». */
export function forme(
  mesures: readonly number[],
  largeur: number,
  entre = 2,
  auMoins = 3,
): readonly { readonly x: number; readonly l: number }[] {
  const total = mesures.reduce((a, m) => a + m, 0);
  const libre = largeur - entre * (mesures.length - 1) - auMoins * mesures.length;
  let x = 0;
  return mesures.map((m) => {
    const l = auMoins + (total > 0 ? (Math.max(libre, 0) * m) / total : 0);
    const bloc = { x, l };
    x += l + entre;
    return bloc;
  });
}

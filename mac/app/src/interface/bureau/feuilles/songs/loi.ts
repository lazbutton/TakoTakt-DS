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

// Ce que le moteur ne suit pas encore, d'après la note du registre : par convention (mac/contrats/LISEZMOI.md),
// elle commence alors par « Sans effet ». La cellule se grise, et la note dit pourquoi.
import type { Reglage } from '../../gen/registre';

/** La note d'un réglage que le moteur ne suit pas ; null : il s'entend. */
export const sansEffetDuMoteur = (r: Reglage): string | null =>
  r.note !== null && r.note.startsWith('Sans effet') ? r.note : null;
